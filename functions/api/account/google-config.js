import {reply} from '../../../lib/account.js';
export async function onRequestGet({env}){return reply({clientId:typeof env.GOOGLE_CLIENT_ID==='string'?env.GOOGLE_CLIENT_ID:null});}
