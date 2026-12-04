import {accountDb,readBody,rate,reply,sameOrigin,passwordHash,safeEqual,sessionCookie,withCookie,viewUser,now,hex,sessionUser} from '../../../lib/account.js';
import {verifyGoogleCredential} from '../../../lib/google.js';
import {googleChallenge} from '../../../lib/google-challenge.js';
const validPassword=p=>typeof p==='string'&&p.length>=12&&p.length<=128;
export async function onRequestPost({request,env}){
 if(!sameOrigin(request))return reply({error:'Недопустимый источник запроса.'},403);
 try{
  const db=await accountDb(env);await rate(db,env,request,'auth',12,60);let body;
  try{body=await readBody(request,18000)}catch{return reply({error:'Неверный запрос.'},400)}
  const {action,password}=body,username=typeof body.username==='string'?body.username.normalize('NFKC').trim():'';let user;
  if(['google','google-link','google-reset'].includes(action)){
   if(!env.GOOGLE_CLIENT_ID)return reply({error:'Google-вход пока не настроен на сайте.'},503);
   if(action==='google-reset'&&!validPassword(body.newPassword))return reply({error:'Новый пароль: 12–128 символов.'},400);
   let claims;try{await googleChallenge(db,request,env,body.nonce);claims=await verifyGoogleCredential(body.credential,env.GOOGLE_CLIENT_ID,body.nonce);await googleChallenge(db,request,env,body.nonce,true)}catch(e){return reply({error:e.message||'Не удалось проверить Google-аккаунт.'},401)}
   const linked=await db.prepare('SELECT * FROM accounts WHERE google_sub=?').bind(claims.sub).first();
   if(action==='google-link'){
    user=await sessionUser(request,env,db);if(!user)return reply({error:'Для привязки сначала войди в существующий аккаунт Teravyn.'},401);
    if(linked&&linked.id!==user.id)return reply({error:'Этот Google-аккаунт уже привязан к другому профилю.'},409);
    if(user.google_sub&&user.google_sub!==claims.sub)return reply({error:'К профилю уже привязан другой Google-аккаунт.'},409);
    await db.prepare('UPDATE accounts SET google_sub=? WHERE id=? AND (google_sub IS NULL OR google_sub=?)').bind(claims.sub,user.id,claims.sub).run();user=await db.prepare('SELECT * FROM accounts WHERE id=?').bind(user.id).first();
   }else if(action==='google-reset'){
    if(!linked)return reply({error:'Этот Google-аккаунт не привязан к профилю Teravyn. Восстановление чужого профиля по нику недоступно.'},409);
    const salt=hex(crypto.getRandomValues(new Uint8Array(16))),hash=await passwordHash(body.newPassword,salt);
    await db.batch([db.prepare('UPDATE accounts SET password_hash=?,salt=? WHERE id=?').bind(hash,salt,linked.id),db.prepare('DELETE FROM account_sessions WHERE user_id=?').bind(linked.id)]);user=await db.prepare('SELECT * FROM accounts WHERE id=?').bind(linked.id).first();
   }else{
    user=linked;
    if(!user){
     await rate(db,env,request,'register',3,86400);
     const raw=(claims.givenName||claims.name||'').normalize('NFKD').replace(/[^A-Za-z0-9_]/g,'').slice(0,15),base=raw.length>=3?raw:'Player';
     const candidate=base+'_'+hex(crypto.getRandomValues(new Uint8Array(4))),salt=hex(crypto.getRandomValues(new Uint8Array(16))),hash=await passwordHash(hex(crypto.getRandomValues(new Uint8Array(32))),salt),id=crypto.randomUUID(),time=now();
     try{await db.prepare('INSERT INTO accounts(id,username,username_key,password_hash,salt,google_sub,public_profile,created_at,last_seen) VALUES(?,?,?,?,?,?,1,?,?)').bind(id,candidate,candidate.toLowerCase(),hash,salt,claims.sub,time,time).run()}catch(e){if(!String(e).includes('UNIQUE'))throw e}
     user=await db.prepare('SELECT * FROM accounts WHERE google_sub=?').bind(claims.sub).first();if(!user)return reply({error:'Не удалось создать Google-профиль. Повтори вход.'},409);
    }
   }
   await db.prepare('UPDATE accounts SET last_seen=? WHERE id=?').bind(now(),user.id).run();return withCookie({user:await viewUser(db,user),googleLinked:true,passwordReset:action==='google-reset'},await sessionCookie(env,db,user.id));
  }
  if(!['login','register'].includes(action))return reply({error:'Неверное действие.'},400);
  if(!/^[A-Za-z0-9_]{3,24}$/.test(username)||typeof password!=='string'||password.length<1||password.length>128||action==='register'&&!validPassword(password))return reply({error:action==='register'?'Ник: 3–24 латинских символа. Новый пароль: 12–128 символов.':'Введи ник и пароль.'},400);
  const key=username.toLowerCase();
  if(action==='register'){
   await rate(db,env,request,'register',3,86400);const salt=hex(crypto.getRandomValues(new Uint8Array(16))),hash=await passwordHash(password,salt),id=crypto.randomUUID(),time=now();
   try{await db.prepare('INSERT INTO accounts(id,username,username_key,password_hash,salt,public_profile,created_at,last_seen) VALUES(?,?,?,?,?,?,?,?)').bind(id,username,key,hash,salt,body.publicProfile===false?0:1,time,time).run()}catch(e){if(String(e).includes('UNIQUE'))return reply({error:'Этот ник уже занят.'},409);throw e}user=await db.prepare('SELECT * FROM accounts WHERE id=?').bind(id).first();
  }else{
   user=await db.prepare('SELECT * FROM accounts WHERE username_key=?').bind(key).first();const hash=await passwordHash(password,user?.salt||'00000000000000000000000000000000');
   if(!user||!safeEqual(user.password_hash,hash))return reply({error:'Неверный ник или пароль. Если Google был привязан, используй вход или восстановление через Google.'},401);await db.prepare('UPDATE accounts SET last_seen=? WHERE id=?').bind(now(),user.id).run();
  }
  return withCookie({user:await viewUser(db,user)},await sessionCookie(env,db,user.id),action==='register'?201:200);
 }catch(e){console.error('Account auth failed:',e.message);return reply({error:String(e).includes('Лимит')?'Слишком много попыток. Попробуй позже.':'Вход временно недоступен. Попробуй снова.'},String(e).includes('Лимит')?429:503)}
}
