(() => {
  const $=sel=>document.querySelector(sel),$$=sel=>[...document.querySelectorAll(sel)];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const menu=$$('.home-header nav a').map(el=>[el,$(el.hash)]);
  function markChapter(){
    const last=window.scrollY+innerHeight>document.documentElement.scrollHeight-4;
    let current;
    menu.forEach(([a,node])=>{if(last||node.getBoundingClientRect().top<innerHeight*.36)current=a});
    for(const [a] of menu){
      if(a===current){if(!a.hasAttribute('aria-current'))a.setAttribute('aria-current','location')}
      else a.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll',markChapter,{passive:true});markChapter();
  // Leave the 60-day scale in place. Only the 21 saved days recede.
  const chart=$('.day-chart'), saved=$$('.calendar-scale i').slice(39).reverse();
  const result=$('.day-results > span:last-child').firstChild;
  const clamp=v=>Math.max(0,Math.min(1,v)), ease=v=>v*v*(3-2*v);
  let progress=-1,chartFrame=0;
  function measureDays(){
    chartFrame=0;
    const top=chart.getBoundingClientRect().top;
    const next=reduce.matches?1:ease(clamp((.87-top/innerHeight)/.42));
    if(next===progress)return;
    progress=next;
    const count=Math.round(21*next);
    if(result.nodeValue!==String(60-count))result.nodeValue=String(60-count);
    saved.forEach((bar,i)=>{
      const f=ease(clamp((next*24-i)/4));
      bar.style.setProperty('--remain',(1-f).toFixed(3));
    });
    chart.style.setProperty('--show-change',ease(clamp(next*12)).toFixed(3));
    chart.style.setProperty('--done',ease(clamp((next-.91)/.09)).toFixed(3));
  }
  function measureAfterScroll(){
    if(!chartFrame)chartFrame=requestAnimationFrame(measureDays);
  }
  window.addEventListener('scroll',measureAfterScroll,{passive:true});
  window.addEventListener('resize',measureAfterScroll);
  reduce.addEventListener('change',measureAfterScroll);
  new ResizeObserver(measureAfterScroll).observe(document.body);
  measureDays();
  const metrics=$$('[data-metric]');
  const d=Math.PI*2;
  function paint(el,ratio){
    const width=el.clientWidth,height=el.clientHeight,ctx=el.getContext('2d');
    if(!width||!height)return;
    const r=Math.min(2.5,Math.max(1.5,devicePixelRatio));
    if(el.width!==Math.round(width*r)||el.height!==Math.round(height*r)){el.width=width*r;el.height=height*r}
    ctx.setTransform(r,0,0,r,0,0);ctx.clearRect(0,0,width,height);
    const dot=(x,y,rad,color,opacity=1)=>{ctx.fillStyle=color;ctx.globalAlpha=opacity;ctx.beginPath();ctx.arc(x,y,rad,0,d);ctx.fill();ctx.globalAlpha=1};
    if(el.dataset.metric==='coverage'){
      ctx.strokeStyle='#86c7ff';ctx.lineWidth=.82;
      const cx=width*.52,cy=height*.51,h=Math.min(width,height);
      for(let i=1;i<=5;i++){
        ctx.beginPath();ctx.arc(cx,cy,h*.096*i,0,d);ctx.globalAlpha=.33;ctx.stroke();
        for(let j=0;j<i*5;j++){
          const a=i*5.24+j/(i*5)*d;dot(cx+Math.cos(a)*i*h*.096,cy+Math.sin(a)*i*h*.096,1.24,'#a0d5ff',ratio*5>=i?.85:.18)
        }
      }
      dot(cx,cy,3,'white');
    }else if(el.dataset.metric==='days'){
      for(let i=0;i<50;i++){
        ctx.fillStyle=i%5?'#ad98fc':'#eee3ff';ctx.globalAlpha=i<ratio*50?.95:.18;
        ctx.fillRect(width*i/50,height*(i%5?.14:0),Math.max(1,width/50-1.45),height*(i%5?.86:1))
      }
    }else{
      const rule=el.dataset.metric==='rules',cols=rule?26:16,rows=rule?10:5,dx=width/cols,dy=height/rows;
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const on=rule?(i*7+j*16)%23/23<ratio:i<cols*ratio;
        if(rule){ctx.fillStyle=(i*4+j*13)%9<3?'#b897ff':'#81b8ff';ctx.globalAlpha=on?.88:.18;ctx.fillRect(i*dx,j*dy,Math.max(1,dx-1.8),Math.max(1,dy-1.5))}
        else dot(dx*(i+.5),dy*(j+.5),Math.min(dx,dy)*.286,'#a8d7ff',on?1:.15)
      }
    }
    ctx.globalAlpha=1;
  }
  const appear=new IntersectionObserver(entries=>{
    for(const row of entries){
      if(!row.isIntersecting)continue;
      const el=row.target;
      if(el.matches('canvas')&&!el.offsetWidth)continue;
      appear.unobserve(el);
      const start=performance.now();
      function frame(now){
        const t=reduce.matches?1:Math.min(1,(now-start)/1080);
        paint(el,t);
        if(t<1)requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame);
    }
  },{threshold:.24});
  const sizing=new ResizeObserver(items=>items.forEach(i=>paint(i.target,1)));
  for(const el of metrics){sizing.observe(el);appear.observe(el)}
  const cv=$('[data-signature]'),ctx=cv.getContext('2d');
  let visible=false,frame,last=-90;
  function weave(time=0){
    const W=cv.clientWidth,H=cv.clientHeight;
    if(!W||!H)return;
    const r=Math.max(1.5,Math.min(devicePixelRatio,2));
    if(cv.width!==Math.round(W*r)||cv.height!==Math.round(H*r)){cv.width=W*r;cv.height=H*r}
    ctx.setTransform(W*r/600,0,0,H*r/300,0,0);ctx.clearRect(0,0,600,300);
    for(let j=0;j<44;j++){
      const f=j/43,phase=time/6900;
      ctx.beginPath();ctx.lineWidth=.81;
      const g=ctx.createLinearGradient(0,0,600,0);
      g.addColorStop(0,'#9bdeff08');g.addColorStop(.32,'#83bbffbb');g.addColorStop(.62,'#d9baffa1');g.addColorStop(.93,'#788cff33');
      ctx.strokeStyle=g;
      for(let k=0;k<=120;k++){
        const t=k/120,x=600*t,y=171+Math.sin(5.9*t+phase+1.6*f)*58+Math.sin(8*t-2*f+phase*.3)*47+68*(f-.5);
        ctx.lineTo(x,y);
        if((k+17*j)%137===0&&k>22){ctx.fillStyle='#ceddff';ctx.fillRect(x-1,y-1,2.1,2.1)}
      }
      ctx.stroke();
    }
  }
  function tick(t){if(t-last>60){weave(t);last=t}frame=requestAnimationFrame(tick)}
  function sync(){
    cancelAnimationFrame(frame);
    if(visible&&!document.hidden){weave();if(!reduce.matches)frame=requestAnimationFrame(tick)}
  }
  new IntersectionObserver(rows=>{visible=rows[0].isIntersecting;sync()}).observe(cv);
  new ResizeObserver(()=>{if(visible)weave()}).observe(cv);
  reduce.addEventListener('change',sync);document.addEventListener('visibilitychange',sync);
})();
