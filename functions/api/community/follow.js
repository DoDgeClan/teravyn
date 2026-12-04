import {accountDb,sessionUser,sameOrigin,reply,readBody,rate,now} from '../../../lib/account.js';
export async function onRequestPost({env,request}){
 if(!sameOrigin(request))return reply({error:'Недопустимый источник.'},403);
 try{const db=await accountDb(env),u=await sessionUser(request,env,db);if(!u)return reply({error:'Войди в аккаунт.'},401);await rate(db,env,request,'follow',60,60);const b=await readBody(request,2048);
 if(typeof b.userId!=='string'||b.userId===u.id||typeof b.follow!=='boolean')return reply({error:'Неверная подписка.'},400);
 const target=await db.prepare('SELECT id FROM accounts WHERE id=? AND public_profile=1').bind(b.userId).first();if(!target)return reply({error:'Открытый профиль не найден.'},404);
 if(b.follow)await db.prepare('INSERT OR IGNORE INTO account_follows(follower_id,following_id,created_at) VALUES(?,?,?)').bind(u.id,b.userId,now()).run();
 else await db.prepare('DELETE FROM account_follows WHERE follower_id=? AND following_id=?').bind(u.id,b.userId).run();
 const c=await db.prepare('SELECT COUNT(*) AS n FROM account_follows WHERE following_id=?').bind(b.userId).first();return reply({following:b.follow,followers:c.n});
 }catch(e){return reply({error:e.message?.startsWith('Лимит')?e.message:'Не удалось обновить подписку.'},e.message?.startsWith('Лимит')?429:503)}
}
