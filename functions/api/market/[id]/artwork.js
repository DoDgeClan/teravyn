import {accountDb} from '../../../../lib/account.js';
export async function onRequestGet({env,params,request}){
 try{
  const db=await accountDb(env),type=new URL(request.url).searchParams.get('type'),column=type==='icon'?'icon_data':'artwork_data';
  const row=await db.prepare(`SELECT ${column} AS image_data FROM market_configs WHERE id=? AND deleted_at IS NULL`).bind(params.id).first();
  if(!row?.image_data)return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
  const m=row.image_data.match(/^data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})$/);if(!m)return new Response('Not found',{status:404});
  const bytes=Uint8Array.from(atob(m[1]),c=>c.charCodeAt(0));return new Response(bytes,{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
 }catch{return new Response('Unavailable',{status:503})}
}
