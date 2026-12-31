import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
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
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
 const env={VERCEL_ENV:'production',PRINTFLOW_WEBSITE_INTAKE_ENABLED:'true',PRINTFLOW_INTAKE_SERVICE_ACCOUNT_JSON:JSON.stringify({project_id:'printflow-studio-e4a98',client_email:'test@example.com',private_key:privateKey})};
 const records=new Map();
 async function mock(url,options){
  if(url.includes('oauth2.googleapis.com'))return {ok:true,json:async()=>({access_token:'TEST'})};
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
