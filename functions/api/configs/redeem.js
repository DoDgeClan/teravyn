const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
async function digest(value){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(n=>n.toString(16).padStart(2,'0')).join('')}
export async function onRequestPost({request,env}){
 if(!env.CONFIGS||!env.CODE_PEPPER)return json({error:'Service not configured'},503);
 if(Number(request.headers.get('Content-Length')||0)>1024)return json({error:'Invalid request'},413);
 let body;try{const reader=request.body?.getReader();if(!reader)throw Error();let size=0;const chunks=[];while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>1024){await reader.cancel();throw Error()}chunks.push(part.value)}const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}body=JSON.parse(new TextDecoder().decode(bytes))}catch{return json({error:'Invalid request'},400)}
 if(!body||typeof body!=='object'||! /^[0-9]{8}$/.test(body.code)||!/^[0-9a-f-]{36}$/.test(body.requestId))return json({error:'Invalid request'},400);
 const now=Math.floor(Date.now()/1000),minute=Math.floor(now/60),ipHash=await digest(env.CODE_PEPPER+':'+request.headers.get('CF-Connecting-IP'));
 const limit=await env.CONFIGS.prepare('INSERT INTO redeem_limits(ip_hash,minute,attempts) VALUES(?,?,1) ON CONFLICT(ip_hash,minute) DO UPDATE SET attempts=attempts+1 RETURNING attempts').bind(ipHash,minute).first();
 if(limit.attempts>5)return json({error:'Try again later'},429);
 const hash=await digest(env.CODE_PEPPER+':'+body.code);
 // Atomic claim; retries from the same private request ID are idempotent.
 const row=await env.CONFIGS.prepare('UPDATE config_codes SET used_by=?,used_at=COALESCE(used_at,?) WHERE code_hash=? AND expires_at>? AND (used_by IS NULL OR used_by=?) RETURNING config_json').bind(body.requestId,now,hash,now,body.requestId).first();
 if(!row)return json({error:'Code unavailable'},404);
 return new Response(row.config_json,{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
}

export async function onRequestGet({env}) {
 if(!env.CONFIGS||!env.CODE_PEPPER)return json({service:'teravyn-configs',ready:false,error:'Service not configured'},503);
 try{await env.CONFIGS.prepare('SELECT 1 FROM config_codes LIMIT 0').all();await env.CONFIGS.prepare('SELECT 1 FROM redeem_limits LIMIT 0').all();return json({service:'teravyn-configs',ready:true,version:1});}
 catch{return json({service:'teravyn-configs',ready:false,error:'Database not initialized'},503);}
}
