import {samples,assembleOutfits} from '../server/catalog.js';

const runs=new Map();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const json=async url=>{const r=await fetch(url);if(!r.ok)throw new Error('The demo files could not be loaded.');return r.json();};
async function digest(buffer){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function remoteDigest(url){return digest(new TextEncoder().encode(url));}

async function input(form){
 if(form.get('consent')!=='true')throw new Error('Please confirm your age, photo ownership and processing consent first.');
 const list=JSON.parse(form.get('garments'));
 if(!Array.isArray(list)||!list.length||list.length>6)throw new Error('Choose between 1 and 6 garments.');
 const manifest=await json('/demo/manifest.json');
 const samplePerson=form.get('samplePerson')==='true';
 let personHash='custom';
 if(samplePerson)personHash=digest(await (await fetch('/samples/person-sample.jpg')).arrayBuffer());
 const garments=[];
 for(let i=0;i<list.length;i++){
  const g=list[i];
  if(g.sample){
   const s=samples.find(x=>x.id===g.sample);if(!s)throw new Error('Choose your garments again.');
   garments.push({...s,identity:digest(await(await fetch(s.image)).arrayBuffer())});
  }else{
   const file=form.get('garment-'+i);
   const id='static-'+crypto.randomUUID();
   if(file){const image=URL.createObjectURL(file);garments.push({id,title:g.title,category:g.category,image,identity:digest(await file.arrayBuffer())});}
   else{const u=new URL(g.url);if(u.protocol!=='https:')throw new Error('Use a direct public HTTPS image URL.');garments.push({id,title:g.title,category:g.category,image:u.href,identity:await remoteDigest(u.href)});}
  }
 }
 return {manifest,personHash,garments,outfits:form.get('outfits')==='true'?assembleOutfits(garments):[]};
}

function preview(data,g,combo=null){
 const es=data.manifest;
 const exact=es.find(e=>e.personHash===data.personHash&&e.garmentIdentity===g.identity&&(e.combo||null)===(combo||null));
 const reused=!exact&&!combo&&g.category==='bottom'?es.find(e=>e.combo&&e.category==='bottom'&&e.personHash===data.personHash&&e.garmentIdentity===g.identity):null;
 const e=exact||reused||es.find(e=>e.category===g.category&&Boolean(e.combo)===Boolean(combo))||es.find(e=>e.category===g.category&&e.combo);
 if(e)return {resultUrl:'/demo/'+e.file,demo:true,placeholder:false,label:exact?'Demo preview (cached Clothsy result)':reused?'Demo preview reused from the saved complete outfit with the denim jacket · no credit used':'Demo preview (cached sample result)'};
 return {resultUrl:'/samples/person-sample.jpg',demo:true,placeholder:true,label:'Demo placeholder — no cached Clothsy result supplied. Original sample photo; clothing is unchanged.'};
}
const pub=g=>({id:g.id,title:g.title,category:g.category,image:g.image});

export async function staticApi(url,options={}){
 if(url==='/api/config')return {forcedDemo:true,samples,budget:{max:0,used:0},demoSeeded:true};
 if(url.startsWith('/api/credits'))return {credits:null,mode:'demo'};
 if(url==='/api/quote'||url==='/api/runs'){
  const form=options.body,id=form.get('requestId');
  if(url==='/api/runs'&&runs.has(id))return runs.get(id);
  const data=await input(form);
  if(url==='/api/quote')return {credits:0,cached:0,outfits:data.outfits,garmentCount:data.garments.length};
  const items=data.garments.map(g=>({id:g.id,title:g.title,category:g.category,kind:'garment',status:'queued',garments:[pub(g)]}));
  const outfits=data.outfits.map(o=>({...o,garments:o.garments.map(pub),status:'queued',kind:'outfit-chain'}));
  const run={id,mode:'demo',status:'pending',cost:0,items,outfits};
  runs.set(id,run);
  (async()=>{
   for(let i=0;i<items.length;i++){items[i].status='processing';await sleep(650);Object.assign(items[i],preview(data,data.garments[i]),{status:'success'});}
   for(let i=0;i<outfits.length;i++){
    const o=data.outfits[i];outfits[i].status='processing';await sleep(650);
    const g=data.garments.find(g=>g.id===(o.dress||o.bottom));
    Object.assign(outfits[i],preview(data,g,o.dress?null:`${o.top}+${o.bottom}`),{status:'success'});
   }
   run.status='complete';
  })();
  return structuredClone(run);
 }
 if(url.startsWith('/api/runs/')){const run=runs.get(url.split('/')[3]);if(run)return structuredClone(run);}
 throw new Error('This public demo only replays saved try-ons.');
}
