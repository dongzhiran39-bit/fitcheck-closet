import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
export const hash = value=>createHash('sha256').update(value).digest('hex');
export function readJson(file,fallback) { try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch(e){if(e.code==='ENOENT')return fallback;throw e;} }
export function writeJson(file,data) { fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file+'.tmp',JSON.stringify(data,null,2));fs.renameSync(file+'.tmp',file); }
export class Cache {
 constructor(dir='server/data/cache') {this.dir=dir;this.index=readJson(path.join(dir,'index.json'),{});}
 key(person,garment) {return hash(`${hash(person)}:${garment.identity}`);}
 get(key) {const entry=this.index[key];return entry&&fs.existsSync(path.join(this.dir,entry.file))?{...entry,resultUrl:`/results/${entry.file}`,bytes:fs.readFileSync(path.join(this.dir,entry.file))}:null;}
 put(key,bytes,metadata) {const file=key+'.jpg';fs.mkdirSync(this.dir,{recursive:true});fs.writeFileSync(path.join(this.dir,file),bytes);this.index[key]={...metadata,file,createdAt:new Date().toISOString()};writeJson(path.join(this.dir,'index.json'),this.index);return this.get(key);}
}
