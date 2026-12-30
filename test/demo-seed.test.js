import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {Cache,hash} from '../server/cache.js';
import {Budget} from '../server/credits.js';
import {Demo} from '../server/demo.js';
import {Engine} from '../server/engine.js';
import {samples} from '../server/catalog.js';

const person=fs.readFileSync('public/samples/person-sample.jpg');
const garment=id=>{const s=samples.find(x=>x.id===id),bytes=fs.readFileSync('public'+s.image);return {...s,bytes,identity:hash(bytes)};};

test('bundled demo replays the real jacket, bottom and complete outfit without Clothsy',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fitcheck-demo-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const calls=[];
 const clothsy=new Proxy({}, {get:(_,name)=>async()=>{calls.push(name);throw new Error('Remote call forbidden');}});
 const budget=new Budget({dir,max:0,log:path.join(dir,'credits.log')});
 const engine=new Engine({clothsy,cache:new Cache(path.join(dir,'cache')),budget,demo:new Demo(),dir,delay:async()=>{}});
 const jacket=garment('top-denim-jacket'),bottom=garment('bottom-black-trousers');
 await engine.start({person,garments:[jacket,bottom],mode:'demo',outfits:true,requestId:'bundled-demo-test'});
 await engine.queue;
 const run=engine.runs.get('bundled-demo-test');
 const items=[...run.items,...run.outfits];
 assert.equal(items.length,3);
 for(const item of items){
  assert.equal(item.status,'success');assert.equal(item.placeholder,false);
  assert.ok(fs.existsSync(path.join('public',item.resultUrl)));
  assert.notDeepEqual(fs.readFileSync(path.join('public',item.resultUrl)),person);
 }
 assert.notEqual(run.items[0].resultUrl,run.outfits[0].resultUrl);
 assert.match(run.items[1].label,/complete outfit|cached Clothsy result/);
 assert.equal(calls.length,0);assert.equal(budget.used,0);
});

test('a failed live try-on stops the remaining garments in that run',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fitcheck-stop-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 let starts=0;
 const clothsy={account:async()=>({credits:20}),upload:async()=>({id:'image'}),create:async()=>{starts++;return {id:'job'};},retrieve:async()=>({status:'failed'})};
 const {AppError}=await import('../server/clothsy.js');
 clothsy.create=async()=>{starts++;throw new AppError('PERSON_PHOTO_REJECTED',422);};
 const budget=new Budget({dir,max:6,log:path.join(dir,'credits.log')});
 const engine=new Engine({clothsy,cache:new Cache(path.join(dir,'cache')),budget,demo:new Demo(),dir,delay:async()=>{}});
 const first= garment('top-denim-jacket'),bottom=garment('bottom-black-trousers');
 await engine.start({person,garments:[first,bottom],mode:'live',outfits:true,requestId:'stop-on-failure'});
 await engine.queue;
 const run=engine.runs.get('stop-on-failure');
 assert.equal(starts,1);
 assert.equal(run.status,'complete');
 assert.match(run.items[1].message,/Skipped/);
 assert.equal(run.outfits[0].status,'failed');
 assert.equal(budget.reserved,0);
});
