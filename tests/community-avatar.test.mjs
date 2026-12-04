import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,unlinkSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
const file=tmpdir()+'/tv-avatar-test-'+process.pid+'.sqlite';
function execute(queries){const r=spawnSync('python',[fileURLToPath(new URL('./d1_probe.py',import.meta.url))],{input:JSON.stringify({file,queries}),encoding:'utf8'});if(r.status)throw Error(r.stderr);return JSON.parse(r.stdout);}
class Statement{constructor(sql){this.sql=sql;this.args=[]}bind(...args){this.args=args;return this}async all(){return execute([this])[0]}async first(){return (await this.all()).results[0]||null}async run(){return this.all()}}
const db={prepare:sql=>new Statement(sql),batch:async q=>execute(q)},env={CONFIGS:db,CODE_PEPPER:'test-only'};
const {accountDb,now}=await import('../lib/account.js');const {onRequestGet}=await import('../functions/api/community/summary.js');await accountDb(env);
const image='data:image/webp;base64,UklGRjAwMDBXRUJQMDAwMA==';
for(const [id,pub,seen,avatar] of [['pictured',1,now(),image],['initial',1,now(),null],['hidden',0,now(),image],['offline',1,now()-500,image]])await db.prepare('INSERT INTO accounts(id,username,username_key,password_hash,salt,public_profile,last_seen,created_at,avatar_data) VALUES(?,?,?,?,?,?,?,?,?)').bind(id,id,id,'secret','salt',pub,seen,now(),avatar).run();
const response=await onRequestGet({env});assert.equal(response.status,200);const body=await response.json();assert.equal(body.online,2);assert.equal(body.members,3);assert.equal(body.users.length,2);assert.equal(body.users.find(u=>u.username==='pictured').avatarData,image);assert.equal(body.users.find(u=>u.username==='initial').avatarData,null);assert.ok(!body.users.some(u=>['hidden','offline'].includes(u.username)));assert.ok(!JSON.stringify(body).includes('secret'));
const code=readFileSync(new URL('../account/account.js',import.meta.url),'utf8'),line=code.split('\n').find(s=>s.startsWith('const communityAvatars='));assert.ok(line);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const html=vm.runInNewContext(line+';communityAvatars(users)',{esc,users:[{username:'Photo',color:'#72df9d',avatarData:image},{username:'Alex',color:'#ffffff',avatarData:null},{username:'<unsafe>',color:'#ffffff',avatarData:'" onerror="alert(1)'}]});assert.ok(html.includes('data-community-avatar'));assert.ok(html.includes('src="'+image+'"'));assert.ok(html.includes('data-initial="A">A</a>'));assert.ok(!html.includes('<unsafe>'));assert.ok(html.includes('&quot; onerror=&quot;'));
assert.ok(code.includes('stack.innerHTML=communityAvatars(data.users)'));assert.ok(code.includes("link.textContent=link.dataset.initial||'T'"));unlinkSync(file);
console.log('PASS: uploaded avatar in API and HTML, initial fallback, HTML escaping, private/offline profiles excluded, live refresh and image-error fallback wired');
