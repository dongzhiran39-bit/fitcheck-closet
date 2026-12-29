import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Clothsy,AppError,imageType,validateUrl} from './clothsy.js';
import {Cache,hash} from './cache.js';
import {Budget} from './credits.js';
import {Demo} from './demo.js';
import {Engine} from './engine.js';
import {samples} from './catalog.js';
import {remoteImage} from './remote-image.js';
const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const app=express(),cache=new Cache(),budget=new Budget(),engine=new Engine({clothsy:new Clothsy(),cache,budget,demo:new Demo()});
app.disable('x-powered-by');
app.use('/api',(req,res,next)=>{res.set('Cache-Control','no-store');const origin=req.get('origin');if(origin&&origin!==`${req.protocol}://${req.get('host')}`&&!['http://localhost:5173','http://127.0.0.1:5173'].includes(origin))return res.status(403).json({message:'Please open FitCheck directly to use this endpoint.'});next();});
app.use(express.json({limit:'20kb'}));
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:4*1024*1024,files:7,fields:15,fieldSize:20000}}).any();
async function parse(req){
 if(req.body.consent!=='true')throw new AppError('CONSENT_REQUIRED',403);
 if(!/^[A-Za-z0-9_-]{8,80}$/.test(req.body.requestId||''))throw new AppError('INVALID_REQUEST',400,'Please refresh and start a new request.');
 let list;try{list=JSON.parse(req.body.garments);}catch{throw new AppError('INVALID_REQUEST',400,'Choose your garments again.');}
 if(!Array.isArray(list)||!list.length||list.length>6)throw new AppError('INVALID_REQUEST',400,'Choose between 1 and 6 garments.');
 const person=req.body.samplePerson==='true'?fs.readFileSync('public/samples/person-sample.jpg'):req.files.find(f=>f.fieldname==='person')?.buffer;
 if(!person)throw new AppError('INVALID_REQUEST',400,'Choose a full-body photo first.');imageType(person);
 const garments=list.map((g,i)=>{
  if(g.sample){const sample=samples.find(s=>s.id===g.sample);if(!sample)throw new AppError('INVALID_REQUEST');const bytes=fs.readFileSync('public'+sample.image);return {...sample,bytes,identity:hash(bytes)};}
  if(!['top','bottom','dress'].includes(g.category)||typeof g.title!=='string'||!g.title.trim()||g.title.length>120)throw new AppError('INVALID_REQUEST',400,'Each garment needs a title and category.');
  const bytes=req.files.find(f=>f.fieldname===`garment-${i}`)?.buffer;
  if(bytes)imageType(bytes);
  const url=bytes?null:validateUrl(g.url);
  return {id:`custom-${i}`,title:g.title.trim(),category:g.category,bytes,url,identity:bytes?hash(bytes):hash(url),image:bytes?null:url};
 });
 if(new Set(garments.map(g=>g.identity)).size!==garments.length)throw new AppError('INVALID_REQUEST',400,'Please select each garment only once.');
 return {person,garments,requestId:req.body.requestId,outfits:req.body.outfits==='true',mode:process.env.TRYON_MODE==='demo'||req.body.mode==='demo'?'demo':'live'};
}
app.get('/api/thumbnails/:key',async(req,res,next)=>{try{const url=engine.thumbnails.get(req.params.key);if(!url)return res.sendStatus(404);const file=path.resolve(cache.dir,req.params.key+'.jpg');if(!fs.existsSync(file)){const bytes=await remoteImage(url);fs.mkdirSync(cache.dir,{recursive:true});fs.writeFileSync(file,bytes);}res.type(imageType(fs.readFileSync(file)));res.sendFile(file);}catch(e){next(e);}});
app.get('/api/config',(req,res)=>res.json({forcedDemo:process.env.TRYON_MODE==='demo',samples,budget:{max:budget.max,used:budget.used},demoSeeded:fs.readFileSync('public/demo/manifest.json','utf8').trim()!=='[]'}));
app.get('/api/credits',async(req,res,next)=>{try{if(process.env.TRYON_MODE==='demo'||req.query.mode==='demo')return res.json({credits:null,mode:'demo'});res.json({credits:await engine.credits(),mode:'live',budgetRemaining:Math.max(0,budget.max-budget.used)});}catch(e){next(e);}});
app.post('/api/quote',upload,async(req,res,next)=>{try{res.json(engine.quote(await parse(req)));}catch(e){next(e);}});
// Serial admission avoids races between simultaneous duplicate requests and budget reservations.
let admission=Promise.resolve();
app.post('/api/runs',upload,(req,res,next)=>{admission=admission.then(async()=>{res.status(202).json(await engine.start(await parse(req)));}).catch(next);});
app.get('/api/runs/:id',(req,res)=>{const run=engine.runs.get(req.params.id);if(!run)return res.status(404).json({message:'This run is unavailable after a server restart. Start again with the same request ID to recover saved progress.'});res.json(engine.view(run));});
app.post('/api/runs/:id/resume',(req,res,next)=>{try{res.json(engine.resume(req.params.id));}catch(e){next(e);}});
app.get('/results/:file',(req,res)=>{if(!/^[a-f0-9]{64}\.jpg$/.test(req.params.file))return res.sendStatus(404);res.set('X-Content-Type-Options','nosniff');const file=path.resolve(cache.dir,req.params.file);if(!fs.existsSync(file))return res.sendStatus(404);res.type(imageType(fs.readFileSync(file)));res.sendFile(file);});
app.use(express.static('public'));
app.use(express.static('dist'));
app.get(['/', '/demo-store'],(req,res)=>{if(!fs.existsSync('dist/index.html'))return res.status(503).send('Run npm run dev for development, or npm run build before npm start.');res.sendFile(path.resolve('dist/index.html'));});
app.use('/api',(req,res)=>res.status(404).json({message:'Endpoint not found.'}));
app.use((error,req,res,next)=>{if(res.headersSent)return next(error);const large=error.code==='LIMIT_FILE_SIZE';res.status(large?413:error.status||400).json({message:large?'Please use JPEG or PNG files under 4 MB.':error instanceof AppError?error.message:'The request could not be processed. Please check your images and try again.',code:large?'IMAGE_TOO_LARGE':error instanceof AppError?error.code:'INVALID_REQUEST'});});
app.listen(Number(process.env.PORT||8787),'0.0.0.0',()=>console.log(`FitCheck server ready on port ${process.env.PORT||8787}`));
