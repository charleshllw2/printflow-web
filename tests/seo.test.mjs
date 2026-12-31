import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
const origin = 'https://www.printflowstudio.com';
const sitemap = await readFile('dist/sitemap.xml', 'utf8');
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
const titles = new Set(), descriptions = new Set(), incoming = new Set();
const config = JSON.parse(await readFile('vercel.json','utf8'));
const shopPageSource = '/shop/:path([^./]+)+';
const redirectPath = path => config.redirects.some(r=>r.source===path || (r.source===shopPageSource && /^\/shop(?:\/[^./]+)+$/.test(path)) || (r.source.endsWith('/:path*') && path.startsWith(r.source.slice(0,-6))));
for (const url of urls) test(url, async () => {
  const path = new URL(url).pathname;
  const html = await readFile(path === '/' ? 'dist/index.html' : `dist${path}.html`, 'utf8');
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, 'one H1 in initial HTML');
  assert.equal((html.match(/<title[ >]/g) || []).length, 1, 'one title');
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1, 'one canonical');
  assert.match(html, new RegExp(`rel="canonical" href="${url.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}"`));
  assert.doesNotMatch(html, /noindex|nofollow|ADMIN TODO/);
  const title = html.match(/<title[^>]*>(.*?)<\/title>/s)?.[1];
  const description = html.match(/name="description" content="([^"]+)"/)?.[1];
  assert.ok(title); assert.ok(description);
  assert.ok(!titles.has(title), `duplicate title ${title}`); titles.add(title);
  assert.ok(!descriptions.has(description), `duplicate description ${description}`); descriptions.add(description);
  const schemas = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  assert.equal(schemas.length,1);
  const graph=schemas[0]['@graph'];
  assert.ok(graph.some(e=>e['@id']===origin+'/#organization'));
  assert.ok(graph.some(e=>e['@type']==='WebPage' && e.url===url));
  if(path.startsWith('/blog/')){
    const article=graph.find(e=>e['@type']==='Article');
    assert.ok(article?.image?.[0]?.startsWith(origin));
    assert.match(article.datePublished,/^\d{4}-\d{2}-\d{2}$/);
    assert.equal(article.publisher['@id'],origin+'/#organization');
  }
  if(path==='/'||path.startsWith('/2027/')) assert.match(html,/src="\/2027\/images\//);
  else assert.match(html,/src="(?:\/printflow-logo-transparent\.png|\/2027\/images\/d0a0b40c7d97bafc7e80\.jpg)"/);
  assert.doesNotMatch(html,/src="\/printflow-logo-original\.png"/);
  assert.ok(!graph.some(e=>e.aggregateRating||e.review||e.geo||e.address));
  if(path!=='/')assert.ok(graph.some(e=>e['@type']==='BreadcrumbList'));
  if(path.startsWith('/shop/')){const product=graph.find(e=>e['@type']==='Product');assert.ok(product);assert.equal(product.offers.price,'29.99');assert.ok(!product.offers.availability);}
  for(const [,href] of html.matchAll(/<a[^>]*href="([^"]+)"/g)){
    const linked=new URL(href.replaceAll('&amp;','&'),url);
    if(linked.origin!==origin)continue;
    assert.ok(urls.includes(origin+linked.pathname)||redirectPath(linked.pathname),`broken internal link ${linked.pathname}`);
    if(linked.pathname!==path)incoming.add(linked.pathname);
  }
  for(const [,tag] of html.matchAll(/(<img\s[^>]*>)/g)){
    assert.match(tag,/alt="[^"]*"/);
    const src=tag.match(/src="([^"]+)"/)?.[1];
    if(src?.startsWith('/'))await access(src.startsWith('/2027/')?'dist'+src:'public'+src);
  }
});
test('temporarily withdrawn portfolio redirects and is not indexed',async()=>{
 const config=JSON.parse(await readFile('vercel.json','utf8'));
 assert.ok(config.redirects.some(r=>r.source==='/our-work'&&r.destination==='/'&&r.permanent===false));
 assert.ok(!urls.includes(origin+'/our-work'));
 await assert.rejects(access('dist/our-work.html'));
 assert.doesNotMatch(await readFile('dist/index.html','utf8'), /home-work-heading|small-town-pink-bow\.svg/);
});
test('error pages excluded and sitemap URLs unique',async()=>{
 assert.equal(new Set(urls).size,urls.length);assert.ok(urls.length>=20);assert.ok(urls.includes(origin+'/2027/collections'));assert.ok(!urls.some(u=>new URL(u).pathname==='/shop'||new URL(u).pathname.startsWith('/shop/')||new URL(u).pathname==='/dtf-transfers'));
 assert.ok(urls.every(u=>u.startsWith(origin)&&!u.includes('?')&&!/admin|login|404|api/.test(u)));
 assert.match(await readFile('dist/404.html','utf8'),/noindex/);
 assert.match(await readFile('dist/app-shell.html','utf8'),/noindex/);
});
test('shop routes redirect without deleting old catalog source',async()=>{for(const source of ['/shop',shopPageSource]) assert.ok(config.redirects.some(r=>r.source===source&&r.destination==='/2027/collections'&&r.permanent===false));assert.ok(config.redirects.some(r=>r.source==='/dtf-transfers'&&r.destination==='/2027/custom-dtf'&&r.permanent===false));await access('src/data/shopProducts.ts');});
test('important public pages have incoming links',()=>{
 for(const url of urls){const path=new URL(url).pathname;assert.ok(incoming.has(path),`orphan: ${path}`);}
});


test('2027 storefront adds public SEO metadata, local business identity and discoverable links',async()=>{
 const paths=['dist/index.html','dist/2027/collections.html','dist/2027/custom-apparel.html','dist/2027/custom-dtf.html','dist/2027/contact.html'];
 for(const path of paths){const html=await readFile(path,'utf8');assert.match(html,/name="robots" content="index,follow,max-image-preview:large"/);assert.match(html,/property="og:image"/);assert.match(html,/\+14235583692/);assert.match(html,/hello@printflowstudio\.com/);assert.match(html,/href="\/custom-shirts-no-minimum-chattanooga"/);assert.match(html,/href="\/blog"/);const ga=(process.env.GA4_MEASUREMENT_ID??'G-MW2N70WBQ4').trim();if(ga)assert.equal((html.match(/googletagmanager\.com\/gtag\/js\?id=/g)||[]).length,1);}
 const home=await readFile('dist/index.html','utf8');assert.match(home,/No minimum order on standard tees/);const dtf=await readFile('dist/2027/custom-dtf.html','utf8');assert.match(dtf,/printflow-original-dtf-hero\.jpg/);const quote=await readFile('dist/2027/quote-information.html','utf8');assert.match(quote,/noindex,nofollow/);assert.doesNotMatch(quote,/googletagmanager\.com\/gtag\/js\?id=/);
});

test('local-priority pages and practical DTF resources are discoverable',async()=>{
 const sitemap=await readFile('dist/sitemap.xml','utf8');
 const guide='/blog/dtf-gang-sheet-planning-guide';
 assert.ok(sitemap.includes(origin+guide));
 const dtf=await readFile('dist/dtf-transfers-chattanooga.html','utf8');
 assert.match(dtf,/Custom Ready-to-Press DTF Transfers in Chattanooga/);
 assert.ok(dtf.includes(guide));
 const shirts=await readFile('dist/custom-t-shirts-chattanooga.html','utf8');
 assert.ok(shirts.includes('/2027/custom-apparel'));
 assert.ok(shirts.includes('/custom-shirts-no-minimum-chattanooga'));
 const article=await readFile('dist'+guide+'.html','utf8');
 assert.ok(article.includes('/request-quote?service=dtf-transfers'));
 assert.ok(article.includes('/dtf-transfers-chattanooga'));
 assert.match(article,/datePublished":"2026-12-30"/);
 assert.match(await readFile('dist/blog/caring-for-dtf-printed-apparel.html','utf8'),/Quick DTF washing instructions/);
});
