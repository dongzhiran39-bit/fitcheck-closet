import fs from 'node:fs';
import {build} from 'vite';

// Public hosting: replay saved images entirely in the browser.
// This bundle contains no server, API key, or live try-on capability.
const outDir='dist/static-demo';
const rawBase=process.env.STATIC_BASE||'/';
if(!/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(rawBase))throw new Error('Invalid STATIC_BASE');
const sub=rawBase==='/'?'':rawBase.slice(0,-1);

function prefixSource(code){
 return code
  .replace(/(['"\x60])\/(samples|demo|widget\.js)/g,(_,q,p)=>q+sub+'/'+p)
  .replace(/location\.origin\}\/(samples|widget\.js)/g,(_,p)=>'location.origin}'+sub+'/'+p)
  .replace(/href="\/"/g,'href="'+rawBase+'"')
  .replace(/href="\/demo-store"/g,'href="'+(sub?rawBase+'?store=1':'/demo-store')+'"');
}

await build({
 mode:'production',
 base:rawBase,
 define:{'import.meta.env.VITE_STATIC_DEMO':JSON.stringify('true')},
 plugins:sub?[{
  name:'static-subpath',
  enforce:'pre',
  transform(code,id){
   const file=id.split('?')[0].replace(/\\/g,'/');
   if(/\/(src\/(main\.jsx|static-demo\.js)|server\/catalog\.js)$/.test(file))return {code:prefixSource(code),map:null};
  }
 }]:[],
 build:{outDir,emptyOutDir:true}
});

if(sub){
 let w=fs.readFileSync(outDir+'/widget.js','utf8');
 const a="const app=new URL('/',host);";
 if(!w.includes(a))throw new Error('Widget root not found');
 w=w.replace(a,"const app=new URL("+JSON.stringify(rawBase)+",host);");
 fs.writeFileSync(outDir+'/widget.js',w);
 fs.copyFileSync(outDir+'/index.html',outDir+'/404.html');
}
fs.writeFileSync(outDir+'/.nojekyll','');
fs.writeFileSync(outDir+'/_redirects','/demo-store /index.html 200'+String.fromCharCode(10));
fs.writeFileSync(outDir+'/_headers',[
 '/*',
 '  X-Content-Type-Options: nosniff',
 "  Content-Security-Policy: default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'",
 ''
].join(String.fromCharCode(10)));
console.log('Built zero-credit static demo in '+outDir+' (base '+rawBase+')');
