import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import handler from '../api/submit-inquiry.js';

test('shop page redirection excludes all four existing blog images and other image extensions',async()=>{
 const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 const routes=config.redirects.filter(r=>r.destination==='/2027/collections');
 assert.ok(routes.some(r=>r.source==='/shop'&&!r.permanent));
 assert.ok(routes.some(r=>r.source==='/shop/:path([^./]+)+'&&!r.permanent));
 assert.ok(!routes.some(r=>r.source==='/shop/:path*'));
 assert.ok(config.redirects.some(r=>r.source==='/dtf-transfers'&&r.destination==='/2027/custom-dtf'&&!r.permanent));
 // Equivalent matcher for the repeated dot-free path parameter.
 const matches=path=>routes.some(r=>r.source===path || (r.source==='/shop/:path([^./]+)+'&&/^\/shop(?:\/[^./]+)+$/.test(path)));
 for(const path of ['/shop','/shop/old-shirt','/shop/old/collection']) assert.equal(matches(path),true,path);
 for(const path of ['/shop/chattanooga-bridge.jpg','/shop/management-dogs.jpg','/shop/social-battery.jpg','/shop/scenic-city-sweater-weather.jpg','/shop/nested/sample.PNG','/shop/sample.webp','/shop/sample.svg','/shop/sample.gif']) assert.equal(matches(path),false,path);
});
test('named pages and blog metadata have no shop or premade catalog navigation',async()=>{
 for(const file of ['About','Returns','FAQ','BlogPost']){
  const text=await readFile(new URL('../src/pages/'+file+'.tsx',import.meta.url),'utf8');
  assert.doesNotMatch(text,/to="\/(?:shop|dtf-transfers)"|Ready-Made Shop|shopStandardTeePrice|direct online purchase/i,file);
 }
 const blog=await readFile(new URL('../src/data/blogPosts.ts',import.meta.url),'utf8');
 assert.doesNotMatch(blog,/ctaLink: "\/(?:shop|dtf-transfers)"|secondaryCtaLink: "\/dtf-transfers"|shirt shop/i);
});
test('mocked accepted email remains successful if private intake fails; actual email rejection still fails',async()=>{
 const keys=['VERCEL_ENV','RESEND_API_KEY','PRINTFLOW_WEBSITE_INTAKE_ENABLED','PRINTFLOW_INTAKE_SERVICE_ACCOUNT_JSON'];
 const original=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 const oldFetch=globalThis.fetch,oldLog=console.error;const logs=[];const calls=[];
 try {
  Object.assign(process.env,{VERCEL_ENV:'production',RESEND_API_KEY:'MOCK_DO_NOT_SEND',PRINTFLOW_WEBSITE_INTAKE_ENABLED:'true',PRINTFLOW_INTAKE_SERVICE_ACCOUNT_JSON:'{}'});
  console.error=(...args)=>logs.push(args);
  const request={method:'POST',headers:{origin:'https://www.printflowstudio.com','content-type':'application/json','x-real-ip':'192.0.2.1'},body:{kind:'quote',requestId:'92c942be-a824-414f-b878-902d479d119b',contactName:'TEST MOCK ONLY',contactEmail:'test@example.com',quantity:'1',purpose:'TEST',locations:'Front',artworkStatus:'Ready',dateNeeded:'2027-01-15',deliveryMethod:'pickup',initialService:'custom-apparel',notes:'TEST'}};
  function response(){return {code:0,body:null,setHeader(){},status(code){this.code=code;return this},json(body){this.body=body;return this}}}
  let mailAccepted=true;
  globalThis.fetch=async(url,options)=>{
   calls.push(String(url));assert.equal(url,'https://api.resend.com/emails');
   assert.equal(options.headers.Authorization,'Bearer MOCK_DO_NOT_SEND');
   return {ok:mailAccepted,status:mailAccepted?200:502,json:async()=>mailAccepted?{id:'MOCK_EMAIL_ID'}:{}};
  };
  // Missing mock service identity forces the private intake to fail without a network request.
  let res=response();await handler(request,res);
  assert.equal(res.code,200);assert.deepEqual(res.body,{success:true,reference:request.body.requestId});
  assert.ok(logs.some(args=>args[0]==='Order Desk quote intake failed after email delivery'&&args[1].reference===request.body.requestId));
  assert.equal(calls.length,1);
  mailAccepted=false;res=response();await handler(request,res);assert.equal(res.code,502);assert.equal(calls.length,2);
  process.env.VERCEL_ENV='preview';res=response();await handler(request,res);assert.equal(res.code,503);assert.equal(calls.length,2);
 } finally {
  globalThis.fetch=oldFetch;console.error=oldLog;
  for(const key of keys) if(original[key]===undefined)delete process.env[key];else process.env[key]=original[key];
 }
});

test('standard tee pricing matches public copy and legacy checkout while transfers retain separate pricing',async()=>{
 const source=async path=>readFile(new URL('../'+path,import.meta.url),'utf8');
 const settings=await source('src/data/businessSettings.ts');
 assert.match(settings,/customShirtStartingPrice: 29\.99/);
 assert.match(settings,/shopStandardTeePrice: 29\.99/);
 assert.match(settings,/transferBundlePrice: 27\.99/);
 assert.match(await source('api/create-shop-checkout.js'),/UNIT_AMOUNT = 2999/);
 assert.match(await source('launch-2027/custom-apparel.html'),/Standard custom tees start at \$29\.99/);
 assert.doesNotMatch(await source('src/pages/Quote.tsx'),/shop\/transfer design/i);
});
