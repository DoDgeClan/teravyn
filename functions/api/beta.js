import {accountDb, sessionUser} from '../../lib/account.js';
import {database, digest, rate, readBody, reply} from '../../lib/market.js';

const PRODUCT = 'https://standoffplay.gumroad.com/l/lrfaq';
const codePattern = /^\d{8}$/;
const devicePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const creatorId = '5ec8862d-babb-4671-9492-4973bd354270';
function page(message='', status=200, creator=false) {
    return new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Teravyn Beta</title><style>:root{color-scheme:dark;font:16px system-ui;background:#0c1510;color:#e8fff2}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top,#213e2b 0%,#0c1510 65%);min-height:100vh}header{display:flex;justify-content:space-between;align-items:center;gap:16px;max-width:980px;margin:auto;padding:22px 20px;border-bottom:1px solid #315340}a{color:#9af3b7;text-decoration:none}a:hover{text-decoration:underline}.brand{font-weight:750;color:#eaffef}main{width:min(560px,calc(100% - 36px));margin:clamp(38px,9vh,94px) auto;padding:clamp(20px,5vw,38px);background:#17291f;border:1px solid #385a46;border-radius:24px;box-shadow:0 18px 64px #0005}h1{margin:10px 0;font-size:clamp(24px,5vw,34px);line-height:1.15}p{color:#bed5c7;line-height:1.55}small{color:#9af3b7;font-weight:700}label{display:block;font-weight:650}input,button{font:inherit;width:100%;padding:12px 14px;border-radius:10px;margin-top:8px}input{border:1px solid #4a725d;background:#0c1911;color:#fff}button{border:0;background:#a0efb8;color:#10251a;font-weight:750;cursor:pointer}button:hover{background:#c2f9d1}output{display:block;margin-top:6px;font:bold 27px ui-monospace,monospace;letter-spacing:.12em;color:#a0efb8}aside{padding:10px 14px;background:#223b2c;border-radius:10px}aside p{margin:0}footer{margin-top:20px}</style><header><a class="brand" href="/">◆ Teravyn Visuals</a><a href="/account/">Мой аккаунт</a></header><main><small>TERAVYN BETA</small><h1>Получить код активации</h1><p>Введи лицензионный ключ из письма Gumroad. После проверки покупки появится код для игры.</p>${message?`<aside>${message}</aside>`:''}<form method="post" action="/api/beta"><label for="license">Лицензионный ключ Gumroad</label><input id="license" name="license" maxlength="128" spellcheck="false" autocomplete="off" placeholder="Ключ из письма о покупке" required>${creator?`<details><summary>Тестовая покупка · создатель</summary><p>В игре введи восемь нулей и нажми «Активировать», чтобы создать файл установки. Открой <code>config/teravyn/beta-device</code> в папке Minecraft и скопируй его содержимое сюда.</p><label for="device">ID установки для теста</label><input id="device" name="device" maxlength="36" spellcheck="false" autocomplete="off"></details>`:''}<button>Проверить покупку</button></form><footer><a href="${PRODUCT}">Купить бета-доступ на Gumroad ↗</a></footer></main></html>`,{
        status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",'Referrer-Policy':'same-origin'}
    });
}
async function isCreator(request, env) {
    if (!request.headers.has('Cookie')) return false;
    const db = await accountDb(env);
    return (await sessionUser(request,env,db))?.id === creatorId;
}
export async function onRequestGet({request,env}){
    let creator=false;
    try { creator=await isCreator(request,env); } catch {}
    return page(env.GUMROAD_BETA_PRODUCT_ID?'':'<p>Выдача кодов пока не подключена.</p>',200,creator);
}
const prepared = new WeakSet();
async function storage(env) {
    const db=await database(env);
    if(prepared.has(db))return db;
    await db.prepare('CREATE TABLE IF NOT EXISTS beta_codes (sale_hash TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, device_hash TEXT, test_device_hash TEXT)').run();
    const {results}=await db.prepare('PRAGMA table_info(beta_codes)').all();
    if(!results.some(column=>column.name==='test_device_hash')){
        try{await db.prepare('ALTER TABLE beta_codes ADD COLUMN test_device_hash TEXT').run();}
        catch(error){if(!String(error).includes('duplicate column name'))throw error;}
    }
    prepared.add(db);
    return db;
}
async function issue(request,env,db){
    if(request.headers.get('Origin')!==new URL(request.url).origin) return page('<p>Открой страницу Teravyn и повтори.</p>',403);
    try{await rate(db,env,request,'beta-issue',8,900);}catch{return page('<p>Слишком много попыток. Попробуй позже.</p>',429);}
    const chunks=[];
    const reader=request.body?.getReader();
    if(!reader)return page('<p>Введите лицензионный ключ.</p>',400);
    let size=0;
    for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        size+=value.byteLength;
        if(size>512){await reader.cancel();return page('<p>Запрос слишком большой.</p>',400);}
        chunks.push(value);
    }
    const bytes=new Uint8Array(size);
    let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    const fields=new URLSearchParams(new TextDecoder().decode(bytes));
    const license=fields.get('license')?.trim()??'';
    const creator=await isCreator(request,env);
    const show=(message,status=200)=>page(message,status,creator);
    if(!/^[A-Z0-9-]{8,128}$/i.test(license))return page('<p>Проверь ключ в чеке Gumroad.</p>',400);
    const response=await fetch('https://api.gumroad.com/v2/licenses/verify',{
        method:'POST',signal:AbortSignal.timeout(15000),
        body:new URLSearchParams({product_id:env.GUMROAD_BETA_PRODUCT_ID,license_key:license,increment_uses_count:'false'})
    });
    if(response.status>=500)return page('<p>Gumroad временно недоступен.</p>',503);
    const {success,purchase}=await response.json();
    const isTest=purchase?.test===true;
    let testDevice=null;
    if(success&&isTest){
        if(!creator)return show('<p>Тестовые ключи доступны только создателю Teravyn.</p>',403);
        const device=fields.get('device')?.trim()??'';
        if(!devicePattern.test(device))return show('<p>Открой раздел тестовой покупки и введи ID установки.</p>',400);
        testDevice=await digest(env.CODE_PEPPER+':beta-device:'+device);
    }
    if(!success||!purchase?.sale_id||purchase.refunded||purchase.disputed||purchase.chargebacked)
        return page('<p>Действующая покупка беты не найдена.</p>',403);
    const sale=await digest(env.CODE_PEPPER+(isTest?':beta-test-sale:':':beta-sale:')+purchase.sale_id);
    let row;
    for(let i=0;i<8;i++){
        row=await db.prepare('SELECT code,device_hash,test_device_hash FROM beta_codes WHERE sale_hash=?').bind(sale).first();
        if(row)break;
        const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%99999999+1).padStart(8,'0');
        await db.prepare('INSERT OR IGNORE INTO beta_codes(sale_hash,code,test_device_hash) VALUES(?,?,?)').bind(sale,code,testDevice).run();
    }
    row??=await db.prepare('SELECT code,device_hash,test_device_hash FROM beta_codes WHERE sale_hash=?').bind(sale).first();
    if(!row)return page('<p>Не удалось выдать код. Попробуй ещё раз.</p>',503);
    if(row.test_device_hash!==testDevice)return show('<p>Тестовый код уже привязан к другой установке.</p>',409);
    if(row.device_hash)return show('<p>Эта покупка уже активирована.</p>',409);
    return show(`<p>${isTest?"Тестовый код для Minecraft:":"Твой код для Minecraft:"} <output>${row.code}</output></p>`);
}
export async function onRequestPost({request,env}){
    const form=request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded');
    if(!env.GUMROAD_BETA_PRODUCT_ID) return form?page('<p>Выдача кодов ещё не подключена.</p>',503):reply({error:'not_configured'},503);
    try{
        const db=await storage(env);
        if(form)return await issue(request,env,db);
        let body;
        try{body=await readBody(request,1024);}catch{return reply({error:'invalid'},400);}
        if(!devicePattern.test(body.device||''))return reply({error:'invalid'},400);
        const device=await digest(env.CODE_PEPPER+':beta-device:'+body.device);
        if(body.action==='status'){
            return reply({active:Boolean(await db.prepare('SELECT 1 FROM beta_codes WHERE device_hash=?').bind(device).first())});
        }
        if(body.action!=='activate'||body.code==='00000000'||!codePattern.test(body.code||''))return reply({error:'invalid'},400);
        try{await rate(db,env,request,'beta-redeem',12,900);}catch{return reply({error:'rate_limit'},429);}
        const row=await db.prepare('UPDATE beta_codes SET device_hash=? WHERE code=? AND (device_hash IS NULL OR device_hash=?) AND (test_device_hash IS NULL OR test_device_hash=?) RETURNING code')
            .bind(device,body.code,device,device).first();
        return row?reply({active:true}):reply({error:'invalid_or_used'},403);
    }catch{
        return form?page('<p>Сервис временно недоступен.</p>',503):reply({error:'unavailable'},503);
    }
}
