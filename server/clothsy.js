export class AppError extends Error { constructor(code,status=400,message) { super(message||friendlyMessage(code)); this.code=code; this.status=status; } }
export function friendlyMessage(code) {
 return ({INSUFFICIENT_CREDITS:'There are not enough credits for this run. Choose fewer pieces or use demo mode.',BUDGET_EXCEEDED:'This installation has reached its live try-on budget. Switch to demo mode.',PERSON_PHOTO_REJECTED:'Use a clear, full-length photo of just one adult, facing the camera.',IMAGE_REJECTED:'This photo could not be used. Please choose another image.',GARMENT_REJECTED:'This garment is not supported. Try a different product photo.',IMAGE_TOO_LARGE:'Please use a JPEG or PNG under 4 MB.',UNSUPPORTED_IMAGE:'Please choose a JPEG or PNG image.',INVALID_IMAGE_URL:'Use a direct public HTTPS image URL on the default port.',IMAGE_DOWNLOAD_FAILED:'The product image could not be loaded. Check its direct image URL.',INVALID_IMAGE_ID:'The uploaded image expired. Please upload it again.',RATE_LIMITED:'The service is busy. Wait a minute, then keep checking.',CONSENT_REQUIRED:'Please confirm your age, photo ownership and processing consent first.',INVALID_API_KEY:'Live mode is not configured. Check the server API key or use demo mode.',NETWORK_ERROR:'The try-on service could not be reached. Please retry with the same request.',START_FAILED:'Clothsy could not start this try-on right now (START_FAILED). No credit was used. Please try again in a few minutes.',UNAVAILABLE:'Clothsy try-on is temporarily unavailable. Please try again shortly.',TIMEOUT:'This is taking longer than expected. Keep checking without starting another try-on.'})[code] || 'The try-on could not finish. Please try again later.';
}
export class Clothsy {
 constructor({apiKey=process.env.CLOTHSY_API_KEY,fetchImpl=globalThis.fetch}={}) { this.key=apiKey; this.fetch=fetchImpl; }
 async request(path,options={}) {
  if(!this.key) throw new AppError('INVALID_API_KEY',503);
  let res;
  try { res=await this.fetch(`https://api.clothsyai.fabricvton.com/api/v1${path}`,{...options,headers:{Authorization:`Bearer ${this.key}`,...options.headers},signal:AbortSignal.timeout(60000)}); } catch { throw new AppError('NETWORK_ERROR',502); }
  const body=await res.json().catch(()=>({}));
  if(!res.ok){const e=new AppError(body.code,res.status);const ra=Number(res.headers.get('retry-after'));if(ra>0)e.retryAfter=ra;throw e;}
  return body;
 }
 upload(bytes,type='image/jpeg') { const body=new FormData(); body.append('file',new Blob([bytes],{type}),'image.'+(type==='image/png'?'png':'jpg')); return this.request('/images',{method:'POST',body}); }
 create(payload,key) { return this.request('/tryons',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({...payload,consent:true})}); }
 retrieve(id) { return this.request(`/tryons/${encodeURIComponent(id)}`); }
 account() { return this.request('/account'); }
}
export function imageType(bytes) {
 if(bytes.length>4*1024*1024) throw new AppError('IMAGE_TOO_LARGE',413);
 if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255) return 'image/jpeg';
 if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'image/png';
 throw new AppError('UNSUPPORTED_IMAGE');
}
export function validateUrl(value) { let u; try {u=new URL(value);}catch {throw new AppError('INVALID_IMAGE_URL');} if(u.protocol!=='https:'||u.port||u.username||u.password||u.hostname==='localhost'||/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[|0\.)/.test(u.hostname)) throw new AppError('INVALID_IMAGE_URL'); return u.href; }
