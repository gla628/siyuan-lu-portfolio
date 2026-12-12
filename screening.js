(() => {
  const films=[["star","star-bridge-4k","绝对拥有，相对自由","00:35","4K 像素动画","绝对拥有，<br>相对自由","从分镜到逐层编排的像素音乐短片。"],["jimo","jimo-yanhuo","寂寞烟火","00:24","双模型同题","寂寞烟火","同一段音乐，两套代码动画。发布 3 天，播放超过 20 万次。"],["team","xiaoyi-ai-team","AI 员工在群里吵起来了","02:11","AI 工作流","AI 员工在群里<br>吵起来了","从一场改稿争执，看三个智能体如何分工。"],["expert","xiaoyi-ai-expert","别只给 AI 专家头衔","04:00","AI 提示词","别只给 AI<br>专家头衔","用简报、复算和行程调整，演示怎样给 AI 定目标、查证据。"]];
  const $=s=>document.querySelector(s), wrap=$('.screening');
  if(!wrap)return;
  const room=$('.watch-room'), player=$('#film-player'), stage=$('.film-billboard');
  const picks=[...wrap.querySelectorAll('.shelf-tile')], surfaces=$('.screen-surfaces');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'), connection=navigator.connection;
  const ease='cubic-bezier(.22,.68,.2,1)';
  const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
  let selected=0, visible=false, hoverTimer, switching;
  const illuminants=['#345fc363','#19639751','#502da955','#73288348'];
  const reels=films.map(([key,file],i)=>{
    const light=document.createElement('div');
    light.className='film-light';
    light.setAttribute('aria-hidden','true');
    light.style.setProperty('--light',illuminants[i]);
    $('#films').prepend(light);
    const panel=i===0?surfaces.firstElementChild:document.createElement('div');
    if(i!==0){
      panel.className='screen-art';
      panel.hidden=true;
      panel.dataset.kind=key;
      const back=document.createElement('span'), frame=picks[i].querySelector('img').cloneNode(false);
      back.className='billboard-back';
      frame.className='billboard-still';
      panel.append(back,frame);
      surfaces.append(panel);
    }
    const video=document.createElement('video');
    video.muted=true;video.defaultMuted=true;video.playsInline=true;
    video.preload='none';video.loop=true;video.disablePictureInPicture=true;
    video.className='billboard-still';
    video.addEventListener('playing',()=>video.classList.add('has-frames'));
    panel.append(video);
    const loop='films/previews/'+file+'-loop.mp4';
    return {key,panel,video,light,loop};
  });
  function projectFilm(){
    const active=visible&&!room.open&&!document.hidden&&!reduced.matches&&!connection?.saveData;
    for(const [i,r] of reels.entries()){
      if(i!==selected||!active){r.video.pause();continue}
      if(!r.video.hasAttribute('src'))r.video.src=r.loop;
      if(r.video.paused)r.video.play().catch(()=>{});
    }
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting&&entry.intersectionRatio>=.32;
    projectFilm();
  },{threshold:[0,.32]}).observe(stage);
  document.addEventListener('visibilitychange',projectFilm);
  reduced.addEventListener('change',projectFilm);
  connection?.addEventListener('change',projectFilm);
  function select(index,immediate=false){
    if(!films[index]||room.open||(!immediate&&index===selected))return;
    const previous=selected;
    selected=index;
    const [key,file,title,duration,medium,headline]=films[index];
    const {panel}=reels[index];
    switching?.cancel();
    const animate=!immediate&&!reduced.matches&&previous!==index;
    reels.forEach((r,i)=>{
      r.panel.hidden=i!==index&&!(animate&&i===previous);
      r.light.classList.toggle('on',i===index);
      picks[i].setAttribute('aria-pressed',i===index);
    });
    if(index!==0)panel.querySelector('.billboard-back').style.backgroundImage='url("films/previews/'+file+'.jpg")';
    surfaces.append(panel);
    wrap.dataset.filmKey=key;
    stage.setAttribute('aria-label','播放《'+title+'》');
    $('.film-headline').innerHTML=headline;
    $('.film-watch time').textContent=duration;
    $('.film-category').textContent=medium;
    if(animate){
      switching=panel.animate([{clipPath:index>previous?'inset(0 0 0 100%)':'inset(0 100% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:490,easing:ease});
      switching.onfinish=()=>{if(selected===index)reels[previous].panel.hidden=true};
      $('.billboard-info').animate([{opacity:.1,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:390,easing:ease});
    }
    projectFilm();
  }
  function setHash(){
    const i=picks.findIndex(el=>'#'+el.id===location.hash);
    if(i>=0)select(i,true);
  }
  select(0,true);
  setHash();window.addEventListener('hashchange',setHash);


  // Travel between the current poster and the native player without stretching either frame.
  let journey,closing=false;
  function travel(back){
    if(reduced.matches||!player.animate)return;
    const anchor=stage.getBoundingClientRect(), dest=player.getBoundingClientRect();
    if(!dest.width||!dest.height||anchor.bottom<=0||anchor.top>=innerHeight)return;
    const scale=clamp(Math.min(anchor.width/dest.width,anchor.height/dest.height)*.88,.18,.93);
    const dx=anchor.left+anchor.width*.5-dest.left-dest.width*.5;
    const dy=anchor.top+anchor.height*.5-dest.top-dest.height*.5;
    const start={opacity:0,transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'};
    const end={opacity:1,transform:'none'};
    const duration=back?300:465;
    const animation=player.animate(back?[end,start]:[start,end],{duration,easing:back?'cubic-bezier(.5,.04,.72,.48)':ease,fill:'both'});
    for(const el of room.querySelectorAll('header,.watch-caption')){
      el.getAnimations().forEach(a=>a.cancel());
      el.animate(back?[{opacity:1},{opacity:0}]:[{opacity:0},{opacity:1}],{duration:back?160:275,delay:back?0:135,fill:'both',easing:ease});
    }
    return animation;
  }
  function openFilm(){
    if(room.open||closing)return;
    clearTimeout(hoverTimer);
    const [key,file,title,,,,synopsis]=films[selected];
    const src='films/'+file+'.mp4';
    $('#now-playing').textContent=title;
    $('#film-synopsis').textContent=synopsis;
    $('[data-film-original]').href=src;
    if(player.getAttribute('src')!==src){player.poster='films/previews/'+file+'.jpg';player.src=src}
    room.dataset.playing=key;
    room.showModal();projectFilm();
    journey=travel(false);
    player.play().catch(()=>{});
  }
  function exit(){
    if(closing||!room.open)return;
    closing=true;player.pause();
    room.classList.add('leaving');journey?.cancel();
    journey=travel(true);
    if(journey)journey.onfinish=()=>room.close();
    else room.close();
  }
  picks.forEach((el,i)=>{
    el.addEventListener('pointerenter',e=>{
      if(e.pointerType!=='mouse'||reduced.matches||room.open)return;
      clearTimeout(hoverTimer);
      hoverTimer=setTimeout(()=>{if(el.matches(':hover'))select(i)},165);
    });
    el.addEventListener('pointerleave',()=>clearTimeout(hoverTimer));
    el.addEventListener('click',()=>{
      clearTimeout(hoverTimer);
      if(i===selected)openFilm();else select(i);
    });
  });
  stage.addEventListener('click',openFilm);
  $('[data-close-room]').addEventListener('click',exit);
  room.addEventListener('cancel',e=>{e.preventDefault();exit()});
  room.addEventListener('click',e=>{if(e.target===room)exit()});
  room.addEventListener('close',()=>{
    player.pause();journey?.cancel();closing=false;
    room.classList.remove('leaving');
    projectFilm();
  });
})();
