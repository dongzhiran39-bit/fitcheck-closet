import fs from 'node:fs';
import path from 'node:path';
import {hash,readJson,writeJson} from './cache.js';
import {AppError,imageType,friendlyMessage} from './clothsy.js';
import {assembleOutfits} from './catalog.js';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export class Engine {
 constructor({clothsy,cache,budget,demo,dir='server/data',delay=sleep,pollMs=2500,demoMs=2800,download=globalThis.fetch}) {Object.assign(this,{clothsy,cache,budget,demo,dir,delay,pollMs,demoMs,download});this.runs=new Map();this.queue=Promise.resolve();this.accountCache=null;this.thumbnails=new Map();}
 async credits(force=false){if(!force&&this.accountCache&&Date.now()-this.accountCache.time<30000)return this.accountCache.credits;const {credits}=await this.clothsy.account();this.accountCache={credits,time:Date.now()};return credits;}
 quote(input){const outfits=input.outfits?assembleOutfits(input.garments):[];const missing=input.garments.filter(g=>!this.cache.get(this.cache.key(input.person,g)));let chains=0;for(const o of outfits.filter(o=>o.top)){const top=input.garments.find(g=>g.id===o.top), bottom=input.garments.find(g=>g.id===o.bottom);const result=this.cache.get(this.cache.key(input.person,top));if(!result||!this.cache.get(this.cache.key(result.bytes,bottom)))chains++;}return {credits:input.mode==='demo'?0:missing.length+chains,cached:input.garments.length-missing.length,outfits,garmentCount:input.garments.length};}
 async start(input){
  const fingerprint=hash(JSON.stringify({person:hash(input.person),garments:input.garments.map(g=>({identity:g.identity,category:g.category,title:g.title})),mode:input.mode,outfits:input.outfits}));
  const previous=this.runs.get(input.requestId)||readJson(`${this.dir}/runs/${input.requestId}.json`,null);
  if(previous){if(previous.fingerprint!==fingerprint)throw new AppError('INVALID_REQUEST',409,'This request ID was already used for different images. Start a new run.');this.runs.set(previous.id,previous);return this.view(previous);}
  const quote=this.quote(input);this.budget.reserve(quote.credits);
  try {if(input.mode==='live'&&quote.credits){const credits=await this.credits(true);if(credits<this.budget.reserved)throw new AppError('INSUFFICIENT_CREDITS',402);}}
  catch(e){this.budget.release(quote.credits);throw e;}
  const run={id:input.requestId,fingerprint,mode:input.mode,status:'pending',createdAt:Date.now(),cost:quote.credits,items:input.garments.map(g=>({id:g.id,title:g.title,category:g.category,status:'queued',kind:'garment',garments:[this.publicGarment(g)]})),outfits:quote.outfits.map(o=>({...o,garments:o.garments.map(g=>this.publicGarment(g)),status:'queued',kind:'outfit-chain'}))};
  this.runs.set(run.id,run);this.save(run);
  this.queue=this.queue.then(()=>this.process(run,input,quote)).catch(()=>{});
  return this.view(run);
 }
 publicGarment(g){
 let image=g.image;
 if(!g.sample&&g.bytes){const file=hash(g.bytes)+'.jpg';fs.mkdirSync(this.cache.dir,{recursive:true});fs.writeFileSync(path.join(this.cache.dir,file),g.bytes);image='/results/'+file;}
 if(g.url){const key=hash(g.url);this.thumbnails.set(key,g.url);image='/api/thumbnails/'+key;}
 return {id:g.id,title:g.title,category:g.category,image};
 }
 save(run){writeJson(`${this.dir}/runs/${run.id}.json`,run);}
 view(run){return run;}
 async process(run,input,quote){
  let remaining=quote.credits;const results=new Map();let personId;let stopped=false;
  const task=async(item,person,g,index,kind,combo)=>{
   const key=this.cache.key(person,g), cached=input.mode==='live'&&this.cache.get(key);
   if(cached){Object.assign(item,{status:'success',resultUrl:cached.resultUrl,cached:true,label:'Cached result · no credit used'});this.save(run);return cached;}
   if(stopped&&input.mode==='live'){Object.assign(item,{status:'failed',message:'Skipped because an earlier try-on failed. No additional try-on was started.'});this.save(run);return null;}
   item.status='processing';this.save(run);
   if(input.mode==='demo'){await this.delay(this.demoMs);Object.assign(item,this.demo.result(hash(input.person),g,combo),{status:'success'});this.save(run);return {bytes:person,...item};}
   try {
    let pid;
    if(kind==='garment'){personId??=(await this.clothsy.upload(input.person,imageType(input.person))).id;pid=personId;}
    else pid=(await this.clothsy.upload(person,imageType(person))).id;
    const garmentSource=g.bytes?{garmentImageId:(await this.clothsy.upload(g.bytes,imageType(g.bytes))).id}:{garmentImageUrl:g.url};
    const idem=`${run.id}-${index}`;this.budget.begin(idem);remaining=Math.max(0,remaining-1);
    let started;try{started=await this.createWithRetry({personImageId:pid,...garmentSource,title:g.title},idem,item,run);}catch(e){this.budget.failed(idem);throw e;}
    this.budget.accepted(idem,{kind,garmentTitle:g.title,clothsyId:started.id,creditsRemaining:this.accountCache?Math.max(0,this.accountCache.credits-1):null});
    if(this.accountCache)this.accountCache.credits=Math.max(0,this.accountCache.credits-1);
    item.clothsyId=started.id;this.save(run);
    const result=await this.wait(started.id,item,run);
    const response=await this.download(result.resultUrl,{signal:AbortSignal.timeout(30000),redirect:'error'});
    if(!response.ok)throw new AppError('IMAGE_DOWNLOAD_FAILED',502);
    const bytes=Buffer.from(await response.arrayBuffer());imageType(bytes);
    const saved=this.cache.put(key,bytes,{title:g.title,category:g.category,clothsyId:started.id,garmentIdentity:g.identity,personHash:hash(person),sample:g.sample||null,originalPersonHash:hash(input.person),combo:combo||null,kind});
    Object.assign(item,{status:'success',resultUrl:saved.resultUrl,label:'AI-generated try-on'});this.save(run);return saved;
   }catch(e){stopped=true;Object.assign(item,{status:'failed',message:e instanceof AppError?e.message:friendlyMessage()});this.save(run);return null;}
  };
  try{
   for(let i=0;i<input.garments.length;i++){const g=input.garments[i];results.set(g.id,await task(run.items[i],input.person,g,i,'garment'));}
   for(let i=0;i<quote.outfits.length;i++){
    const o=quote.outfits[i],item=run.outfits[i];
    if(o.dress){const source=run.items.find(g=>g.id===o.dress);Object.assign(item,{...source,id:o.id,kind:'outfit-chain'});this.save(run);continue;}
    const top=results.get(o.top);if(!top){Object.assign(item,{status:'failed',message:'The top preview must finish before this outfit can be built.'});this.save(run);continue;}
    await task(item,top.bytes,input.garments.find(g=>g.id===o.bottom),`outfit-${i}`,'outfit-chain',`${o.top}+${o.bottom}`);
   }
  }finally{this.budget.release(remaining);run.status='complete';this.save(run);}
 }
 // Docs: retry 429/500/502/503 with the SAME Idempotency-Key (never double-charges). START_FAILED has been transient in practice.
 async createWithRetry(payload,idem,item,run){const waits=[3000,8000,15000];for(let attempt=0;;attempt++){try{return await this.clothsy.create(payload,idem);}catch(e){if(attempt>=waits.length||!['START_FAILED','RATE_LIMITED','INTERNAL_ERROR','UNAVAILABLE','NETWORK_ERROR'].includes(e.code))throw e;const ms=e.retryAfter?Math.min(e.retryAfter*1000,60000):waits[attempt];item.message=`Clothsy is busy (${e.code}). Retrying in ${Math.round(ms/1000)}s with the same request, no extra credit…`;this.save(run);await this.delay(ms);delete item.message;}}}
 async wait(id,item,run){let since=Date.now();for(;;){await this.delay(this.pollMs);if(Date.now()-since>(this.pollTimeoutMs??1200000)){item.status='timeout';item.message=friendlyMessage('TIMEOUT');this.save(run);while(!item.resume)await this.delay(500);delete item.resume;item.status='processing';since=Date.now();}
 try{const result=await this.clothsy.retrieve(id);if(result.status==='success')return result;if(result.status==='failed')throw new AppError('TRYON_FAILED',422,'This try-on did not finish. Clothsy returns credits for failed results.');delete item.message;}
 catch(e){if(['RATE_LIMITED','NETWORK_ERROR','UNAVAILABLE','INTERNAL_ERROR'].includes(e.code)){item.message=e.message;this.save(run);await this.delay(e.code==='RATE_LIMITED'?15000:5000);continue;}throw e;}
 }}
 resume(id){const run=this.runs.get(id);if(!run)throw new AppError('NOT_FOUND',404);for(const item of [...run.items,...run.outfits])if(item.status==='timeout')item.resume=true;return this.view(run);}
}
