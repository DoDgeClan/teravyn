import {database, digest, rate, readBody, reply} from '../../lib/market.js';

const PRODUCT = 'https://standoffplay.gumroad.com/l/lrfaq';
const codePattern = /^\d{8}$/;
const devicePattern = /^[0-9a-f-]{36}$/;
function page(message='', status=200) {
    return new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Teravyn Beta</title><style>body{background:#101b15;color:#e8fff2;font:17px system-ui;margin:8vh auto;padding:24px;max-width:36rem}main{padding:25px;background:#1b3226;border-radius:20px}input,button{font:inherit;padding:9px;margin:5px 0}a,output{color:#8bf2b1}</style><main><h1>Teravyn Beta</h1>${message}<p>Вставь лицензионный ключ из чека Gumroad, чтобы получить код для Minecraft.</p><form method="post"><label>Лицензионный ключ<br><input name="license" maxlength="128" required></label><br><button>Получить код</button></form><p><a href="${PRODUCT}">Купить бета-доступ</a></p></main></html>`,{
        status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'}
    });
}
export function onRequestGet(){return page();}
async function storage(env) {
    const db=await database(env);
    await db.prepare('CREATE TABLE IF NOT EXISTS beta_codes (sale_hash TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, device_hash TEXT)').run();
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
    const license=new URLSearchParams(new TextDecoder().decode(bytes)).get('license')?.trim()??'';
    if(!/^[A-Z0-9-]{8,128}$/i.test(license))return page('<p>Проверь ключ в чеке Gumroad.</p>',400);
    const response=await fetch('https://api.gumroad.com/v2/licenses/verify',{
        method:'POST',signal:AbortSignal.timeout(15000),
        body:new URLSearchParams({product_id:env.GUMROAD_BETA_PRODUCT_ID,license_key:license,increment_uses_count:'false'})
    });
    if(response.status>=500)return page('<p>Gumroad временно недоступен.</p>',503);
    const {success,purchase}=await response.json();
    if(!success||!purchase?.sale_id||purchase.refunded||purchase.disputed||purchase.chargebacked||purchase.test)
        return page('<p>Действующая покупка беты не найдена.</p>',403);
    const sale=await digest(env.CODE_PEPPER+':beta-sale:'+purchase.sale_id);
    let row;
    for(let i=0;i<8;i++){
        row=await db.prepare('SELECT code,device_hash FROM beta_codes WHERE sale_hash=?').bind(sale).first();
        if(row)break;
        const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0');
        await db.prepare('INSERT OR IGNORE INTO beta_codes(sale_hash,code) VALUES(?,?)').bind(sale,code).run();
    }
    row??=await db.prepare('SELECT code,device_hash FROM beta_codes WHERE sale_hash=?').bind(sale).first();
    if(!row)return page('<p>Не удалось выдать код. Попробуй ещё раз.</p>',503);
    if(row.device_hash)return page('<p>Эта покупка уже активирована.</p>',409);
    return page(`<p>Твой код для Minecraft: <output>${row.code}</output></p>`);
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
        if(body.action!=='activate'||!codePattern.test(body.code||''))return reply({error:'invalid'},400);
        try{await rate(db,env,request,'beta-redeem',12,900);}catch{return reply({error:'rate_limit'},429);}
        const row=await db.prepare('UPDATE beta_codes SET device_hash=? WHERE code=? AND (device_hash IS NULL OR device_hash=?) RETURNING code')
            .bind(device,body.code,device).first();
        return row?reply({active:true}):reply({error:'invalid_or_used'},403);
    }catch{
        return form?page('<p>Сервис временно недоступен.</p>',503):reply({error:'unavailable'},503);
    }
}
