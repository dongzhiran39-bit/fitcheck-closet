import fs from 'node:fs';
import path from 'node:path';
import {readJson,writeJson,hash} from '../server/cache.js';
const sampleHash=hash(fs.readFileSync('public/samples/person-sample.jpg'));
const index=readJson('server/data/cache/index.json',{}),manifest=readJson('public/demo/manifest.json',[]);
let count=0;
for(const [key,entry] of Object.entries(index)){
 if(entry.originalPersonHash!==sampleHash)continue;
 if(!entry.sample&&!entry.combo)continue;
 const source=path.join('server/data/cache',entry.file);if(!fs.existsSync(source))continue;
 const file=`${key}.jpg`;fs.copyFileSync(source,path.join('public/demo',file));
 const record={personHash:entry.originalPersonHash,garmentIdentity:entry.garmentIdentity,category:entry.category,combo:entry.combo||null,file,source:'Clothsy AI',clothsyId:entry.clothsyId};
 const existing=manifest.findIndex(e=>e.file===file);if(existing>=0)manifest[existing]=record;else manifest.push(record);count++;
}
writeJson('public/demo/manifest.json',manifest);
console.log(`Seeded ${count} saved sample-person Clothsy results. Only publish photos you have permission to share.`);
