import {reply,readBody,cleanConfig,database,rate,digest,metadata} from '../../../lib/market.js';
export async function onRequestGet({env}){try{const db=await database(env);const {results}=await db.prepare(`SELECT ${metadata} FROM market_configs WHERE deleted_at IS NULL ORDER BY created_at DESC,id DESC LIMIT 100`).all();return reply({configs:results,currency:'KZT',paidEnabled:false});}catch{return reply({error:'Не удалось загрузить каталог. Попробуй позже.'},503)}}
export async function onRequestPost({env,request}){try{const db=await database(env);await rate(db,env,request,'publish',3,86400);let body;try{body=await readBody(request)}catch(e){return reply({error:e.message},400)}
 const {name,description='',color='#72df9d',ownerToken,price=0}=body;
 if(typeof name!=='string'||!name.trim()||name.trim().length>48||typeof description!=='string'||description.length>400||!/^#[0-9a-fA-F]{6}$/.test(color)||! /^[0-9a-f]{64}$/.test(ownerToken||''))return reply({error:'Проверь название и описание.'},400);
 if(price!==0)return reply({error:'Сейчас можно публиковать только бесплатно.'},400);
 let config;try{config=cleanConfig(body.config,name.trim())}catch(e){return reply({error:e.message},400)}
 const count=await db.prepare('SELECT COUNT(*) AS n FROM market_configs WHERE deleted_at IS NULL').first();if(count.n>=1000)return reply({error:'Каталог временно заполнен.'},503);
 const id=crypto.randomUUID(),created=Math.floor(Date.now()/1000),hash=await digest(env.CODE_PEPPER+':owner:'+ownerToken);
 await db.prepare('INSERT INTO market_configs(id,name,description,color,config_json,owner_hash,price,created_at) VALUES(?,?,?,?,?,?,0,?)').bind(id,name.trim(),description.trim(),color,config,hash,created).run();return reply({id,name:name.trim(),created_at:created},201);
 }catch(e){return reply({error:e.message?.startsWith('Лимит')?e.message:'Не удалось опубликовать конфиг.'},e.message?.startsWith('Лимит')?429:503)}}
