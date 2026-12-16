import {test} from 'node:test';import assert from 'node:assert/strict';import {createOrderUpdateHandler} from '../server/order-update-handler.js';
const jobId='A'.repeat(20), phone='+12025550101', from='+14235583692', pn='PN6g7EuwaC', cutoff='2025-01-01T00:00:00Z';
const env={VERCEL_ENV:'production',TRACKER_ORDER_UPDATES_ENABLED:'true',TRACKER_ORDER_UPDATE_CUTOVER:cutoff,QUO_API_KEY:'fixture',RESEND_API_KEY:'fixture'};
const field=v=>typeof v==='number'?{integerValue:String(v)}:typeof v==='boolean'?{booleanValue:v}:{stringValue:v};
const record=obj=>({fields:Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,field(v)]))});
const json=(d,status=200)=>new Response(JSON.stringify(d),{status});
function fake({stage=1,legacy=false,created='2025-03-01T00:00:00Z',stopped=false,consent=true,deny=false}={}){
 const writes=new Set(),sends=[];
 const f=async(url,o)=>{
  const p=new URL(url), payload=o?.body?JSON.parse(o.body):null;
  if(p.hostname==='api.quo.com'){
   if(o.method==='POST'){sends.push(['sms',payload]);return json({data:{id:'ACfake'}});}
   if(stopped)return json({data:[{direction:'incoming',from:phone,to:[from],phoneNumberId:pn,text:'STOP'}]});
   return json({data:[]});
  }
  if(p.hostname==='api.resend.com'){sends.push(['email',payload]);return json({id:'email-fixture'});}
  if(p.pathname.includes('/trackerJobs/'))return deny?json({},403):json(record({createdAt:created,stage,version:2,delivery:'pickup',customerId:'12025550101',trackingEnabled:true,token:'b'.repeat(64),reference:'PF-ABC12345'}));
  if(p.pathname.includes('/trackerCustomers/'))return json(record({email:'customer@example.com',phone}));
  if(p.pathname.includes('/trackerOrderTextConsent/'))return consent?json(record({allowed:true,phone,recordedAt:'2025-03-01T00:00:00Z'})):json({},404);
  if(p.pathname.includes('/trackerPickupNotifications/'))return legacy?json(record({emailId:'old'})):json({},404);
  if(p.pathname.includes('/trackerOrderNotifications/')){
   if(o.method==='PATCH'&&p.searchParams.has('updateMask.fieldPaths'))return json({});
   if(o.method==='PATCH'){if(writes.has(p.pathname))return json({},412);writes.add(p.pathname);return json({});}
   return writes.has(p.pathname)?json({}):json({},404);
  }
  throw Error('unexpected URL '+url);
 };
 return {f,sends};
}
async function run(f, settings=env, body={jobId,stage:'started',version:2}, auth='Bearer fake.header.signature-token'){
 const response={statusCode:0,data:null,setHeader(){},status(code){this.statusCode=code;return this;},json(data){this.data=data;return this;}};
 await createOrderUpdateHandler(settings,f)({method:'POST',headers:{authorization:auth},body},response);return response;
}
test('preview and missing production credentials cannot send',async()=>{const no=()=>{throw Error('network must not be used');};for(const flags of [{VERCEL_ENV:'preview'},{QUO_API_KEY:''},{TRACKER_ORDER_UPDATES_ENABLED:'false'}])assert.deepEqual((await run(no,{...env,...flags})).data,{legacy:true});});
test('non-owner private read and malformed request fail without contacting providers',async()=>{const q=fake({deny:true});assert.equal((await run(q.f)).statusCode,503);assert.equal((await run(q.f,env,{jobId:'../',stage:'started',version:2})).statusCode,400);assert.equal(q.sends.length,0);});
test('new printing stage goes through real adapter paths once per channel under concurrency',async()=>{const q=fake();await Promise.all([run(q.f),run(q.f)]);assert.equal(q.sends.length,2);const [[,sms]]=q.sends.filter(([c])=>c==='sms');assert.equal(sms.to[0],phone);assert.match(sms.content,/started.*View your order.*Reply STOP/s);const [[,mail]]=q.sends.filter(([c])=>c==='email');assert.equal(mail.attachments[0].filename,'printflow-started.jpg');});
test('STOP and missing consent preserve email only',async()=>{for(const options of [{stopped:true},{consent:false}]){const q=fake(options);await run(q.f);assert.deepEqual(q.sends.map(x=>x[0]),['email']);}});
test('old orders and previously notified pickup orders are excluded',async()=>{const q=fake({created:'2024-12-31T00:00:00Z'});assert.deepEqual((await run(q.f)).data,{legacy:true});assert.equal(q.sends.length,0);const p=fake({stage:5,legacy:true});assert.deepEqual((await run(p.f,env,{jobId,stage:'pickup',version:2,paid:false,amountCents:2400})).data,{alreadyNotified:true});assert.equal(p.sends.length,0);});
test('unpaid pickup shows confirmed methods without a bogus card link; paid has receipt only in email',async()=>{for(const paid of [true,false]){const q=fake({stage:5});await run(q.f,env,{jobId,stage:'pickup',version:2,paid,amountCents:2400});const [,sms]=q.sends.find(e=>e[0]==='sms');const [,email]=q.sends.find(e=>e[0]==='email');assert.equal(sms.content.includes('Balance: $24.00'),!paid);assert.equal(email.text.includes('Amount paid: $24.00'),paid);assert.doesNotMatch(sms.content,/stripe.com/);assert.equal(email.attachments[0].filename,'printflow-pickup.jpg');}});
test('only an existing open Stripe invoice matching exact order, customer, and balance becomes a link',async()=>{
 for(const match of [true,false]){
  const q=fake({stage:5});
  const query=async(url,o)=>url.startsWith('https://api.stripe.com/')?json({status:'open',currency:'usd',amount_remaining:2400,customer_email:'customer@example.com',metadata:{printflowOrderRef:match?'PF-ABC12345':'PF-DIFFERENT'},hosted_invoice_url:'https://invoice.stripe.com/i/fixture'}):q.f(url,o);
  const answer=await run(query,{...env,STRIPE_SECRET_KEY:'fixture'},{jobId,stage:'pickup',version:2,paid:false,amountCents:2400,invoiceId:'in_abcd12345'});
  assert.equal(answer.statusCode,match?200:409);
  if(match)assert.match(q.sends.find(e=>e[0]==='sms')[1].content,/Card: https:\/\/invoice.stripe.com/);
  else assert.equal(q.sends.length,0);
 }
});
