import {now} from './account.js';
export function periods(t=now()) {const d=new Date(t*1000),day=Math.floor(t/86400),week=day-((d.getUTCDay()+6)%7),season=d.toISOString().slice(0,7);return {day,week,season,dayEnd:(day+1)*86400,weekEnd:(week+7)*86400,seasonEnd:Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)/1000};}
export async function passState(db,id,t=now()) {
 const p=periods(t),activity=await db.prepare('SELECT day,seconds FROM pass_activity WHERE user_id=? AND day>=?').bind(id,p.week).all(),bonus=await db.prepare('SELECT day FROM bonus_claims WHERE user_id=? AND day>=?').bind(id,p.week).all();
 const a=activity.results,b=bonus.results;
 const tasks=[
 {id:'visit',period:p.day,scope:'daily',icon:'cube',name:'Открой свой мир',description:'Зайди в боевой пропуск.',goal:1,progress:a.some(x=>x.day===p.day)?1:0,xp:100},
 {id:'active',period:p.day,scope:'daily',icon:'clock',name:'Время в сообществе',description:'Проведи 2 минуты в открытой вкладке пропуска.',goal:120,progress:a.find(x=>x.day===p.day)?.seconds||0,xp:150},
 {id:'bonus',period:p.day,scope:'daily',icon:'gift',name:'Забери ежедневный подарок',description:'Получи бонус во вкладке «Ежедневный бонус».',goal:1,progress:b.some(x=>x.day===p.day)?1:0,xp:150},
 {id:'days',period:p.week,scope:'weekly',icon:'users',name:'Возвращайся в Teravyn',description:'Открой пропуск в 3 разных дня недели.',goal:3,progress:a.length,xp:400},
 {id:'time',period:p.week,scope:'weekly',icon:'clock',name:'Исследователь сообщества',description:'Накопи 15 активных минут за неделю.',goal:900,progress:a.reduce((n,x)=>n+x.seconds,0),xp:500},
 {id:'gifts',period:p.week,scope:'weekly',icon:'gift',name:'Неделя подарков',description:'Забери ежедневный бонус в 3 разных дня.',goal:3,progress:b.length,xp:400}
 ];
 // Upgrade already claimed XP in this season without reopening tasks or duplicating claims.
 await db.prepare(`UPDATE pass_task_claims SET xp=CASE task_id WHEN 'visit' THEN 100 WHEN 'active' THEN 150 WHEN 'bonus' THEN 150 WHEN 'days' THEN 400 WHEN 'time' THEN 500 WHEN 'gifts' THEN 400 ELSE xp END WHERE user_id=? AND season=? AND xp<CASE task_id WHEN 'visit' THEN 100 WHEN 'active' THEN 150 WHEN 'bonus' THEN 150 WHEN 'days' THEN 400 WHEN 'time' THEN 500 WHEN 'gifts' THEN 400 ELSE xp END`).bind(id,p.season).run();
 const claims=await db.prepare('SELECT task_id,period FROM pass_task_claims WHERE user_id=?').bind(id).all();
 const xp=await db.prepare('SELECT COALESCE(SUM(xp),0) AS n FROM pass_task_claims WHERE user_id=? AND season=?').bind(id,p.season).first();
 const rewards=await db.prepare('SELECT level FROM pass_rewards WHERE user_id=? AND season=?').bind(id,p.season).all();
 return {...p,serverNow:t,xp:xp.n,level:Math.min(20,Math.floor(xp.n/100)),tasks:tasks.map(x=>({...x,progress:Math.min(x.goal,x.progress),claimed:claims.results.some(c=>c.task_id===x.id&&c.period===x.period)})),rewards:Array.from({length:20},(_,i)=>({level:i+1,tc:25+(i+1)*5,claimed:rewards.results.some(x=>x.level===i+1)}))};
}

