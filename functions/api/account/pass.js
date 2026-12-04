import {accountDb,sessionUser,sameOrigin,reply,now,readBody,tcBalance} from '../../../lib/account.js';
import {periods,passState} from '../../../lib/pass.js';
export async function onRequestGet({env,request}){try{const db=await accountDb(env),u=await sessionUser(request,env,db);if(!u)return reply({error:'Войди в аккаунт.'},401);return reply(await passState(db,u.id));}catch{return reply({error:'Пропуск временно недоступен.'},503)}}
export async function onRequestPost({env,request}){
 if(!sameOrigin(request))return reply({error:'Недопустимый источник.'},403);
 try{const db=await accountDb(env),u=await sessionUser(request,env,db);if(!u)return reply({error:'Войди в аккаунт.'},401);const body=await readBody(request,2048),t=now(),p=periods(t);
 if(body.action==='heartbeat'){
  // One row per user/day: parallel tabs share the same timestamp and cannot multiply credit.
  await db.prepare(`INSERT INTO pass_activity(user_id,day,seconds,last_tick) VALUES(?,?,0,?) ON CONFLICT(user_id,day) DO UPDATE SET seconds=seconds+CASE WHEN ?-last_tick BETWEEN 15 AND 45 THEN MIN(25,?-last_tick) ELSE 0 END,last_tick=? WHERE ?>=last_tick+15`).bind(u.id,p.day,t,t,t,t,t).run();
 }else if(body.action==='task'){
  const state=await passState(db,u.id,t),task=state.tasks.find(x=>x.id===body.task);
  if(!task||task.progress<task.goal)return reply({error:'Сначала выполни задание.'},409);
  await db.prepare('INSERT OR IGNORE INTO pass_task_claims(user_id,task_id,period,season,xp,created_at) VALUES(?,?,?,?,?,?)').bind(u.id,task.id,task.period,p.season,task.xp,t).run();
 }else if(body.action==='reward'){
  const level=Number(body.level);if(!Number.isInteger(level)||level<1||level>20)return reply({error:'Неверный уровень.'},400);
  const row=await db.prepare(`INSERT OR IGNORE INTO pass_rewards(user_id,season,level,tc,created_at) SELECT ?,?,?,?,? WHERE (SELECT COALESCE(SUM(xp),0) FROM pass_task_claims WHERE user_id=? AND season=?)>=? RETURNING tc`).bind(u.id,p.season,level,25+level*5,t,u.id,p.season,level*100).first();
  if(!row)return reply({error:'Награда уже получена или уровень ещё не открыт.'},409);
 }else return reply({error:'Неизвестное действие.'},400);
 return reply({...await passState(db,u.id,t),tcBalance:await tcBalance(db,u.id)});
 }catch{return reply({error:'Не удалось обновить пропуск.'},503)}
}
