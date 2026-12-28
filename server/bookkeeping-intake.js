import {createHash} from 'node:crypto';
const DOCUMENTS='https://firestore.googleapis.com/v1/projects/printflow-studio-e4a98/databases/(default)/documents';
const JOB=/^[A-Za-z0-9]{20}$/;
const CUSTOMER=/^(?:[0-9]{10,15}|[A-Za-z0-9]{20})$/;
const REFERENCE=/^PF-[A-Z0-9]{8}$/;
const MARKER='\n[PRINTFLOW_BOOKKEEPING_V1]';
const modes=['Included','Add on','Exempt verified','Actual tax'];
const sources=['Phone','Website','Social','Referral','Other','Order Desk'];
function unpack(v) {
 if(!v||typeof v!=='object')return null;
 if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields??{}).map(([k,x])=>[k,unpack(x)]));
 if('arrayValue'in v)return (v.arrayValue.values??[]).map(unpack);
 if('integerValue'in v)return Number(v.integerValue);
 if('booleanValue'in v)return v.booleanValue;
 return v.stringValue??v.timestampValue??null;
}
const fields=d=>unpack({mapValue:{fields:d.fields??{}}});
const str=(v,max)=>typeof v==='string'&&v.length<=max;
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const cents=v=>v===null||Number.isSafeInteger(v)&&v>=0&&v<=99999999;
function dateET(iso){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));}
export function validateBookkeepingInput(input={}){
 const {source='Order Desk',priceCents=null,taxMode='',taxRateBps=null,taxCents=null}=input;
 if(!sources.includes(source)||!cents(priceCents)||!cents(taxCents)||!['',...modes].includes(taxMode)||!(taxRateBps===null||Number.isSafeInteger(taxRateBps)&&taxRateBps>=0&&taxRateBps<=10000)) throw Error('Invalid financial details.');
 if(taxMode==='Actual tax'&&taxCents!==null&&priceCents!==null&&taxCents>priceCents)throw Error('Tax cannot exceed the tax-inclusive price.');
 return {source,priceCents,taxMode,taxRateBps,taxCents};
}
export function buildBookkeepingEvent(job,customer,details={}){
 if(!REFERENCE.test(job.reference??'')||!str(job.title,160)||!str(customer.name,120)||!customer.name.trim()||!date(job.createdAt)||!Number.isInteger(job.version)||job.version<1||!Number.isInteger(job.stage)||job.stage<0||job.stage>5||!Array.isArray(job.items)||job.items.length<1||job.items.length>10)throw Error('Invalid order record.');
 const items=job.items.map(item=>{
  if(!str(item.description,120)||!item.description.trim()||!str(item.size,80)||!Number.isSafeInteger(item.quantity)||item.quantity<1||item.quantity>10000)throw Error('Invalid item.');
  return {description:item.description,size:item.size,quantity:item.quantity};
 });
 // Only the fields needed for bookkeeping. Never send a phone, email, tracking token, artwork or private notes.
 return {schema:'printflow-books-v1',reference:job.reference,orderDate:dateET(job.createdAt),customer:customer.name,title:job.title,stage:job.stage,revision:job.version,delivery:job.delivery==='delivery'?'delivery':'pickup',requestedDate:date(job.requestedAt)?dateET(job.requestedAt):'',items,...validateBookkeepingInput(details)};
}
export function createBookkeepingIntakeHandler(env=process.env,fetchImpl=fetch){
 return async (req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed.'});
  if(env.VERCEL_ENV!=='production'||!env.RESEND_API_KEY)return res.status(503).json({error:'Bookkeeping sync is not enabled. Your order is still saved.'});
  const auth=req.headers.authorization;
  if(typeof auth!=='string'||!/^Bearer [A-Za-z0-9_.-]{20,4096}$/.test(auth))return res.status(401).json({error:'Sign into the Order Desk.'});
  const {jobId}=req.body??{};
  if(!JOB.test(jobId??''))return res.status(400).json({error:'Invalid order ID.'});
  const get=async (path,optional=false)=>{
   const r=await fetchImpl(DOCUMENTS+'/'+path,{headers:{Authorization:auth},redirect:'error',signal:AbortSignal.timeout(7000)});
   if(optional&&r.status===404)return null;
   if(!r.ok)throw Error('Owner read denied.');
   return fields(await r.json());
  };
  try{
   const job=await get('trackerJobs/'+jobId);
   // Firestore owner-only read controls authorization. No historical bulk backfill.
   if(!CUSTOMER.test(job.customerId??'')||!date(job.createdAt)||dateET(job.createdAt)<'2026-12-28')return res.status(409).json({error:'Only new orders from December 28 onward can be synced.'});
   const customer=await get('trackerCustomers/'+job.customerId);
   let draft={};
   if(typeof job.notes==='string'){
    const index=job.notes.lastIndexOf(MARKER);
    if(index>=0){draft=JSON.parse(job.notes.slice(index+MARKER.length));}
   }
   const event=buildBookkeepingEvent(job,customer,draft);
   const payload=JSON.stringify(event);
   const hash=createHash('sha256').update(payload).digest('hex').slice(0,32);
   const r=await fetchImpl('https://api.resend.com/emails',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'printflow-books/'+jobId+'/'+hash},
    body:JSON.stringify({from:'PrintFlow Studio Website <website@printflowstudio.com>',to:['hello@printflowstudio.com'],subject:'PrintFlow internal bookkeeping v1 | '+event.reference,text:payload,reply_to:'hello@printflowstudio.com'})
   });
   if(!r.ok||!(await r.json()).id)throw Error('Internal dispatch not accepted.');
   return res.status(200).json({accepted:true,reference:event.reference});
  }catch{return res.status(503).json({error:'Order saved but bookkeeping delivery is not confirmed. Retry sync from the order row; do not recreate the order.'});}
 };
}
