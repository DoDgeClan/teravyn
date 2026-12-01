import {accountDb,sessionUser,sameOrigin,reply} from '../../../lib/account.js';
export async function onRequestDelete({env,request,params}){
 if(!sameOrigin(request))return reply({error:'Недопустимый источник.'},403);
 try{
  const db=await accountDb(env),user=await sessionUser(request,env,db);
  if(!user)return reply({error:'Войди в аккаунт, чтобы удалить свой конфиг.'},401);
  const result=await db.prepare('UPDATE market_configs SET deleted_at=? WHERE id=? AND seller_id=? AND deleted_at IS NULL RETURNING id').bind(Math.floor(Date.now()/1000),params.id,user.id).first();
  if(!result)return reply({error:'Можно удалить только свой активный конфиг.'},403);
  return reply({deleted:true});
 }catch{return reply({error:'Не удалось удалить конфиг.'},503)}
}
