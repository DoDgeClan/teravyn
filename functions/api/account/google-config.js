import {reply,accountDb,rate} from '../../../lib/account.js';
import {issueChallenge} from '../../../lib/google-challenge.js';
export async function onRequestGet({env,request}){const clientId=typeof env.GOOGLE_CLIENT_ID==='string'?env.GOOGLE_CLIENT_ID:null;if(!clientId)return reply({clientId:null});try{const db=await accountDb(env);await rate(db,env,request,'google-challenge',30,60);const c=await issueChallenge(db,request,env),r=reply({clientId,nonce:c.nonce});r.headers.set('Set-Cookie',c.cookie);return r}catch{return reply({error:'Google-вход временно недоступен.'},503)}}
