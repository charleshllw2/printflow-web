import {dispatchOrderUpdate} from './order-update-dispatch.js';
import {createOrderQuo} from './order-quo.js';
import {createNotificationLedger} from './order-notification-ledger.js';

const DOCUMENTS='https://firestore.googleapis.com/v1/projects/printflow-studio-e4a98/databases/(default)/documents';
const senderId='PN6g7EuwaC', senderPhone='+14235583692';
const jobPattern=/^[A-Za-z0-9]{20}$/;
const buyerPattern=/^(?:[0-9]{10,15}|[A-Za-z0-9]{20})$/;
function unpack(data) {
 const output=Object.create(null);
 for (const [k,v] of Object.entries(data?.fields??{})) {
  if('stringValue' in v)output[k]=v.stringValue;
  else if('integerValue' in v)output[k]=Number(v.integerValue);
  else if('booleanValue' in v)output[k]=v.booleanValue;
  else if('timestampValue' in v)output[k]=v.timestampValue;
  else if('arrayValue' in v)output[k]=(v.arrayValue.values??[]).map(x=>unpack(x.mapValue));
 }
 return output;
}
function usPhone(raw) {
 const digits=String(raw??'').trim().replace(/[\s().+-]/g,'');
 const domestic=digits.length===11 && digits.startsWith('1')?digits.slice(1):digits;
 return /^[2-9]\d{9}$/.test(domestic)?'+1'+domestic:'';
}
function eligible(job, cutoff) {
 const created=Date.parse(job.createdAt);
 return Number.isFinite(created)&&created>=cutoff;
}
export function createOrderUpdateHandler(env=process.env, fetchImpl=fetch) {
 return async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Method not allowed.'});}
  const cutoff=Date.parse(env.TRACKER_ORDER_UPDATE_CUTOVER??'');
  // No sending in previews, unconfigured deploys, or before the cutover.
  if(env.VERCEL_ENV!=='production'||env.TRACKER_ORDER_UPDATES_ENABLED!=='true'||!env.QUO_API_KEY||!env.RESEND_API_KEY||!Number.isFinite(cutoff)||Date.now()<cutoff)
   return res.status(200).json({legacy:true});
  const authorization=req.headers.authorization;
  if(typeof authorization!=='string'||!/^Bearer [A-Za-z0-9_.-]{20,4096}$/.test(authorization))
   return res.status(401).json({error:'Sign in to the Order Desk.'});
  const {jobId,stage,version,paid,amountCents,invoiceId}=req.body??{};
  if(typeof jobId!=='string'||!jobPattern.test(jobId)||!['started','pickup'].includes(stage)||!Number.isSafeInteger(version)||version<2||
     (stage==='pickup'&&(typeof paid!=='boolean'||!Number.isSafeInteger(amountCents)||amountCents<(paid?0:1)||amountCents>99999999)))
   return res.status(400).json({error:'Enter a valid order stage and payment status.'});
  async function get(path,missingAllowed=false){
   const r=await fetchImpl(DOCUMENTS+'/'+path,{headers:{Authorization:authorization},redirect:'error',signal:AbortSignal.timeout(5000)});
   if(r.status===404&&missingAllowed)return null;
   if(!r.ok)throw Error('Private order data unavailable.');
   return unpack(await r.json());
  }
  try {
   // This private read is enforced by the existing Firestore owner-only rules.
   const job=await get('trackerJobs/'+jobId);
   if(!eligible(job,cutoff))return res.status(200).json({legacy:true});
   if(job.version!==version||job.stage!==(stage==='started'?1:5)||(stage==='pickup'&&job.delivery!=='pickup'))
    return res.status(409).json({error:'Order stage changed. Refresh before notifying.'});
   if(!buyerPattern.test(job.customerId??''))return res.status(409).json({error:'No valid customer is attached to this order.'});
   const [buyer,consent,legacy]=await Promise.all([
    get('trackerCustomers/'+job.customerId),
    get('trackerOrderTextConsent/'+jobId,true).catch(()=>null),
    stage==='pickup'?get('trackerPickupNotifications/'+jobId,true):null
   ]);
   // A prior pickup receipt is authoritative; don't duplicate it on migration.
   if(legacy)return res.status(200).json({alreadyNotified:true});
   let stripeUrl;
   if(stage==='pickup'&&!paid&&invoiceId){
    if(typeof invoiceId!=='string'||!/^in_[a-zA-Z0-9]{8,90}$/.test(invoiceId)||!env.STRIPE_SECRET_KEY)
     return res.status(409).json({error:'Use a valid existing Stripe invoice ID or leave it blank. Nothing was sent.'});
    const stripe=await fetchImpl('https://api.stripe.com/v1/invoices/'+invoiceId,{
      headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY},redirect:'error',signal:AbortSignal.timeout(5000)
    });
    if(!stripe.ok)return res.status(409).json({error:'Stripe invoice could not be verified. Nothing was sent.'});
    const invoice=await stripe.json();
    if(invoice.status!=='open'||invoice.currency!=='usd'||invoice.amount_remaining!==amountCents||
       typeof buyer.email!=='string'||!buyer.email||invoice.customer_email?.toLowerCase()!==buyer.email.toLowerCase()||
       invoice.metadata?.printflowOrderRef!==job.reference||
       typeof invoice.hosted_invoice_url!=='string'||!/^https:\/\/invoice\.stripe\.com\//.test(invoice.hosted_invoice_url))
     return res.status(409).json({error:'Stripe invoice must be open and match this order, customer, and balance. Nothing was sent.'});
    stripeUrl=invoice.hosted_invoice_url;
   }
   const ledger=createNotificationLedger({authorization,documentsBase:DOCUMENTS,fetchImpl});
   const quo=createOrderQuo({key:env.QUO_API_KEY,fromId:senderId,fromNumber:senderPhone,fetchImpl});
   const services={
    loadOwnerOrder:async()=>({...job,phone:usPhone(buyer.phone),email:buyer.email,smsConsent:consent,trackingToken:job.token,
      paid:stage==='pickup'?paid:undefined,amountCents:stage==='pickup'?amountCents:undefined,stripeUrl,cashApp:env.TRACKER_CASH_APP_HANDLE,venmo:env.TRACKER_VENMO_HANDLE}),
    ...ledger,...quo,
    sendEmail:async(draft,key,email)=>{
     const reply=await fetchImpl('https://api.resend.com/emails',{
      method:'POST',redirect:'error',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'pf-tracker/'+key},
      body:JSON.stringify({...draft,from:'PrintFlow Studio Website <website@printflowstudio.com>',to:[email],reply_to:'hello@printflowstudio.com'}),
      signal:AbortSignal.timeout(8000)
     });
     if(!reply.ok)throw Error('Email was not accepted');
     return (await reply.json())?.id;
    }
   };
   return res.status(200).json({result:await dispatchOrderUpdate(jobId,stage,services)});
  }catch {
   return res.status(503).json({error:'Automatic delivery could not be confirmed. Check before sending anything again.'});
  }
 };
}
