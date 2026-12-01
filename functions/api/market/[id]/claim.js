import {accountDb,sessionUser,sameOrigin} from '../../../../lib/account.js';
import {reply,rate,digest} from '../../../../lib/market.js';
export async function onRequestPost({env,request,params}){
 if(!sameOrigin(request))return reply({error:'Недопустимый источник.'},403);
 try{
  const db=await accountDb(env),user=await sessionUser(request,env,db);
  if(!user)return reply({error:'Войди в аккаунт, чтобы получить код.'},401);
  await rate(db,env,request,'claim',10,60);await rate(db,env,request,'claim-day',30,86400);
  const row=await db.prepare('SELECT name,config_json,price,deleted_at,seller_id FROM market_configs WHERE id=?').bind(params.id).first();
  if(!row)return reply({error:'Конфиг не найден.'},404);
  let paid=false;
  if(row.price>0){const sale=await db.prepare('SELECT 1 FROM market_sales WHERE buyer_id=? AND config_id=?').bind(user.id,params.id).first();if(!sale)return reply({error:'Сначала купи конфиг за TC.'},403);paid=true;}
  else if(row.deleted_at)return reply({error:'Конфиг больше недоступен.'},404);
  const now=Math.floor(Date.now()/1000),count=await db.prepare('SELECT COUNT(*) AS n FROM config_codes WHERE expires_at>?').bind(now).first();
  if(count.n>=1000)return reply({error:'Выдача кодов временно занята. Скачай конфиг файлом.'},503);
  for(let i=0;i<8;i++){
   let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0]}while(n>=4200000000);
   const code=String(n%100000000).padStart(8,'0'),hash=await digest(env.CODE_PEPPER+':'+code);
   const result=await db.prepare('INSERT OR IGNORE INTO config_codes(code_hash,config_json,expires_at) VALUES(?,?,?)').bind(hash,row.config_json,now+86400).run();
   if(result.meta.changes===1){if(!paid)await db.prepare('INSERT OR IGNORE INTO market_acquisitions(user_id,config_id,created_at) VALUES(?,?,?)').bind(user.id,params.id,now).run();return reply({code,expiresAt:now+86400,name:row.name});}
  }
  return reply({error:'Не удалось создать код. Попробуй ещё раз.'},503);
 }catch(e){return reply({error:e.message?.startsWith('Лимит')?e.message:'Не удалось получить код.'},e.message?.startsWith('Лимит')?429:503)}
}
