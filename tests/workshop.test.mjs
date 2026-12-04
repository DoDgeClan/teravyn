import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {unlinkSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {webcrypto} from 'node:crypto';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const file='/tmp/teravyn-workshop-test-'+process.pid+'.sqlite';
function execute(queries){const r=spawnSync('python',[fileURLToPath(new URL('./d1_probe.py',import.meta.url))],{input:JSON.stringify({file,queries}),encoding:'utf8'});if(r.status)throw Error(r.stderr);return JSON.parse(r.stdout)}
class Statement{constructor(sql){this.sql=sql;this.args=[]}bind(...args){this.args=args;return this}async all(){return execute([this])[0]}async first(){return (await this.all()).results[0]||null}async run(){return this.all()}}
const db={prepare:sql=>new Statement(sql),batch:async q=>execute(q)},env={CONFIGS:db,CODE_PEPPER:'test-only'};
const {workshopDb,PLATFORM_ID,cosmetic,resourcePack,split}=await import('../lib/workshop.js');
const {tcBalance}=await import('../lib/account.js'),{digest}=await import('../lib/market.js'),api=await import('../functions/api/workshop.js');
const {zipSync,strToU8}=await import('../lib/vendor/fflate.js');
const t=Math.floor(Date.now()/1000);await workshopDb(env);
const tokens={};for(const [i,id]of ['seller','buyer','other',PLATFORM_ID].entries()){await db.prepare('INSERT INTO accounts(id,username,username_key,password_hash,salt,created_at,last_seen) VALUES(?,?,?,?,?,?,?)').bind(id,id,id,'unused','unused',t,t).run();tokens[id]=String(i+1).repeat(64);await db.prepare('INSERT INTO account_sessions VALUES(?,?,?)').bind(await digest(env.CODE_PEPPER+':session:'+tokens[id]),id,t+86400).run()}
function req(id,body,origin='https://teravyn.pages.dev'){return new Request('https://teravyn.pages.dev/api/workshop',{method:body?'POST':'GET',headers:{Cookie:'__Host-teravyn_session='+(tokens[id]||''),Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':id},...(body?{body:JSON.stringify(body)}:{})})}
const call=async(id,b)=>{const r=await api.onRequestPost({env,request:req(id,b)});return {status:r.status,data:await r.json()}};
const get=async(id,action)=>{const r=req(id);return api.onRequestGet({env,request:new Request(r.url+'?'+new URLSearchParams(action),{headers:r.headers})})};
const model=JSON.parse(readFileSync(new URL('../workshop/models/emerald-cap.json',import.meta.url),'utf8')),artwork='data:image/webp;base64,'+Buffer.from('RIFF0000WEBP0000').toString('base64');
assert.equal((await api.onRequestPost({env,request:req('seller',{action:'submit'},'https://evil.test')})).status,403);
assert.equal((await call('',{action:'submit'})).status,401);
assert.throws(()=>cosmetic({...model,parts:[{...model.parts[0],anchor:'rightLeg'}]}));assert.throws(()=>cosmetic({...model,parts:[{...model.parts[0],size:[Infinity,1,1]}]}));assert.deepEqual(split(601),{seller:420,platform:181});
const submission={action:'submit',kind:'cosmetic',name:'Cap',description:'Own model',price:601,tags:['PvP'],model,artwork};
assert.equal((await call('seller',submission)).status,409);
await db.prepare('INSERT INTO bonus_claims VALUES(?,?,?,?)').bind('seller',1,500,t).run();await db.prepare('INSERT INTO bonus_claims VALUES(?,?,?,?)').bind('buyer',1,1000,t).run();
const created=await call('seller',submission);assert.equal(created.status,201,JSON.stringify(created));const id=created.data.id;assert.equal(await tcBalance(db,'seller'),500);
assert.equal((await get('buyer',{action:'queue'})).status,403);
assert.equal((await call('buyer',{action:'moderate',id,status:'approved',reason:''})).status,403);
assert.equal((await call('buyer',{action:'buy',id})).status,409);
assert.equal((await call(PLATFORM_ID,{action:'moderate',id,status:'approved',reason:''})).status,200);
assert.equal((await call('seller',{action:'buy',id})).status,400);
assert.equal((await call('other',{action:'buy',id})).status,409);
const bought=await call('buyer',{action:'buy',id});assert.equal(bought.status,200,JSON.stringify(bought));assert.equal(await tcBalance(db,'buyer'),399);assert.equal(await tcBalance(db,'seller'),920);assert.equal(await tcBalance(db,PLATFORM_ID),181);
assert.equal((await call('buyer',{action:'buy',id})).status,200);assert.equal(await tcBalance(db,'buyer'),399);
assert.equal((await call('other',{action:'code',id})).status,403);
const raw=await call('buyer',{action:'code',id});assert.equal(raw.status,200);assert.equal(raw.data.code.length,8);
assert.equal((await call('other',{action:'activate',code:raw.data.code})).status,409);
assert.equal((await call('buyer',{action:'activate',code:raw.data.code})).status,200);
assert.equal((await call('buyer',{action:'activate',code:raw.data.code})).status,409);
assert.equal((await call('buyer',{action:'code',id})).status,409);
const stored=await db.prepare('SELECT * FROM workshop_activations WHERE user_id=?').bind('buyer').first();assert.equal(stored.code_hash,null);assert.ok(stored.activated_at);
assert.equal((await call('other',{action:'review',id,stars:5,comment:'Great model!'})).status,403);assert.equal((await call('buyer',{action:'review',id,stars:5,comment:'Great model!'})).status,200);
assert.equal((await call('buyer',{action:'report',id,reason:'Please check this model.'})).status,200);assert.equal((await get('buyer',{action:'queue'})).status,403);
const pack=Buffer.from(zipSync({'pack.mcmeta':strToU8(JSON.stringify({pack:{pack_format:46,description:'Test'}})),'assets/minecraft/test.json':strToU8('{}')})).toString('base64');assert.equal(resourcePack(pack).packFormat,46);
for(const name of ['../bad.json','assets/run.exe','nested.zip']){const bad=Buffer.from(zipSync({'pack.mcmeta':strToU8('{"pack":{"pack_format":46}}'),[name]:strToU8('bad')})).toString('base64');assert.throws(()=>resourcePack(bad))}
const packSubmit=await call('other',{action:'submit',kind:'resourcepack',name:'RP',description:'Test RP',price:300,tags:[],artwork,file:pack});assert.equal(packSubmit.status,201,JSON.stringify(packSubmit));const rp=packSubmit.data.id;assert.equal((await call(PLATFORM_ID,{action:'moderate',id:rp,status:'approved',reason:''})).status,200);
assert.equal((await get('buyer',{action:'file',id:rp})).status,403);assert.equal((await call('buyer',{action:'buy',id:rp})).status,200);const download=await get('buyer',{action:'file',id:rp});assert.equal(download.status,200);assert.equal(Buffer.from(await download.arrayBuffer()).toString('base64'),pack);assert.equal((await call('buyer',{action:'code',id:rp})).status,403);
// TC earned from cosmetics can buy existing configs through the same atomic ledger.
await db.prepare('INSERT INTO market_configs(id,name,description,color,config_json,owner_hash,price,created_at,seller_id) VALUES(?,?,?,?,?,?,?,?,?)').bind('cfg','Config','','#123456','{}','unused',900,t,'other').run();const oldBuy=await import('../functions/api/market/[id]/buy.js');const old=await oldBuy.onRequestPost({env,request:req('seller',{}),params:{id:'cfg'}});assert.equal(old.status,200);assert.equal(await tcBalance(db,'seller'),20);
assert.equal(await tcBalance(db,'buyer'),99);assert.equal(await tcBalance(db,'other'),1110);assert.equal(await tcBalance(db,PLATFORM_ID),271);
unlinkSync(file);console.log('PASS: minimum 500 without debit, origin/auth, owner-only moderation, validation, pending gating, atomic TC split+balance, duplicate purchase, owner/foreign code protection+one use, buyer reviews, private reports, ZIP safety+authorized download, shared config ledger.');
