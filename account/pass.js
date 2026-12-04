(()=>{
let timer=null,clock=null,generation=0,scope='daily',state=null,offset=0,refreshing=false;
const T=()=>window.Teravyn;
const duration=n=>{n=Math.max(0,Math.floor(n));return `${Math.floor(n/86400)?Math.floor(n/86400)+' д ':''}${String(Math.floor(n%86400/3600)).padStart(2,'0')}:${String(Math.floor(n%3600/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`};
function stop(){clearInterval(timer);clearInterval(clock);timer=clock=null;generation++;}
addEventListener('hashchange',stop);
async function mount(root){stop();const gen=generation,t=T(),I=t.icon;root.innerHTML='<div class="ac-empty">Открываем сезон Teravyn…</div>';
 const active=()=>generation===gen&&location.hash==='#pass'&&root.isConnected;
 async function request(body){const data=await t.api('/api/account/pass',body?{method:'POST',body:JSON.stringify(body)}:{});if(!active())return;state=data;offset=data.serverNow*1000-Date.now();if(data.tcBalance!=null&&t.user)t.user.tcBalance=data.tcBalance;paint();}
 function updateClock(){if(!active()||!state)return;const now=(Date.now()+offset)/1000;root.querySelectorAll('[data-pass-until]').forEach(el=>el.textContent=duration(Number(el.dataset.passUntil)-now));if((now>=state.dayEnd||now>=state.seasonEnd)&&!refreshing){refreshing=true;request().catch(()=>{}).finally(()=>refreshing=false);}}
 function paint(){if(!active())return;const s=state,esc=t.esc;
 const trackPosition=root.querySelector('.bp-track')?.scrollLeft||0;
 root.innerHTML=`<div class="bp-header"><div><span class="eyebrow">TERAVYN · БЕСПЛАТНЫЙ СЕЗОН ${esc(s.season)}</span><h1>${I('star')} Изумрудный путь</h1><p>До 400 XP за ежедневные задания — 4 уровня в день.</p></div><div class="bp-season">${I('clock')} До конца сезона <b data-pass-until="${s.seasonEnd}"></b></div></div>
 <div class="ac-panel bp-progress"><div class="bp-emblem">${I('cube')}</div><div><span>Уровень <b>${s.level}</b> / 20</span><progress value="${Math.min(2000,s.xp)}" max="2000"></progress><small>${s.xp} XP · 100 XP на уровень</small></div><strong>${t.user?.tcBalance??0} TC</strong></div>
 <section class="bp-track-section"><div class="ac-section-heading"><span>${I('gift')} Путь наград</span><small>Все награды бесплатные</small></div><div class="bp-track" tabindex="0" aria-label="Горизонтальная лента наград">${s.rewards.map(r=>`<article class="bp-reward ${r.claimed?'claimed':s.level>=r.level?'unlocked':''}"><span class="bp-level">Ур. ${r.level}</span><div class="bp-coin">${I(r.level%5===0?'cube':'star')}</div><strong>${r.tc} TC</strong><small>${r.level*100} XP</small><button class="btn ${!r.claimed&&s.level>=r.level?'primary':''}" data-pass-reward="${r.level}" ${r.claimed||s.level<r.level?'disabled':''}>${r.claimed?'Получено':s.level>=r.level?'Забрать':'Закрыто'}</button></article>`).join('')}</div></section>
 <div class="bp-task-heading"><div class="bp-tabs" role="tablist"><button role="tab" aria-selected="${scope==='daily'}" data-pass-scope="daily">${I('clock')} Ежедневные</button><button role="tab" aria-selected="${scope==='weekly'}" data-pass-scope="weekly">${I('star')} Еженедельные</button></div><span>Обновление через <b data-pass-until="${scope==='daily'?s.dayEnd:s.weekEnd}"></b></span></div>
 <div class="bp-tasks">${s.tasks.filter(x=>x.scope===scope).map(x=>`<article class="ac-panel bp-task"><div class="bp-task-icon">${I(x.icon)}</div><div><h3>${esc(x.name)}</h3><p>${esc(x.description)}</p><progress max="${x.goal}" value="${x.progress}"></progress><small>${x.progress} / ${x.goal}${x.id==='active'||x.id==='time'?' сек.':''} · +${x.xp} XP</small></div><button class="btn ${!x.claimed&&x.progress>=x.goal?'primary':''}" data-pass-task="${x.id}" ${x.claimed||x.progress<x.goal?'disabled':''}>${x.claimed?'Готово':x.progress>=x.goal?'Забрать XP':'В процессе'}</button></article>`).join('')}</div>
 <p class="ac-notice">Смена ежедневных заданий — 00:00 UTC, еженедельных — понедельник 00:00 UTC. Новый сезон начинается первого числа месяца. Прогресс сезона сбрасывается, полученные TC сохраняются. Время учитывается в открытой видимой вкладке пропуска. TC нельзя купить за деньги или вывести.</p><a class="btn" href="#bonus">${I('gift')} Ежедневный бонус</a> <a class="btn" href="/market/">${I('cube')} Потратить TC на конфиги</a>`;
 const track=root.querySelector('.bp-track');if(track)track.scrollLeft=trackPosition;
 root.querySelectorAll('[data-pass-scope]').forEach(b=>b.onclick=()=>{scope=b.dataset.passScope;paint()});
 root.querySelectorAll('[data-pass-task],[data-pass-reward]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await request(b.dataset.passTask?{action:'task',task:b.dataset.passTask}:{action:'reward',level:Number(b.dataset.passReward)});t.toast(b.dataset.passTask?'Опыт получен':'TC начислены');}catch(e){t.toast(e.message);if(active())await request().catch(()=>{});}});
 updateClock();
 }
 try{await request({action:'heartbeat'});if(!active())return;timer=setInterval(()=>{if(active()&&!document.hidden)request({action:'heartbeat'}).catch(()=>{});},20000);clock=setInterval(updateClock,1000);}catch(e){if(active()){root.innerHTML='<div class="ac-empty">Не удалось открыть пропуск. <button class="btn" id="passRetry">Повторить</button></div>';root.querySelector('#passRetry').onclick=()=>mount(root);t.toast(e.message);}}
}
window.TeravynPass={mount};
})();

