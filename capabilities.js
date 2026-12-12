(() => {
  const viewport=document.querySelector('[data-capability-marquee] .capability-rail');
  if(!viewport)return;
  const track=viewport.querySelector('.capability-track'),list=track.querySelector('.capability-cards');
  const copy=list.cloneNode(true);
  copy.setAttribute('aria-hidden','true');
  for(const item of copy.children)item.removeAttribute('id');
  list.after(copy);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let watching=false,hovering=false,period=0,position=0,frame=0,last=0,painted=-100;
  const touch=matchMedia('(hover:none), (pointer:coarse)');
  const clamp=v=>Math.max(0,Math.min(1,v));
  const smooth=v=>clamp(v)**2*(3-2*clamp(v));
  const actions=Array.from(list.children,()=>({mix:0,u:.5,v:.5,age:0}));
  let mx=0,my=0,railWidth=0,cardWidth=0,artHeight=0,speed=64,active=-1;
  function aim(e){
    if(e.pointerType!=='mouse')return;
    const rect=viewport.getBoundingClientRect();
    hovering=true;mx=e.clientX-rect.left;my=e.clientY-rect.top-16;
  }
  viewport.addEventListener('pointerenter',aim);
  viewport.addEventListener('pointermove',aim,{passive:true});
  viewport.addEventListener('pointerleave',()=>{hovering=false});
  viewport.addEventListener('pointercancel',()=>{hovering=false});

  // Work in the moving list's coordinates. Duplicates share one animation at the seam.
  function focusCard(dt){
    const step=period/actions.length, x=position+(hovering?mx:railWidth*.5);
    const local=x%step;
    let next=(hovering||touch.matches)&&local<cardWidth?Math.floor(x/step)%actions.length:-1;
    if(next!==active){
      if(next>=0)actions[next].age=0;
      active=next;
    }
    actions.forEach((state,i)=>{
      const on=i===active;
      state.mix+=((on?1:0)-state.mix)*(1-Math.exp(-dt/(on?.115:.19)));
      if(state.mix<.002&&!on)state.mix=0;
      if(!on)return;
      state.age+=dt;
      const f=1-Math.exp(-dt/.072);
      const u=hovering?clamp((local/cardWidth-.185)/.63):.5-.42*Math.cos(state.age*2.25);
      const v=hovering?clamp(my/artHeight):.5+.4*Math.sin(state.age*1.8);
      state.u+=(u-state.u)*f;state.v+=(v-state.v)*f;
    });
  }

  // Each plot uses the same projection and the accent inks defined on its card.
  const PI=Math.PI,tau=PI*2,s=Math.sin,c=Math.cos,ink='#eeefff',canvases=[...viewport.querySelectorAll('canvas')];
  const shown=new Set();
  for(const cv of canvases){
    const style=getComputedStyle(cv);
    cv.palette=[style.getPropertyValue('--rgb'),style.getPropertyValue('--lite')].map(v=>'rgb('+v+')');
    cv.width=720;cv.height=360;
  }
  function plot(cv,t){
    const ctx=cv.getContext('2d'),id=+cv.dataset.motion,[a,b]=cv.palette;
    ctx.setTransform(2.4,0,0,2.4,360,180);ctx.clearRect(-150,-75,300,150);ctx.lineCap='round';ctx.lineJoin='round';
    const light=(x,y,r,color,o=1)=>{
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.globalAlpha=o;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.globalAlpha=1;
    };
    const path=(p,col=a,w=.88,h=.9,fill=null)=>{
      ctx.beginPath();ctx.moveTo(...p[0]);for(let i=1;i<p.length;i++)ctx.lineTo(...p[i]);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
      ctx.globalAlpha=h;ctx.lineWidth=w;ctx.strokeStyle=col;ctx.stroke();ctx.globalAlpha=1;
    };
    const dot=(x,y,r,col=ink,glow=false)=>{
      if(glow)light(x,y,r*6+3,a,.76);
      ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
    };
    const ring=(x,y,r,h=r,rot=0,col=b,al=.8,lw=.76)=>{
      ctx.beginPath();ctx.ellipse(x,y,r,h,rot,0,tau);ctx.strokeStyle=col;ctx.globalAlpha=al;ctx.lineWidth=lw;ctx.stroke();ctx.globalAlpha=1;
    };
    const curve=(fn,n=80)=>Array.from({length:n+1},(_,i)=>fn(i/n));
    const {mix,u,v,age}=actions[id];
    const m=reduce.matches?0:mix;
    light(0,2,99,a,.14);
    if(m)light(148*(u-.5),78*(v-.5),74,b,m*.17);
    for(let i=-6;i<=6;i++){
      let h=.2-.017*Math.abs(i);
      path([[i*18,-54],[i*18,54]],a,.42,h);path([[-119,i*12],[119,i*12]],a,.42,h*.67)
    }
    const slab=(x,y,r,d,opaque)=>{
      const q=r*.45;
      const top=[[x-r,y],[x,y-q],[x+r,y],[x,y+q]],base=top.map(([u,v])=>[u,v+d]);
      path([top[0],base[0],base[3],top[3]],a,1,.85,'#1a3057');
      path([top[2],base[2],base[3],top[3]],b,.94,.85,'#243b6d');
      path(top,b,1.13,1,opaque?'#29477a':'#163361ac');
      for(let k=-3;k<=3;k++){const w=r*(1-Math.abs(k)/4);path([[x-w,y+k*q/4],[x+w,y+k*q/4]],b,.52,.25)}
      path([top[0],top[3],top[2]],ink,1,.84);
    };
    if(id===0){
      for(let j=-4;j<5;j++)path([[j*18-58,26],[j*18+58,-26]],a,.55,.3);
      const amp=(1+s(t*1.33))*.5;
      slab(0,28,78,4,false);
      for(const k of [-1,1])path([[k*48,26],[k*48,-38]],a,.68,.52);
      for(let k=0;k<3;k++){
        const dock=m*smooth((age-.14*k)*2.4);
        const gap=(2+amp*8)*(1-dock);
        const y=6-k*(13+5*amp)+dock*(5+k*(4+5*amp));
        for(const dir of [-1,1])slab((20+gap)*dir,y,20,7,k===2);
        if(dock)path([[-39,y],[0,y+18],[39,y]],ink,1.45,dock);
      }
      const topY=-34-amp*9+m*smooth((age-.4)*2)*(12+9*amp);
      path([[-48,topY],[0,topY-21],[48,topY],[0,topY+21],[-48,topY]],b,.85,.87);
      dot(0,topY,2.1,ink,true);ring(0,topY,10,4);
      dot(-78,28,1.65,b,true);dot(78,28,1.65,b,true)
    }else if(id===1){
      ctx.save();ctx.transform(1,-.135,.12,.98,0,0);
      const cursor=60*s(t*.68)*(1-m)+m*(162*u-82);
      for(let k=0;k<3;k++){
        const y=-38+k*33;
        for(let j=0;j<6;j++){
          const x=-84+j*28;
          path([[x,y-9],[x+25,y-9],[x+25,y+9],[x,y+9]],a,.85,.82,'#1a1c3a9c');
          const hot=m*clamp((17-Math.abs(cursor-x-12.5))*.27);
          if(hot)path([[x,y-9],[x+25,y-9],[x+25,y+9],[x,y+9],[x,y-9]],ink,1.14,hot);
          for(let n=0;n<6;n++){
            const r=2+5*Math.abs(s(j*5+n*.31+k+t*.55));
            path([[x+4+n*3.3,y+r],[x+4+n*3.3,y-r]],j%3?b:a,1.65,.46+.31*s(n*.22+k+1.23));
          }
        }
      }
      for(let i=-17;i<18;i++)path([[i*5,45],[i*5,45+(i%4===0?6:2)]],b,.66,.7);
      const x=cursor;light(x,-6,26+16*m,b,.24+.26*m);
      if(m)for(let k=0;k<3;k++)dot(x,-38+33*k,2.5*m,ink,true);
      path([[x,-54],[x,52]],ink,1.15);path([[x-5,-54],[x+5,-54],[x,-46]],ink,1,1,ink);
      ctx.restore();
    }else if(id===2||id===4){
      const points=Array.from({length:id===2?9:15},(_,i)=>{
        const th=i*2.39996+t*.135,rx=i%2?58:92;return [c(th)*rx,s(th)*rx*.54+6*s(i*4+t*.67)]});
      const target=[(u-.5)*178,(v-.5)*106];
      const distance=p=>Math.hypot(p[0]-target[0],p[1]-target[1]);
      const chief=points.reduce((best,p)=>distance(p)<distance(best)?p:best);
      points.forEach((p,i)=>{
        const q=points[(i+3)%points.length];
        path([p,q],b,.65,.44-.22*m);
        path([[0,0],p],a,.86,.73-.36*m);
        if(i%3===0){
          const f=(t*.38+i*.07)%1;
          if(m<.92)dot(p[0]*f,p[1]*f,1.2*(1-m),ink,true);
        }
      });
      points.forEach(([x,y],i)=>{
        const r=i%3===0?5.5:3.2;ring(x,y,r+3,r+3,0,b,.5);dot(x,y,r,'#152439');dot(x,y,r*.51,i%3?b:ink,i%3===0);
        if(!m)return;
        if(id===2&&i%3===0){
          // Three lessons leave the same coordinator, then report back.
          const phase=clamp(((age%2.22)-i*.032)/1.83);
          const f=smooth(Math.min(phase,1-phase)*2.65);
          const hit=clamp((f-.86)*7);
          path([[0,0],[x,y]],b,1.5,.8*m);
          dot(x*f,y*f,2.8*m,ink,true);
          ring(x,y,9+7*hit,9+7*hit,0,ink,hit*m,1.25);
        }else if(id===4){
          const d=Math.hypot(chief[0]-x,chief[1]-y);
          const k=clamp((76-d)/36)*m;
          if(k){
            path([chief,[x,y]],ink,1.34,k);
            const ph=(age*.88)%1;
            dot(x+(chief[0]-x)*ph,y+(chief[1]-y)*ph,2*k,ink,true);
            ring(x,y,r+5,r+5,0,ink,k,1.18);
          }
        }
      });
      ring(0,0,22,21,0,b,.44);ring(0,0,16,16,0,b,1,1.5);dot(0,0,14,'#0e2346');
      if(id===2){light(0,0,36,a,.85);dot(0,0,6,ink,true)}
      else{dot(0,-4,4,b,true);path([[-8,7],[-6,4],[0,3],[6,4],[8,7]],ink,1.6)}
    }else if(id===3){
      const lane=Math.round(v*6)-3;
      for(let j=-3;j<=3;j++){
        const fn=f=>[-99+198*f,j*14*(1-.72*Math.sin(f*PI)**8)*Math.cos(PI*f)+8*s(t*.55+j+f*5)*s(f*PI)];
        const p=curve(fn);
        const on=lane===j?m:0;
        const pwr=(j?.74:1)*(1-m)+.21*m+.78*on;
        path(p,on>.5?ink:j?a:b,1.15+1.2*on,pwr);
        dot(...p[0],2.2+on,b);dot(...p[80],2.2+on,b);
        const loc=(t*.22+(j+3)*.14)%1;
        if(m<.86)dot(...fn(loc),1.9*(1-m),ink,true);
        if(on)dot(...fn((age*.62)%1),3.1*on,ink,true)
      }
      ring(0,0,18,34,0,b,.8);ring(0,0,24,43,0,a,.6)
    }else if(id===5){
      for(let i=0;i<4;i++){
        const y=35-i*(17+3.5*s(t*.9))*(1-m)-i*(23+4*(1-v))*m+3*m;
        const x=(u-.5)*(i-1.5)*26*m;
        const selected=i===Math.round((1-v)*3);
        slab(x,y,65-i*6,3,selected&&m>.58);dot(x,y,2.3,ink,true);
        if(selected)ring(x,y,23,10,0,ink,m,1.1);
      }
      path([[0,48],[0,-57]],ink,.8,.77);
    }else if(id===6){
      for(let i=0;i<34;i++){
        const f=i/33,x=162*f-81,h=23+67*f+13*s(f*8+t*.66);
        const wave=clamp(1-Math.abs(f-((age*.62)%1.25-.12))*7)*m;
        path([[x,45],[x,45-h]],wave>.4?ink:i<23?a:b,2.6+.85*wave,.32+.26*f+.41*wave);
        dot(x,45-h,1.42+1.42*wave,wave>.5?ink:b,wave>.45);
      }
      const fn=f=>[162*f-81,45-(23+67*f+13*s(f*8+t*.66))];
      path(curve(fn),b,1.3,.9);dot(...fn((t*.18%1)*(1-m)+m*u),3,ink,true);
    }else{
      for(let i=0;i<4;i++){
        const x=-52+i*35;
        ring(x,0,18,51,-.18,a,.85);ring(x,0,14,43,-.18,b,.57);
        for(let j=0;j<12;j++){const rad=j/12*tau;dot(x+c(rad)*18+8*s(rad),s(rad)*50,1,b)}
      }
      if(m){
        const gate=-52+Math.round(3*u)*35;
        const phase=(age%1.65)/1.65, y=(v-.5)*49;
        const x=-111+(111+gate)*smooth(phase*1.7);
        const impact=clamp((phase-.59)/.41);
        ring(gate,0,18,51,-.18,ink,.88*m,1.5);
        path([[-111,y],[x,y]],'#ffc896',1.2,.66*m);
        dot(x,y,3.24*m,'#ffc08a',true);
        if(impact)ring(gate,y,4+impact*17,4+impact*17,0,'#ffd1a9',m*(1-impact),1.6);
      }
      for(let i=0;i<20;i++){
        const x=((t*28+i*43)%192)-96,y=36*s(i*7);
        if((x<-17||i%3)!==0 && (x<19||i%2))dot(x,y,1.8,i%3?b:'#ffba80',true);
      }
    }
  }

  // The trailing list padding is also the gap at the join.
  function measure(){
    if(!reduce.matches){
      const width=list.getBoundingClientRect().width;
      if(!width)return;
      position=period?position/period*width:0;
      period=width;
      railWidth=viewport.clientWidth;
      cardWidth=list.firstElementChild.getBoundingClientRect().width;
      artHeight=canvases[0].getBoundingClientRect().height||1;
    }
    move();
    sync();
  }
  function move(){
    track.style.transform=reduce.matches?'':'translate3d('+-position+'px,0,0)';
  }
  function render(cv,now){
    plot(cv,reduce.matches?2.25:now*.001+Number(cv.dataset.motion)*.67);
  }
  function advance(now){
    const seconds=Math.min(64,Math.max(0,now-last))*.001;
    last=now;
    if(period){
      speed+=((hovering?29:64)-speed)*(1-Math.exp(-seconds/.16));
      position=(position+seconds*speed)%period;
      focusCard(seconds);
      move();
    }
    if(now-painted>=(hovering?28:45)){
      painted=now;
      for(const cv of shown)render(cv,now);
    }
    frame=requestAnimationFrame(advance);
  }
  function sync(){
    cancelAnimationFrame(frame);
    last=performance.now();
    if(reduce.matches){
      for(const cv of shown)render(cv,last);
    }else if(watching&&!document.hidden)frame=requestAnimationFrame(advance);
  }
  const io=new IntersectionObserver(rows=>{
    for(const row of rows){
      if(row.isIntersecting){shown.add(row.target);render(row.target,performance.now())}
      else shown.delete(row.target);
    }
  },{root:viewport,rootMargin:'0px 36px'});
  canvases.forEach(cv=>io.observe(cv));
  new ResizeObserver(measure).observe(list);
  new IntersectionObserver(([row])=>{watching=row.isIntersecting;sync()}).observe(viewport);
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener('change',measure);
  measure();
})();
