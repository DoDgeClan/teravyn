'use strict';
const shots=[
 ['01-main-menu','Главное меню','menu'],['02-worlds','Одиночные миры','menu'],['03-settings','Настройки Minecraft','settings'],['04-themes','Выбор темы','settings'],['05-servers','Список серверов','menu'],['06-world-hud','HUD в игровом мире','game'],['07-effects','Визуальные эффекты','game'],['08-kill-effect','Эффекты убийства','game'],['09-hud','Настройка HUD','settings'],['10-style','Стиль Teravyn','settings'],['11-hud-chat-editor','Редактор HUD в чате','settings','screenshots-066'],['12-rocket-trail','Следы Rocket Death','game','screenshots-067'],['13-rotating-hitbox','Вращающаяся рамка','game','screenshots-071'],['14-atmosphere','Настройка атмосферы','settings','screenshots-072'],['15-sound-studio','Студия звуков MP3','settings','screenshots-072'],['16-interface-palette','Палитра интерфейса','settings','screenshots-072'],['17-main-interface','Интерфейс 0.21.72','menu','screenshots-072']
];
const shotPath=i=>`assets/${shots[i][3]||'screenshots-054'}/${shots[i][0]}.webp`;
const grid=document.querySelector('#galleryGrid'),viewer=document.querySelector('#viewer');let selectedShot=0,opener=null;
function displayShot(i){selectedShot=(i+shots.length)%shots.length;document.querySelector('#viewerImage').src=shotPath(selectedShot);document.querySelector('#viewerImage').alt=shots[selectedShot][1];document.querySelector('#viewerTitle').textContent=shots[selectedShot][1];document.querySelector('#viewerCount').textContent=`${String(selectedShot+1).padStart(2,'0')} / ${shots.length}`}
function openShot(i,element){opener=element;displayShot(i);viewer.showModal()}
shots.forEach(([file,title,type],i)=>{const button=document.createElement('button');button.className='shot';button.dataset.type=type;button.setAttribute('aria-label',`Увеличить: ${title}`);const img=document.createElement('img');img.src=shotPath(i);img.alt=title;img.loading='lazy';img.width=1280;img.height=800;const caption=document.createElement('span');caption.className='shot-caption';const number=document.createElement('small');number.textContent=String(i+1).padStart(2,'0');const name=document.createElement('strong');name.textContent=title;const arrow=document.createElement('b');arrow.innerHTML='<svg class="svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg>';caption.append(number,name,arrow);button.append(img,caption);button.addEventListener('click',()=>openShot(i,button));grid.append(button)});
document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('[data-filter]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button))});grid.querySelectorAll('.shot').forEach(s=>s.hidden=button.dataset.filter!=='all'&&s.dataset.type!==button.dataset.filter);grid.scrollLeft=0}));
document.querySelector('#closeViewer').onclick=()=>viewer.close();viewer.addEventListener('click',e=>{if(e.target===viewer){const r=viewer.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close()}});viewer.addEventListener('close',()=>opener?.focus());document.querySelector('#viewerPrev').onclick=()=>displayShot(selectedShot-1);document.querySelector('#viewerNext').onclick=()=>displayShot(selectedShot+1);viewer.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();displayShot(selectedShot+1)}if(e.key==='ArrowLeft'){e.preventDefault();displayShot(selectedShot-1)}});
const smooth=!matchMedia('(prefers-reduced-motion: reduce)').matches;document.querySelector('#previousShot').onclick=()=>grid.scrollBy({left:-grid.clientWidth*.85,behavior:smooth?'smooth':'auto'});document.querySelector('#nextShot').onclick=()=>grid.scrollBy({left:grid.clientWidth*.85,behavior:smooth?'smooth':'auto'});
const features={effects:{badge:'KILL EFFECT',title:'У каждого финала\nсвой характер.',description:'Ракета смерти, Теневой захват, Сгорание, Заморозка, Сингулярность и Тюремное царство. Выбирай анимацию и настраивай звук прямо в игре.',shot:7},hud:{badge:'НАСТРАИВАЕМЫЙ HUD',title:'Важное —\nперед глазами.',description:'Карточка цели, координаты, броня, зелья и клавиши. Включай нужные элементы, меняй масштаб и располагай их по-своему.',shot:8},interface:{badge:'ЕДИНЫЙ ИНТЕРФЕЙС',title:'От первого клика\nдо своего мира.',description:'Главное меню, миры, список серверов и настройки. Полупрозрачные карточки и зелёные фоны из Minecraft объединяют все экраны.',shot:0},style:{badge:'СВОЯ ПАЛИТРА',title:'Один мир.\nРазное настроение.',description:'Пять готовых тем и своя палитра панелей, текста и акцентов. Цвет атмосферы и сила эффекта настраиваются отдельно.',shot:15}};
const tabs=[...document.querySelectorAll('[data-showcase]')],featureImage=document.querySelector('.feature-image');function selectFeature(button){tabs.forEach(b=>{b.setAttribute('aria-selected',String(b===button));b.tabIndex=b===button?0:-1});const data=features[button.dataset.showcase];document.querySelector('#feature-panel').setAttribute('aria-labelledby',button.id);document.querySelector('#showcaseBadge').textContent=data.badge;document.querySelector('#showcaseTitle').textContent=data.title;document.querySelector('#showcaseTitle').style.whiteSpace='pre-line';document.querySelector('#showcaseDescription').textContent=data.description;document.querySelector('#showcaseImage').src=shotPath(data.shot);document.querySelector('#showcaseImage').alt=shots[data.shot][1];featureImage.dataset.shot=data.shot;featureImage.setAttribute('aria-label','Увеличить: '+shots[data.shot][1])}tabs.forEach((button,i)=>{button.onclick=()=>selectFeature(button);button.addEventListener('keydown',e=>{let n;if(e.key==='ArrowRight')n=(i+1)%tabs.length;if(e.key==='ArrowLeft')n=(i+tabs.length-1)%tabs.length;if(e.key==='Home')n=0;if(e.key==='End')n=tabs.length-1;if(n!==undefined){e.preventDefault();tabs[n].focus();selectFeature(tabs[n])}})});featureImage.onclick=()=>openShot(Number(featureImage.dataset.shot),featureImage);
if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.08});document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));document.documentElement.classList.add('js')}
document.querySelector('#copyPath').onclick=async()=>{const b=document.querySelector('#copyPath');try{await navigator.clipboard.writeText('.minecraft/mods');b.textContent='Путь скопирован ✓'}catch{b.textContent='.minecraft/mods'}setTimeout(()=>b.innerHTML='Скопировать путь <span>⧉</span>',3500)};
const downloadButton=document.querySelector('#downloadMod'),status=document.querySelector('#downloadStatus'),progress=document.querySelector('#downloadProgress');
async function downloadRelease(manifest){
  if(downloadButton.disabled)return;
  document.querySelector('#downloadPack').disabled=true;
  downloadButton.disabled=true;progress.hidden=false;progress.value=0;status.textContent='Подготавливаем загрузку…';
  try{
    const meta=await fetch(manifest);if(!meta.ok)throw Error('Manifest');
    const release=await meta.json();let blob;
    if(release.url){
      const response=await fetch(release.url);if(!response.ok)throw Error('Network');
      blob=await response.blob();progress.value=90;status.textContent='Проверяем целостность…';
    }else{
      const parts=[];let size=0;
      for(let i=0;i<release.parts.length;i++){
        const response=await fetch(release.parts[i]);if(!response.ok)throw Error('Network');
        const bytes=await response.arrayBuffer();parts.push(bytes);size+=bytes.byteLength;
        progress.value=Math.round(size/release.size*90);status.textContent=`Загрузка ${Math.round(size/release.size*100)}% · ${i+1}/${release.parts.length}`;
      }
      blob=new Blob(parts,{type:release.filename.endsWith('.zip')?'application/zip':'application/java-archive'});
    }
    if(blob.size!==release.size)throw Error('Size');
    if(crypto.subtle){
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
      if(hash!==release.sha256)throw Error('Hash');
    }
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=release.filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    progress.value=100;status.textContent='Готово. Файл передан браузеру для сохранения.';
  }catch{status.textContent='Не удалось скачать мод. Проверь соединение и попробуй ещё раз.'}
  finally{downloadButton.disabled=false;document.querySelector('#downloadPack').disabled=false}
}
downloadButton.addEventListener('click',()=>downloadRelease('downloads/release.json'));
document.querySelector('#downloadPack').addEventListener('click',()=>downloadRelease('downloads/package.json'));

// Both clips are real render-only test scenes, not edits of the reference video.
document.querySelectorAll('[data-prison-video]').forEach(button=>button.addEventListener('click',()=>{
 document.querySelectorAll('[data-prison-video]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button))});
 const video=document.querySelector('#prisonVideo');video.pause();video.src=button.dataset.prisonVideo==='zombie'?'assets/prison-realm-zombie.mp4':'assets/prison-realm-preview.mp4';video.load();
}));


// Soft pixel snow inspired by Minecraft's small square biome particles.
const snowCanvas=document.querySelector('#snowfall');
if(snowCanvas&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const snowContext=snowCanvas.getContext('2d');
 if(snowContext){
  let snowWidth=0,snowHeight=0,pixelRatio=1,lastSnowFrame=0,snowFrame=0,flakes=[];
  const makeFlake=(randomY=true)=>({x:Math.random()*snowWidth,y:randomY?Math.random()*snowHeight:-8,size:1.4+Math.random()*2.4,speed:.42+Math.random()*.78,drift:.12+Math.random()*.38,phase:Math.random()*Math.PI*2,alpha:.38+Math.random()*.34});
  const resizeSnow=()=>{
   pixelRatio=Math.min(window.devicePixelRatio||1,1.5);snowWidth=window.innerWidth;snowHeight=window.innerHeight;
   snowCanvas.width=Math.round(snowWidth*pixelRatio);snowCanvas.height=Math.round(snowHeight*pixelRatio);
   snowCanvas.style.width=`${snowWidth}px`;snowCanvas.style.height=`${snowHeight}px`;
   snowContext.setTransform(pixelRatio,0,0,pixelRatio,0,0);snowContext.imageSmoothingEnabled=false;
   const count=Math.min(68,Math.max(26,Math.round(snowWidth/22)));flakes=Array.from({length:count},()=>makeFlake());
  };
  const drawSnow=now=>{
   snowFrame=0;if(document.hidden)return;
   const step=Math.min(2,(now-lastSnowFrame||16.67)/16.67);lastSnowFrame=now;snowContext.clearRect(0,0,snowWidth,snowHeight);
   for(const flake of flakes){
    flake.y+=flake.speed*step;flake.x+=Math.sin(now*.00042+flake.phase)*flake.drift*step+.035*step;
    if(flake.y>snowHeight+8){Object.assign(flake,makeFlake(false));flake.y=-8-Math.random()*24}
    if(flake.x>snowWidth+8)flake.x=-8;
    const x=Math.round(flake.x),y=Math.round(flake.y),size=Math.max(1,Math.round(flake.size));
    snowContext.fillStyle=`rgba(224,242,225,${flake.alpha})`;snowContext.fillRect(x,y,size,size);
    if(flake.size>3.1){snowContext.fillRect(x+size,y,Math.max(1,Math.round(size*.45)),Math.max(1,Math.round(size*.45)));snowContext.fillRect(x-Math.max(1,Math.round(size*.45)),y+size,Math.max(1,Math.round(size*.45)),Math.max(1,Math.round(size*.45)))}
   }
   snowFrame=requestAnimationFrame(drawSnow);
  };
  const startSnow=()=>{if(!snowFrame&&!document.hidden)snowFrame=requestAnimationFrame(drawSnow)};
  window.addEventListener('resize',resizeSnow,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(snowFrame)cancelAnimationFrame(snowFrame);snowFrame=0;lastSnowFrame=0}else startSnow()});
  resizeSnow();startSnow();
 }
}
