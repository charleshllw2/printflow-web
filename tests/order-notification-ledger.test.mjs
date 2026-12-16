import {test} from 'node:test';import assert from 'node:assert/strict';import {createNotificationLedger} from '../server/order-notification-ledger.js';
const job='X'.repeat(20), key=job+'/pickup/sms';
test('claims use create-only and an existing reservation cannot send again',async()=>{
 let seen=false;const l=createNotificationLedger({authorization:'Bearer test',documentsBase:'https://example.invalid',fetchImpl:async(url,o)=>{
  if(o.method==='PATCH'){assert.match(url,/currentDocument.exists=false$/);return new Response(null,{status:seen?412:(seen=true,200)});}
  return new Response(null,{status:200});
 }});
 assert.equal(await l.reserve(key),true);assert.equal(await l.reserve(key),false);
});
test('failed read or unexpected reservation status fails closed',async()=>{
 const l=createNotificationLedger({authorization:'Bearer test',documentsBase:'https://example.invalid',fetchImpl:async (url,o)=>new Response(null,{status:o.method==='PATCH'?412:403})});
 await assert.rejects(()=>l.reserve(key)); await assert.rejects(()=>l.reserve('wrong'));
});
