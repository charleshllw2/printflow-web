import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
const routes={ 'index.html':'home','collections.html':'collections','custom-apparel.html':'custom-apparel','custom-dtf.html':'custom-dtf','contact.html':'contact','request-quote.html':'quote-information' };
const descriptions={
 home:'Custom apparel and DTF printing in Chattanooga. Explore PrintFlow Studio collections and request a personal quote.',
 collections:'Explore original PrintFlow Studio artwork and request a personalized apparel quote.',
 'custom-apparel':'Request custom shirts, hoodies and apparel for your business, church, group or event in Chattanooga.',
 'custom-dtf':'See client transfer examples and request custom DTF printing in Chattanooga.',
 contact:'Contact PrintFlow Studio in Chattanooga for custom apparel and DTF projects.',
 'quote-information':'Start a custom apparel or DTF quote with PrintFlow Studio.'
};
const origin='https://www.printflowstudio.com';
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
 const robots=route==='quote-information'||process.env.VERCEL_ENV==='preview'?'<meta name="robots" content="noindex,nofollow">':'';
 const title=h.match(/<title>(.*?)<\/title>/s)?.[1]?.replaceAll('&amp;','&')||'PrintFlow Studio';
 const graph=[{'@type':'Organization','@id':origin+'/#organization',name:'PrintFlow Studio',url:origin+'/'},{'@type':'WebPage','@id':url+'#webpage',url,name:title}];
 if(route!=='home')graph.push({'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:origin+'/'},{'@type':'ListItem',position:2,name:title,item:url}]});
 h=h.replace('</head>','<meta name="description" content="'+descriptions[route]+'"><link rel="canonical" href="'+url+'">'+robots+'<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph})+'</script></head>');
 await writeFile('dist/2027/'+route+'.html',h);
 if(file==='index.html') await writeFile('dist/index.html',h);
}
let sitemap=await readFile('dist/sitemap.xml','utf8');
sitemap=sitemap.replace(/<url>\s*<loc>https:\/\/www\.printflowstudio\.com\/(?:shop(?:\/[^<]*)?|dtf-transfers)<\/loc>\s*<\/url>\s*/g,'');
sitemap=sitemap.replace('</urlset>',Object.values(routes).filter(r=>r!=='home'&&r!=='quote-information').map(r=>'  <url><loc>https://www.printflowstudio.com/2027/'+r+'</loc></url>').join('\n')+'\n</urlset>');
await writeFile('dist/sitemap.xml',sitemap);
console.log('2027 quote-only storefront assembled; existing services, quote, privacy and order shells preserved.');
