import fs from 'node:fs';
import path from 'node:path';
import {readJson,writeJson} from './cache.js';
import {AppError} from './clothsy.js';
export class Budget {
 constructor({dir='server/data',max=Number(process.env.MAX_LIVE_TRYONS??6),log='.hack/credits.log'}={}) {this.file=path.join(dir,'budget.json');this.max=Number.isFinite(max)&&max>=0?Math.floor(max):0;this.log=log;this.state=readJson(this.file,{starts:{}});this.reserved=0;}
 get used(){return Object.keys(this.state.starts).length;}
 reserve(n) {if(this.used+this.reserved+n>this.max)throw new AppError('BUDGET_EXCEEDED',402);this.reserved+=n;}
 release(n){this.reserved=Math.max(0,this.reserved-n);}
 begin(key){if(this.state.starts[key])return; if(this.used>=this.max)throw new AppError('BUDGET_EXCEEDED',402);this.state.starts[key]={status:'reserved'};this.release(1);writeJson(this.file,this.state);}
 // A start Clothsy refused (e.g. 502 START_FAILED) used no credit: free its budget slot.
 failed(key){if(this.state.starts[key]?.status==='reserved'){delete this.state.starts[key];writeJson(this.file,this.state);}}
 accepted(key,details){const previous=this.state.starts[key];if(previous?.status==='accepted')return;this.state.starts[key]={status:'accepted',...details};writeJson(this.file,this.state);fs.mkdirSync(path.dirname(this.log),{recursive:true});fs.appendFileSync(this.log,JSON.stringify({time:new Date().toISOString(),...details,idempotencyKey:key})+'\n');}
}
