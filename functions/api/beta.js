import {reply} from '../../lib/market.js';

const message='Активация больше не нужна: обе версии Teravyn Visuals доступны бесплатно.';
export function onRequestGet(){
  return new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Teravyn Visuals — бесплатно</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08120d;color:#effff4;font:16px system-ui}main{max-width:520px;margin:24px;padding:32px;border:1px solid #315640;border-radius:24px;background:#122219}h1{font-size:28px}p{color:#c1d8c8;line-height:1.6}a{display:inline-block;margin-top:12px;padding:12px 18px;border-radius:12px;background:#92e9ad;color:#102116;font-weight:700;text-decoration:none}</style><main><small>TERAVYN VISUALS</small><h1>Только бесплатные версии</h1><p>${message}</p><a href="/#download">Выбрать версию</a></main></html>`,{status:410,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'"}});
}
export function onRequestPost(){return reply({error:'beta_removed',message},410);}
