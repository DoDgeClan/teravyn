import {accountDb,sessionUser,sameOrigin} from '../../../lib/account.js';
import {reply,readBody,cleanConfig,cleanWebpData,rate,digest} from '../../../lib/market.js';

export async function onRequestGet({env}){
 try{
  const db=await accountDb(env);
  const {results}=await db.prepare(`SELECT c.id,c.name,c.description,c.color,c.price,c.created_at,c.revision,c.updated_at,
   CASE WHEN c.artwork_data IS NULL THEN 0 ELSE 1 END AS has_artwork,
   CASE WHEN c.icon_data IS NULL THEN 0 ELSE 1 END AS has_icon,
   a.username AS seller,(SELECT COUNT(*) FROM market_reviews r WHERE r.config_id=c.id) AS review_count,
   (SELECT AVG(stars) FROM market_reviews r WHERE r.config_id=c.id) AS rating
   FROM market_configs c LEFT JOIN accounts a ON c.seller_id=a.id
   WHERE c.deleted_at IS NULL ORDER BY c.created_at DESC,c.id DESC LIMIT 100`).all();
  return reply({configs:results,currency:'TC',paidEnabled:true});
 }catch{return reply({error:'Не удалось загрузить каталог. Попробуй позже.'},503)}
}

export async function onRequestPost({env,request}){
 if(!sameOrigin(request))return reply({error:'Недопустимый источник.'},403);
 try{
  const db=await accountDb(env),user=await sessionUser(request,env,db);
  if(!user)return reply({error:'Войди в аккаунт, чтобы опубликовать конфиг.'},401);
  await rate(db,env,request,'publish',3,86400);
  let body;try{body=await readBody(request,360000)}catch(e){return reply({error:e.message},400)}
  const {name,description='',color='#72df9d',price=0}=body;
  let artwork,icon;
  try{artwork=cleanWebpData(body.artworkData);icon=cleanWebpData(body.iconData)}catch(e){return reply({error:e.message},400)}
  if(!artwork||!icon)return reply({error:'Добавь отдельный thumbnail и иконку для карточки.'},400);
  if(typeof name!=='string'||!name.trim()||name.trim().length>48||typeof description!=='string'||description.length>400||!/^#[0-9a-fA-F]{6}$/.test(color))return reply({error:'Проверь название и описание.'},400);
  if(!Number.isInteger(price)||price<0||price>1500)return reply({error:'Цена должна быть от 0 до 1500 TC.'},400);
  let config;try{config=cleanConfig(body.config,name.trim())}catch(e){return reply({error:e.message},400)}
  const count=await db.prepare('SELECT COUNT(*) AS n FROM market_configs WHERE deleted_at IS NULL').first();
  if(count.n>=1000)return reply({error:'Каталог временно заполнен.'},503);
  const id=crypto.randomUUID(),created=Math.floor(Date.now()/1000),token=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join(''),hash=await digest(env.CODE_PEPPER+':owner:'+token);
  await db.prepare('INSERT INTO market_configs(id,name,description,color,config_json,owner_hash,price,created_at,seller_id,artwork_data,icon_data) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(id,name.trim(),description.trim(),color,config,hash,price,created,user.id,artwork,icon).run();
  return reply({id,name:name.trim(),price,created_at:created},201);
 }catch(e){return reply({error:e.message?.startsWith('Лимит')?e.message:'Не удалось опубликовать конфиг.'},e.message?.startsWith('Лимит')?429:503)}
}

