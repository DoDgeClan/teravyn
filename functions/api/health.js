import {accountDb,tcBalance,reply} from '../../lib/account.js';
export async function onRequestGet({env}){try{const db=await accountDb(env);await tcBalance(db,'__readiness__');return reply({ok:true,stage:'ready'})}catch{return reply({ok:false,stage:'unavailable'},503)}}
