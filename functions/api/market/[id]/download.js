import {accountDb,sessionUser,reply} from '../../../../lib/account.js';
export async function onRequestGet({env,request,params}){
 try{
  const db=await accountDb(env),row=await db.prepare('SELECT config_json,price,deleted_at FROM market_configs WHERE id=?').bind(params.id).first();
  if(!row)return reply({error:'Конфиг не найден.'},404);
  if(row.price>0){const user=await sessionUser(request,env,db);if(!user)return reply({error:'Войди в аккаунт, чтобы скачать купленный конфиг.'},401);const sale=await db.prepare('SELECT 1 FROM market_sales WHERE buyer_id=? AND config_id=?').bind(user.id,params.id).first();if(!sale)return reply({error:'Этот конфиг можно скачать после покупки за TC.'},403);}
  else if(row.deleted_at)return reply({error:'Конфиг не найден.'},404);
  return new Response(row.config_json,{headers:{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="teravyn-${params.id}.teravyn.json"`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'} });
 }catch{return reply({error:'Загрузка временно недоступна.'},503)}
}
