import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {webcrypto} from 'node:crypto';
import {unlinkSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const file=tmpdir()+'/tv-pass-test-'+process.pid+'.sqlite';try{unlinkSync(file)}catch{}
function execute(queries){const r=spawnSync('python',[fileURLToPath(new URL('./d1_probe.py',import.meta.url))],{input:JSON.stringify({file,queries}),encoding:'utf8'});if(r.status)throw Error(r.stderr);return JSON.parse(r.stdout);}
class Statement{constructor(sql){this.sql=sql;this.args=[];}bind(...args){this.args=args;return this;}async all(){return execute([this])[0];}async first(){return (await this.all()).results[0]||null;}async run(){return this.all();}}
const db={prepare:sql=>new Statement(sql),batch:async q=>execute(q)};
const env={CONFIGS:db,CODE_PEPPER:'test-only-pepper'};
const {accountDb,tcBalance}=await import('../lib/account.js');const {digest}=await import('../lib/market.js');
const {periods,passState}=await import('../lib/pass.js');
const api=await import('../functions/api/account/pass.js');const follows=await import('../functions/api/community/follow.js');const buy=await import('../functions/api/market/[id]/buy.js');
await accountDb(env);
let time=Date.UTC(2026,11,7,12)/1000;const realNow=Date.now;Date.now=()=>time*1000;
for(const id of ['alice','bob'])await db.prepare('INSERT INTO accounts(id,username,username_key,password_hash,salt,created_at,last_seen) VALUES(?,?,?,?,?,?,?)').bind(id,id,id,'unused','unused',time,time).run();
const token='a'.repeat(64),hash=await digest(env.CODE_PEPPER+':session:'+token);await db.prepare('INSERT INTO account_sessions VALUES(?,?,?)').bind(hash,'alice',time+86400*10).run();
const req=(body,origin='https://teravyn.pages.dev')=>new Request('https://teravyn.pages.dev/api/account/pass',{method:'POST',headers:{Origin:origin,Cookie:'__Host-teravyn_session='+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
const call=async(body)=>{const r=await api.onRequestPost({env,request:req(body)});return {status:r.status,data:await r.json()};};
assert.equal((await api.onRequestPost({env,request:req({action:'heartbeat'},'https://evil.test')})).status,403);
await call({action:'heartbeat'});await call({action:'heartbeat'});let s=await passState(db,'alice');assert.equal(s.tasks.find(t=>t.id==='active').progress,0);
for(let i=0;i<6;i++){time+=20;await call({action:'heartbeat'});await call({action:'heartbeat'});}
s=await passState(db,'alice');assert.equal(s.tasks.find(t=>t.id==='active').progress,120);
assert.equal((await call({action:'reward',level:1})).status,409);
await call({action:'task',task:'visit'});await call({action:'task',task:'visit'});await call({action:'task',task:'active'});
assert.equal((await passState(db,'alice')).xp,250);
await db.prepare('INSERT INTO bonus_claims VALUES(?,?,?,?)').bind('alice',periods().day,50,time).run();await call({action:'task',task:'bonus'});
time+=86400;await call({action:'heartbeat'});await call({action:'task',task:'visit'});assert.equal((await passState(db,'alice')).xp,500);
assert.equal((await call({action:'reward',level:1})).status,200);assert.equal((await call({action:'reward',level:1})).status,409);assert.equal(await tcBalance(db,'alice'),80);
for(let i=0;i<2;i++)assert.equal((await follows.onRequestPost({env,request:req({userId:'bob',follow:true})})).status,200);
assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM account_follows').first()).n,1);
assert.equal((await follows.onRequestPost({env,request:req({userId:'alice',follow:true})})).status,400);
await follows.onRequestPost({env,request:req({userId:'bob',follow:false})});assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM account_follows').first()).n,0);
await db.prepare('INSERT INTO market_configs(id,name,description,color,config_json,owner_hash,price,created_at,seller_id) VALUES(?,?,?,?,?,?,?,?,?)').bind('config','Test','','#123456','{}','owner',70,time,'bob').run();
let purchase=await buy.onRequestPost({env,request:req({}),params:{id:'config'}});assert.equal(purchase.status,200);assert.equal(await tcBalance(db,'alice'),10);assert.equal(await tcBalance(db,'bob'),70);
await buy.onRequestPost({env,request:req({}),params:{id:'config'}});assert.equal(await tcBalance(db,'alice'),10);
const next=periods(Date.UTC(2027,0,1)/1000);assert.equal(next.season,'2027-01');assert.equal((await passState(db,'alice',Date.UTC(2027,0,1)/1000)).xp,0);assert.equal(await tcBalance(db,'alice'),10);
assert.equal(periods(Date.UTC(2026,11,7)/1000).week,periods(Date.UTC(2026,11,13,23,59)/1000).week);assert.notEqual(periods(Date.UTC(2026,11,14)/1000).week,periods(Date.UTC(2026,11,13)/1000).week);
// New XP amounts also upgrade previously claimed season tasks exactly once.
await db.prepare("UPDATE pass_task_claims SET xp=20 WHERE user_id='alice' AND task_id='visit'").run();
assert.equal((await passState(db,'alice')).xp,500);assert.equal((await passState(db,'alice')).xp,500);
Date.now=realNow;console.log('PASS: origin protection, no multi-tab time multiplication, task XP once, level gating, reward once, follow/unfollow/self-block, TC purchase and idempotence, UTC week/month reset');

const editAPI=await import('../functions/api/market/[id].js');
const artAPI=await import('../functions/api/market/[id]/artwork.js');
const bobToken='b'.repeat(64),bobHash=await digest(env.CODE_PEPPER+':session:'+bobToken);await db.prepare('INSERT INTO account_sessions VALUES(?,?,?)').bind(bobHash,'bob',Math.floor(Date.now()/1000)+86400).run();
const editReq=(method,body,token=bobToken,origin='https://teravyn.pages.dev')=>new Request('https://teravyn.pages.dev/api/market/config',{method,headers:{Origin:origin,Cookie:'__Host-teravyn_session='+token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
const context=(request)=>({env,request,params:{id:'config'}});
const webp='data:image/webp;base64,'+Buffer.from('RIFF0000WEBP0000').toString('base64');
await db.prepare('UPDATE market_configs SET config_json=?,artwork_data=?,icon_data=? WHERE id=?').bind(JSON.stringify({schema:1,name:'Test',visual:{theme:1}}),webp,webp,'config').run();
assert.equal((await editAPI.onRequestGet(context(editReq('GET',null,token)))).status,403);
assert.equal((await editAPI.onRequestPatch(context(editReq('PATCH',{revision:1,name:'Stolen'},token)))).status,403);
assert.equal((await editAPI.onRequestPatch(context(editReq('PATCH',{revision:1,name:'Bad'},bobToken,'https://evil.test')))).status,403);
let get=await editAPI.onRequestGet(context(editReq('GET')));assert.equal(get.status,200);assert.equal((await get.json()).item.revision,1);
assert.equal((await editAPI.onRequestPatch(context(editReq('PATCH',{revision:1,price:1501})))).status,400);
let save=await editAPI.onRequestPatch(context(editReq('PATCH',{revision:1,name:'Updated',price:90,description:'New version',config:{schema:1,visual:{theme:2}}})));assert.equal(save.status,200);assert.equal((await save.json()).revision,2);
assert.equal((await editAPI.onRequestPatch(context(editReq('PATCH',{revision:1,name:'Stale'})))).status,409);
get=await editAPI.onRequestGet(context(editReq('GET')));const updated=(await get.json()).item;assert.equal(updated.name,'Updated');assert.equal(updated.config.visual.theme,2);assert.equal(updated.config.name,'Updated');assert.equal(updated.price,90);assert.equal(updated.artworkData,webp);
assert.equal((await db.prepare("SELECT price FROM market_sales WHERE config_id='config' AND buyer_id='alice'").first()).price,70);
assert.equal(await tcBalance(db,'alice'),10);
const image=await artAPI.onRequestGet(context(editReq('GET')));assert.equal(image.status,200);assert.equal(image.headers.get('Cache-Control'),'no-store');
await db.prepare("UPDATE market_configs SET deleted_at=1 WHERE id='config'").run();assert.equal((await editAPI.onRequestPatch(context(editReq('PATCH',{revision:2,name:'Deleted'})))).status,403);
console.log('PASS: author-only edit/read, CSRF, bounds, preserved image/config fields, stale revision rejection, purchases retained, artwork cache, deleted-config protection, XP upgrade idempotence');
