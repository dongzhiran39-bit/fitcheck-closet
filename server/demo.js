import path from 'node:path';
import fs from 'node:fs';
import {readJson} from './cache.js';
export class Demo {
 constructor(dir='public/demo'){this.dir=dir;}
 result(personHash,garment,combo) {
  const entries=readJson(path.join(this.dir,'manifest.json'),[]);
  const exact=entries.find(e=>e.personHash===personHash&&e.garmentIdentity===garment.identity&&(e.combo||null)===(combo||null));
  const entry=exact||entries.find(e=>e.category===garment.category&&Boolean(e.combo)===Boolean(combo));
  if(entry&&/^[a-zA-Z0-9._-]+$/.test(entry.file)&&fs.existsSync(path.join(this.dir,entry.file)))return {resultUrl:`/demo/${entry.file}`,demo:true,label:exact?'Demo preview (cached Clothsy result)':'Demo preview (cached sample result)',placeholder:false};
  return {resultUrl:'/samples/person-sample.jpg',demo:true,placeholder:true,label:'Demo placeholder — no cached Clothsy result supplied. Original sample photo; clothing is unchanged.'};
 }
}
