import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import handler from '../api/submit-inquiry.js';
import {quoteDocumentId} from '../server/website-quote-intake.js';

test('quote handler: staging sends nothing; production preserves email success even if private intake is unavailable', async () => {
 const originalEnv={...process.env},originalFetch=global.fetch;
 const input={kind:'quote',requestId:randomUUID(),contactName:'TEST Quote Intake',contactEmail:'qa@example.test',quantity:'10–24 items',purpose:'Business / Crew',locations:'Front',artworkStatus:'Design ready',dateNeeded:'2027-02-15',deliveryMethod:'Chattanooga-area pickup (by arrangement)',initialService:'custom-apparel',preselectedDesignName:'Before Words',notes:'TEST ONLY – do not fulfill'};
 const records=new Map(),calls=[];let denyWrite=false;
 const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
 global.fetch=async(url,opts)=>{
  calls.push(String(url));
  if(url==='https://api.resend.com/emails')return json({id:'mock-email-id'});
  if(url.startsWith('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='))return json({idToken:'mock-only',localId:'GldjPodpdac2yjfz6UDPAe3L95j1'});
  if(String(url).startsWith('https://firestore.googleapis.com/v1/')&&opts.method==='PATCH'){
   if(denyWrite)return json({error:{status:'PERMISSION_DENIED'}},403);
   assert.match(String(url),/trackerWebsiteIntake\/[a-f0-9]{20}\?currentDocument.exists=false$/);
   const id=String(url).split('/').at(-1).split('?')[0];
   if(records.has(id))return json({error:{status:'ALREADY_EXISTS'}},409);
   records.set(id,JSON.parse(opts.body).fields);return json({});
  }
  throw Error('Unexpected non-mocked destination');
 };
 let sequence=0;
 async function run(env,body=input){
  process.env={...originalEnv,...env,RESEND_API_KEY:'fake-test-key',PRINTFLOW_QUOTE_WRITER_JSON:JSON.stringify({email:'fake@example.test',password:'test-only'})};
  const req={method:'POST',body,headers:{origin:'https://www.printflowstudio.com','content-type':'application/json','x-real-ip':'fixture-'+(++sequence)}};
  const res={setHeader(){},status(code){this.code=code;return this;},json(value){this.body=value;return this;}};
  await handler(req,res);return res;
 }
 try{
  assert.equal((await run({VERCEL_ENV:'preview',PRINTFLOW_WEBSITE_INTAKE_ENABLED:'true'})).code,503);
  assert.equal(calls.length,0);
  const disabled=await run({VERCEL_ENV:'production',PRINTFLOW_WEBSITE_INTAKE_ENABLED:'false'});
  assert.equal(disabled.code,200);assert.equal(disabled.body.success,true);assert.equal(calls.length,1);assert.equal(records.size,0);
  const env={VERCEL_ENV:'production',PRINTFLOW_WEBSITE_INTAKE_ENABLED:'true'};
  const accepted=await run(env);assert.equal(accepted.code,200);assert.equal(accepted.body.success,true);
  assert.equal(records.size,1);
  const record=records.get(quoteDocumentId(input.requestId));
  for(const [field,value] of Object.entries({kind:'quote',name:input.contactName,email:input.contactEmail,reference:input.requestId,delivery:input.deliveryMethod,dateNeeded:input.dateNeeded,quantity:input.quantity,purpose:input.purpose,locations:input.locations,artworkStatus:input.artworkStatus,design:input.preselectedDesignName}))assert.equal(record[field].stringValue,value,field);
  assert.equal((await run(env)).code,200);assert.equal(records.size,1);
  for(const label of ['Nationwide shipping','Not sure yet']){
   const requestId=randomUUID();
   assert.equal((await run(env,{...input,requestId,deliveryMethod:label})).code,200);
   assert.equal(records.get(quoteDocumentId(requestId)).delivery.stringValue,label);
  }
  for (const kind of ['contact','artwork']) {
   const requestId=randomUUID();
   const body={kind,requestId,contactName:'TEST Inquiry',contactEmail:'qa@example.test',notes:'TEST only',...(kind==='artwork'?{attachment:{name:'test.pdf',type:'application/pdf',content:Buffer.from('%PDF-1.4').toString('base64')}}:{})};
   const response=await run(env,body);assert.equal(response.code,200);
   const record=records.get(quoteDocumentId(requestId));assert.equal(record.kind.stringValue,kind);assert.equal(record.name.stringValue,body.contactName);
   assert.equal(record.notes.stringValue,body.notes);
   if(kind==='artwork')assert.match(record.artworkReference.stringValue,/test\.pdf/);
   else assert.equal(record.service.stringValue,'General inquiry');
   assert.equal((await run(env,body)).code,200);
  }
  assert.equal(records.size,5);
  denyWrite=true;
  const denied=await run(env,{...input,requestId:randomUUID()});
  assert.equal(denied.code,200);assert.equal(denied.body.success,true);
  assert.equal(records.size,5);
  assert.ok(calls.every(url=>url.includes('resend.com/emails')||url.includes('identitytoolkit.googleapis.com/v1/accounts:signInWithPassword')||url.includes('firestore.googleapis.com')));
 }finally{process.env=originalEnv;global.fetch=originalFetch;}
});
