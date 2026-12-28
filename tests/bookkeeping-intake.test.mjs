import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildBookkeepingEvent,createBookkeepingIntakeHandler,validateBookkeepingInput} from '../server/bookkeeping-intake.js';
const job={reference:'PF-AB12CDEF',title:'Six shirts',createdAt:'2027-01-01T05:01:00Z',requestedAt:'',customerId:'A'.repeat(20),items:[{description:'Tees',size:'',quantity:6}],stage:0,version:1,delivery:'pickup',token:'private-token',artwork:'private-file',notes:'private-note'};
const customer={name:'Sample Customer',phone:'5551112222',email:'nobody@example.invalid'};
const env={VERCEL_ENV:'production',TRACKER_BOOKKEEPING_ENABLED:'true',RESEND_API_KEY:'test-key'};
function field(v){if(Array.isArray(v))return {arrayValue:{values:v.map(field)}};if(typeof v==='object'&&v)return{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,field(x)]))}};if(typeof v==='number')return{integerValue:String(v)};return{stringValue:v};}
function data(obj){return {fields:Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,field(v)]))};}
const json=(d,status=200)=>new Response(JSON.stringify(d),{status});
async function run({mode=env,deny=false,old=false,details={},method='POST',authorization='Bearer '+'a'.repeat(100)}={}){
 let sends=[];
 const fetcher=async(url,opts)=>{if(url.includes('/trackerJobs/'))return deny?json({},403):json(data(old?{...job,createdAt:'2026-12-01T10:00:00Z'}:job));if(url.includes('/trackerCustomers/'))return json(data(customer));if(url.includes('/trackerBookkeepingDrafts/'))return Object.keys(details).length?json(data(details)):json({},404);if(url.includes('api.resend.com')){sends.push({headers:opts.headers,data:JSON.parse(opts.body)});return json({id:'queued'});}throw Error('unexpected request');};
 let result={};
 await createBookkeepingIntakeHandler(mode,fetcher)({method,headers:{authorization},body:{jobId:'B'.repeat(20),details}},{setHeader(){},status(code){result.code=code;return this;},json(data){result.data=data;return this;}});
 return {result,sends};
}
test('produces only needed accounting fields; unknown fields stay null',()=>{const e=buildBookkeepingEvent(job,customer);assert.equal(e.orderDate,'2027-01-01');assert.equal(e.items[0].quantity,6);assert.equal(e.priceCents,null);assert.equal(e.taxMode,'');assert.doesNotMatch(JSON.stringify(e),/555111|nobody|private-token|private-file|private-note/);});
test('owner-only sync accepts internal payload, no customer notification',async()=>{const {result,sends}=await run({details:{source:'Phone',priceCents:3000,taxMode:'Included',taxRateBps:925}});assert.equal(result.code,200);assert.equal(sends.length,1);assert.deepEqual(sends[0].data.to,['hello@printflowstudio.com']);assert.equal(JSON.parse(sends[0].data.text).priceCents,3000);assert.equal(JSON.parse(sends[0].data.text).taxRateBps,925);});
test('repeat input has same idempotency key; different financial details can be acknowledged separately',async()=>{const a=await run(),b=await run(),c=await run({details:{priceCents:3000}});assert.equal(a.sends[0].headers['Idempotency-Key'],b.sends[0].headers['Idempotency-Key']);assert.notEqual(a.sends[0].headers['Idempotency-Key'],c.sends[0].headers['Idempotency-Key']);});
test('preview, historical, unauthorized, invalid money and unauthenticated never send',async()=>{for(const x of [{mode:{...env,VERCEL_ENV:'preview'}},{old:true},{deny:true},{details:{priceCents:-100}},{authorization:''},{method:'GET'}]){const {result,sends}=await run(x);assert.ok(result.code>=400);assert.equal(sends.length,0);}});
test('explicit zero remains present and invalid tax amount is rejected',()=>{assert.equal(validateBookkeepingInput({priceCents:0,taxCents:0}).priceCents,0);assert.throws(()=>validateBookkeepingInput({priceCents:100,taxMode:'Actual tax',taxCents:200}));});
