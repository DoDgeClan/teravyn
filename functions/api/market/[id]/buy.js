import {accountDb,sessionUser,sameOrigin,tcBalance,reply,rate,now} from '../../../../lib/account.js';

export async function onRequestPost({env,request,params}){
 if(!sameOrigin(request))return reply({error:'Недопустимый источник.'},403);
 try{
  const db=await accountDb(env),user=await sessionUser(request,env,db);
  if(!user)return reply({error:'Войди в аккаунт, чтобы купить конфиг.'},401);
  await rate(db,env,request,'buy-config',12,3600);
  const inserted=await db.prepare(`INSERT OR IGNORE INTO market_sales(buyer_id,seller_id,config_id,price,created_at)
   SELECT ?,c.seller_id,c.id,c.price,? FROM market_configs c
   WHERE c.id=? AND c.deleted_at IS NULL AND c.price BETWEEN 1 AND 1500
   AND c.seller_id IS NOT NULL AND c.seller_id<>?
   AND NOT EXISTS(SELECT 1 FROM market_sales s WHERE s.buyer_id=? AND s.config_id=c.id)
   AND COALESCE((SELECT SUM(points) FROM bonus_claims b WHERE b.user_id=?),0)
    +COALESCE((SELECT SUM(price) FROM market_sales s WHERE s.seller_id=?),0)
    -COALESCE((SELECT SUM(price) FROM market_sales s WHERE s.buyer_id=?),0)
    +COALESCE((SELECT SUM(tc) FROM pass_rewards r WHERE r.user_id=?),0)>=c.price
   RETURNING price`).bind(user.id,now(),params.id,user.id,user.id,user.id,user.id,user.id,user.id).first();
  if(inserted)return reply({purchased:true,price:inserted.price,tcBalance:await tcBalance(db,user.id)});
  const existing=await db.prepare('SELECT price FROM market_sales WHERE buyer_id=? AND config_id=?').bind(user.id,params.id).first();
  if(existing)return reply({purchased:true,alreadyOwned:true,price:existing.price,tcBalance:await tcBalance(db,user.id)});
  const item=await db.prepare('SELECT price,seller_id FROM market_configs WHERE id=? AND deleted_at IS NULL').bind(params.id).first();
  if(!item)return reply({error:'Конфиг не найден или больше не продаётся.'},404);
  if(item.seller_id===user.id)return reply({error:'Это твой конфиг.'},403);
  if(item.price===0)return reply({error:'Этот конфиг бесплатный. Получи его без покупки.'},409);
  return reply({error:`Недостаточно TC. На аккаунте ${await tcBalance(db,user.id)} TC.`},409);
 }catch(e){return reply({error:e.message?.startsWith('Лимит')?e.message:'Не удалось купить конфиг.'},e.message?.startsWith('Лимит')?429:503)}
}

