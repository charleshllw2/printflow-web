import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteEntry,quoteDocumentId,saveWebsiteQuote} from '../server/website-quote-intake.js';
const ref='92c942be-a824-414f-b878-902d479d119b';
const entry=quoteEntry({requestId:ref,contactName:'TEST',contactEmail:'test@example.com',initialService:'DTF',preselectedDesignName:'TEST design',quantity:'20',notes:'TEST project'});
test('preview cannot call external services, even if flag is enabled',async()=>{
 assert.equal(await saveWebsiteQuote(entry,{VERCEL_ENV:'preview',PRINTFLOW_WEBSITE_INTAKE_ENABLED:'true'},()=>{throw Error('Unexpected network call');}),false);
});
test('production enable flag defaults off',async()=>{
 assert.equal(await saveWebsiteQuote(entry,{VERCEL_ENV:'production'},()=>{throw Error('Unexpected network call');}),false);
});
test('create only request is stable and duplicate is accepted without creating another record',async()=>{
 const env={VERCEL_ENV:'production',PRINTFLOW_WEBSITE_INTAKE_ENABLED:'true',PRINTFLOW_QUOTE_WRITER_JSON:JSON.stringify({email:'test@example.com',password:'test-only'})};
 const records=new Map();
 async function mock(url,options){
  if(url.includes('identitytoolkit.googleapis.com'))return {ok:true,json:async()=>({idToken:'TEST',localId:'GldjPodpdac2yjfz6UDPAe3L95j1'})};
  assert.ok(url.endsWith('/'+quoteDocumentId(ref)+'?currentDocument.exists=false'));
  assert.equal(options.method,'PATCH');
  if(records.has(url))return {ok:false,json:async()=>({error:{status:'ALREADY_EXISTS'}})};
  records.set(url,JSON.parse(options.body).fields);return {ok:true};
 }
 assert.equal(await saveWebsiteQuote(entry,env,mock),true);
 assert.equal(await saveWebsiteQuote(entry,env,mock),true);
 assert.equal(records.size,1);
 assert.equal([...records.values()][0].design.stringValue,'TEST design');
 assert.equal([...records.values()][0].quantity.stringValue,'20');
});

test('rejects a token from any other account before contacting the database',async()=>{
 const env={VERCEL_ENV:'production',PRINTFLOW_WEBSITE_INTAKE_ENABLED:'true',PRINTFLOW_QUOTE_WRITER_JSON:JSON.stringify({email:'test@example.com',password:'test-only'})};
 let calls=0;
 await assert.rejects(saveWebsiteQuote(entry,env,async()=>{calls++;return {ok:true,json:async()=>({idToken:'TEST',localId:'other-user'})}}),/authentication failed/);
 assert.equal(calls,1);
});
