import path from 'node:path';
import fs from 'node:fs';
import {readJson} from './cache.js';
export class Demo {
 constructor(dir='public/demo'){this.dir=dir;}
 result(personHash,garment,combo) {
  const entries=readJson(path.join(this.dir,'manifest.json'),[]);
  const exact=entries.find(e=>e.personHash===personHash&&e.garmentIdentity===garment.identity&&(e.combo||null)===(combo||null));
  // Save credits: a standalone bottom preview can reuse the saved complete outfit in demo mode only.
  const reused=!exact&&!combo&&garment.category==='bottom'?entries.find(e=>e.combo&&e.category==='bottom'&&e.personHash===personHash&&e.garmentIdentity===garment.identity):null;
  const entry=exact||reused||entries.find(e=>e.category===garment.category&&Boolean(e.combo)===Boolean(combo))||entries.find(e=>e.category===garment.category&&e.combo);
  if(entry&&/^[a-zA-Z0-9._-]+$/.test(entry.file)&&fs.existsSync(path.join(this.dir,entry.file))){
   const label=exact?'Demo preview (cached Clothsy result)':reused?'Demo preview reused from the saved complete outfit with the denim jacket · no credit used':'Demo preview (cached sample result)';
   return {resultUrl:`/demo/${entry.file}`,demo:true,label,placeholder:false};
  }
  return {resultUrl:'/samples/person-sample.jpg',demo:true,placeholder:true,label:'Demo placeholder — no cached Clothsy result supplied. Original sample photo; clothing is unchanged.'};
 }
}
