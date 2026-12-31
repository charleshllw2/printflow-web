import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
const routes={ 'index.html':'home','collections.html':'collections','custom-apparel.html':'custom-apparel','custom-dtf.html':'custom-dtf','contact.html':'contact','request-quote.html':'quote-information' };
const descriptions={
 home:'Custom T-shirt printing and DTF transfers in Chattanooga, TN. No minimum on standard tees, local pickup by arrangement and nationwide shipping. Request a quote.',
 collections:'Explore original PrintFlow Studio graphic tee designs in Chattanooga. Choose a design and request a personalized custom apparel quote.',
 'custom-apparel':'Custom shirts, hoodies and group apparel for Chattanooga businesses, churches, families and teams. Standard custom tees start at $29.99. No minimum on standard tees.',
 'custom-dtf':'Custom ready-to-press DTF transfers printed in Chattanooga, TN. Send your artwork for individual transfers or gang sheets, with local pickup or nationwide shipping.',
 contact:'Contact PrintFlow Studio in Chattanooga, Tennessee for custom T-shirts, business and church apparel, and DTF transfers. Request a personalized quote.',
 'quote-information':'Start a custom apparel or DTF quote with PrintFlow Studio.'
};
const origin='https://www.printflowstudio.com';
const preview=process.env.VERCEL_ENV==='preview';
const token=(process.env.GOOGLE_SITE_VERIFICATION||'').trim();
if(token&&!/^[\w-]+$/.test(token))throw new Error('GOOGLE_SITE_VERIFICATION must contain only the Google token, not an HTML tag.');
const ga=(process.env.GA4_MEASUREMENT_ID??'G-MW2N70WBQ4').trim();
if(ga&&!/^G-[A-Z0-9]+$/.test(ga))throw new Error('GA4_MEASUREMENT_ID must be a G- measurement ID.');
const verification=token&&!preview?`<meta name="google-site-verification" content="${token}">`:'';
const analytics=ga&&!preview?`<script async src="https://www.googletagmanager.com/gtag/js?id=${ga}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}');</script>`:'';
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const logo=origin+'/2027/images/d0a0b40c7d97bafc7e80.jpg';
const photos={
 home:origin+'/2027/images/5065beadacd4c63f06d9.jpg',
 collections:origin+'/2027/images/677995353b906fa9adfd.jpg',
 'custom-apparel':origin+'/2027/images/365f2a992d2ab9610956.jpg',
 'custom-dtf':origin+'/2027/images/printflow-original-dtf-hero.jpg',
 contact:logo,'quote-information':logo
};
const organization={'@type':'Organization','@id':origin+'/#organization',name:'PrintFlow Studio',url:origin+'/',logo:{'@type':'ImageObject',url:logo},description:'Custom T-shirts, group apparel and ready-to-press DTF transfers in Chattanooga, Tennessee, with local pickup by arrangement and nationwide shipping.',telephone:'+14235583692',email:'hello@printflowstudio.com',areaServed:{'@type':'City',name:'Chattanooga',containedInPlace:{'@type':'State',name:'Tennessee'}}};
const website={'@type':'WebSite','@id':origin+'/#website',name:'PrintFlow Studio',url:origin+'/',publisher:{'@id':organization['@id']}};
const businessHours = '<div aria-label="Business hours" style="margin-top:10px;line-height:1.6"><strong>Business hours:</strong> Monday–Friday: 9 AM–5 PM · Saturday: 9 AM–12 PM · Sunday: Closed (Eastern Time)</div>';
const footerLinks='<nav aria-label="Printing services and guides" style="display:flex;flex-wrap:wrap;gap:10px 18px;margin-top:14px;font-size:13px;line-height:1.6"><a style="color:inherit;text-decoration:underline" href="/custom-t-shirts-chattanooga">Custom T-shirts</a><a style="color:inherit;text-decoration:underline" href="/custom-shirts-no-minimum-chattanooga">No-minimum shirts</a><a style="color:inherit;text-decoration:underline" href="/business-shirts-chattanooga">Business apparel</a><a style="color:inherit;text-decoration:underline" href="/church-shirts-chattanooga">Church shirts</a><a style="color:inherit;text-decoration:underline" href="/dtf-transfers-chattanooga">DTF printing services</a><a style="color:inherit;text-decoration:underline" href="/blog">Printing guides</a><a style="color:inherit;text-decoration:underline" href="/faq">FAQ</a></nav>';

await mkdir('dist/2027',{recursive:true});
await cp('launch-2027/images','dist/2027/images',{recursive:true});
for(const [file,route] of Object.entries(routes)){
 let h=await readFile('launch-2027/'+file,'utf8');
 h=h.replace(/(href|src)="(images\/[^"]+)"/g,'$1="/2027/$2"');
 h=h.replace(/url\((['"]?)(images\/[^)'" ]+)\1\)/g,'url($1/2027/$2$1)');
 h=h.replace(/href="(index|collections|custom-apparel|custom-dtf|contact|request-quote)\.html"/g,(m,name)=>'href="'+(name==='index'?'/':'/2027/'+routes[name+'.html'])+'"');
 h=h.replaceAll('https://www.printflowstudio.com/request-quote','/request-quote').replaceAll('https://www.printflowstudio.com/privacy-policy','/privacy-policy');
 const url=origin+(route==='home'?'/':route==='quote-information'?'/request-quote':'/2027/'+route);
 h=h.replace(/<html>/i,'<html lang="en">').replace(/<meta name="(?:description|robots)"[^>]*>/gi,'');
 const indexable=route!=='quote-information'&&!preview;
 const robots='<meta name="robots" content="'+(indexable?'index,follow,max-image-preview:large':'noindex,nofollow')+'">';
 const title=h.match(/<title>(.*?)<\/title>/s)?.[1]?.replaceAll('&amp;','&')||'PrintFlow Studio';
 const graph=[organization,website,{'@type':'WebPage','@id':url+'#webpage',url,name:title,description:descriptions[route],inLanguage:'en-US',isPartOf:{'@id':website['@id']},about:{'@id':organization['@id']}}];
 if(route!=='home')graph.push({'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:origin+'/'},{'@type':'ListItem',position:2,name:title,item:url}]});
 if(['custom-apparel','custom-dtf'].includes(route))graph.push({'@type':'Service','@id':url+'#service',name:route==='custom-apparel'?'Custom apparel printing':'Ready-to-press DTF transfers',description:descriptions[route],url,provider:{'@id':organization['@id']},areaServed:organization.areaServed});
 const social='<meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(descriptions[route])+'"><meta property="og:type" content="website"><meta property="og:url" content="'+url+'"><meta property="og:site_name" content="PrintFlow Studio"><meta property="og:image" content="'+photos[route]+'"><meta name="twitter:card" content="summary_large_image">';
 const schema='<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph}).replace(/</g,'\\u003c')+'</script>';
 if(route!=='quote-information')h=h.replace(/(<div class="footer"[^>]*>[\s\S]*?)(<\/div>)/,(_m,start,end)=>start+businessHours+footerLinks+end);
 if(route==='contact')h=h.replace('<strong>SERVICE AREA</strong>','<strong>BUSINESS HOURS (ET)</strong><p>Monday–Friday: 9 AM–5 PM<br>Saturday: 9 AM–12 PM<br>Sunday: Closed</p><strong>SERVICE AREA</strong>');
 h=h.replace('</head>','<meta name="description" content="'+esc(descriptions[route])+'"><link rel="canonical" href="'+url+'">'+robots+social+schema+(indexable?verification+analytics:'')+'</head>');
 await writeFile('dist/2027/'+route+'.html',h);
 if(file==='index.html') await writeFile('dist/index.html',h);
}
let sitemap=await readFile('dist/sitemap.xml','utf8');
sitemap=sitemap.replace(/<url>\s*<loc>https:\/\/www\.printflowstudio\.com\/(?:shop(?:\/[^<]*)?|dtf-transfers)<\/loc>\s*<\/url>\s*/g,'');
sitemap=sitemap.replace('</urlset>',Object.values(routes).filter(r=>r!=='home'&&r!=='quote-information').map(r=>'  <url><loc>https://www.printflowstudio.com/2027/'+r+'</loc></url>').join('\n')+'\n</urlset>');
await writeFile('dist/sitemap.xml',sitemap);
console.log('2027 quote-only storefront assembled; existing services, quote, privacy and order shells preserved.');
