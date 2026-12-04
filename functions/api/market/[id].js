import {accountDb,sessionUser,sameOrigin,reply} from '../../../lib/account.js';
import {readBody,cleanConfig,cleanWebpData,rate} from '../../../lib/market.js';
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


export async function onRequestGet({env,request,params}){
 try{const db=await accountDb(env),user=await sessionUser(request,env,db);if(!user)return reply({error:'Войди в аккаунт.'},401);
 const item=await db.prepare('SELECT id,name,description,color,price,config_json,artwork_data,icon_data,revision,updated_at FROM market_configs WHERE id=? AND seller_id=? AND deleted_at IS NULL').bind(params.id,user.id).first();
 if(!item)return reply({error:'Редактировать можно только свой опубликованный конфиг.'},403);
 return reply({item:{id:item.id,name:item.name,description:item.description,color:item.color,price:item.price,config:JSON.parse(item.config_json),artworkData:item.artwork_data,iconData:item.icon_data,revision:item.revision,updatedAt:item.updated_at}});
 }catch{return reply({error:'Не удалось загрузить конфиг.'},503)}
}
export async function onRequestPatch({env,request,params}){
 if(!sameOrigin(request))return reply({error:'Недопустимый источник.'},403);
 try{const db=await accountDb(env),user=await sessionUser(request,env,db);if(!user)return reply({error:'Войди в аккаунт.'},401);
 const item=await db.prepare('SELECT * FROM market_configs WHERE id=? AND seller_id=? AND deleted_at IS NULL').bind(params.id,user.id).first();if(!item)return reply({error:'Редактировать можно только свой опубликованный конфиг.'},403);
 await rate(db,env,request,'edit-config',30,3600);
 let b;try{b=await readBody(request,360000)}catch(e){return reply({error:e.message},400)}
 if(!Number.isInteger(b.revision)||b.revision!==item.revision)return reply({error:'Конфиг уже изменён. Открой редактор заново.'},409);
 const name=b.name??item.name,description=b.description??item.description,color=b.color??item.color,price=b.price??item.price;
 if(typeof name!=='string'||!name.trim()||name.trim().length>48||typeof description!=='string'||description.length>400||typeof color!=='string'||!/^#[0-9a-fA-F]{6}$/.test(color))return reply({error:'Проверь название, описание и цвет.'},400);
 if(!Number.isInteger(price)||price<0||price>1500)return reply({error:'Цена должна быть от 0 до 1500 TC.'},400);
 let config,artwork,icon;try{config=cleanConfig(b.config??JSON.parse(item.config_json),name.trim());artwork=Object.hasOwn(b,'artworkData')?cleanWebpData(b.artworkData):item.artwork_data;icon=Object.hasOwn(b,'iconData')?cleanWebpData(b.iconData):item.icon_data;}catch(e){return reply({error:e.message},400)}
 if(!artwork||!icon)return reply({error:'Добавь thumbnail и иконку.'},400);
 const result=await db.prepare('UPDATE market_configs SET name=?,description=?,color=?,price=?,config_json=?,artwork_data=?,icon_data=?,revision=revision+1,updated_at=? WHERE id=? AND seller_id=? AND deleted_at IS NULL AND revision=? RETURNING id,revision').bind(name.trim(),description.trim(),color,price,config,artwork,icon,Math.floor(Date.now()/1000),params.id,user.id,b.revision).first();
 if(!result)return reply({error:'Конфиг уже изменён. Открой редактор заново.'},409);
 return reply({updated:true,id:result.id,revision:result.revision});
 }catch(e){return reply({error:e.message?.startsWith('Лимит')?e.message:'Не удалось обновить конфиг.'},e.message?.startsWith('Лимит')?429:503)}
}
