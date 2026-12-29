import https from 'node:https';
import dns from 'node:dns/promises';
import net from 'node:net';
import {validateUrl,AppError,imageType} from './clothsy.js';
const blocked=new net.BlockList();
for(const [ip,bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.168.0.0',16],['198.18.0.0',15],['224.0.0.0',4],['240.0.0.0',4]])blocked.addSubnet(ip,bits,'ipv4');
// Product thumbnails use public IPv4 only; pin DNS to prevent rebinding and never follow redirects.
export async function remoteImage(url){
 validateUrl(url);const u=new URL(url);let addresses;try{addresses=await dns.lookup(u.hostname,{all:true,family:4});}catch{throw new AppError('IMAGE_DOWNLOAD_FAILED',400);}
 if(!addresses.length||addresses.some(a=>blocked.check(a.address,'ipv4')))throw new AppError('INVALID_IMAGE_URL');
 return new Promise((resolve,reject)=>{const req=https.get(u,{lookup:(hostname,opts,cb)=>opts.all?cb(null,[addresses[0]]):cb(null,addresses[0].address,4),timeout:12000},res=>{if(res.statusCode!==200){res.resume();return reject(new AppError('IMAGE_DOWNLOAD_FAILED'));}let size=0;const chunks=[];res.on('data',chunk=>{size+=chunk.length;if(size>4*1024*1024){req.destroy();reject(new AppError('IMAGE_TOO_LARGE',413));}else chunks.push(chunk);});res.on('end',()=>{try{const bytes=Buffer.concat(chunks);imageType(bytes);resolve(bytes);}catch(e){reject(e);}});res.on('error',()=>reject(new AppError('IMAGE_DOWNLOAD_FAILED')));});req.on('timeout',()=>req.destroy());req.on('error',()=>reject(new AppError('IMAGE_DOWNLOAD_FAILED')));});
}
