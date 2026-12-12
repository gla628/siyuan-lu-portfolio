// One lesson system. The parent orbit encodes responsibility, travelling light encodes time.
(() => {
  'use strict';
  const map=document.querySelector('#workflow.orrery');
  if(!map)return;
  const nodes=Object.fromEntries(Array.from(map.querySelectorAll('[data-university-node]'),el=>[el.dataset.universityNode,el]));
  const field=map.querySelector('.university-sky'),canvas=map.querySelector('.university-lines');
  const bg=field.getContext('2d'),c=canvas.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const tau=Math.PI*2,{sin,cos,exp,sqrt,abs,PI}=Math;
  const clamp=t=>Math.min(1,Math.max(0,t)),blend=(a,b,t)=>a+(b-a)*t;
  function ease(t){t=clamp(t);return t*t*(3-2*t)}
  const point=(x,y)=>({x,y});
  const families=[
    {key:'learning',moons:['distill','needs','catalog'],ink:'#c8acff',halo:'#8c61fa'},
    {key:'teaching',moons:['plan','prepare','teach'],ink:'#93dfff',halo:'#338eff'}
  ];
  const sun='#ffe0a2',archive='#b5e9ff';
  const bodies={};
  let mainRing,mobile,w,h,px,S,stars,corona,legs;
  let visible=false,measured=false,raf=0,last=0,clock=0,play=0;
  let hover=null,focus=null,selected=null,lit=null,dirty=true;
  let seed=58342;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function grain(){return random()+random()+random()-1.5}
  const values=Float32Array.from({length:65536},random);
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y);
    const u=ease(x-i),v=ease(y-j),a=i&255,b=(i+1)&255,k=(j&255)<<8,l=((j+1)&255)<<8;
    return blend(blend(values[a+k],values[b+k],u),blend(values[a+l],values[b+l],u),v)
  }
  function cloud(x,y){
    return noise(x,y)*.51+noise(y*2.12,x*2.12)*.26+noise(x*4.7,y*4.7)*.14+noise(y*9.46,x*9.46)*.09
  }
  function sheet(width,height=width){
    const el=document.createElement('canvas');
    el.width=Math.ceil(width);el.height=Math.ceil(height);
    return el;
  }
  function light(ctx,x,y,r,col,alpha){
    if(alpha<=0||r<=0)return;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,col);g.addColorStop(.28,col+'6f');g.addColorStop(.57,col+'21');g.addColorStop(1,col+'00');
    ctx.fillStyle=g;ctx.globalAlpha=clamp(alpha);ctx.fillRect(x-r,y-r,2*r,2*r);ctx.globalAlpha=1;
  }
  function glint(ctx,x,y,r,col,alpha=1){
    light(ctx,x,y,r*2.3,col,.65*alpha);
    ctx.save();ctx.translate(x,y);ctx.globalAlpha=alpha;ctx.fillStyle='#fffefa';
    ctx.beginPath();ctx.moveTo(0,-r);
    for(let i=0;i<4;i++){ctx.quadraticCurveTo(r*.055,-r*.055,r,0);ctx.rotate(PI/2)}
    ctx.fill();ctx.restore();
  }

  // Static sky and interstellar dust are cached independently of the moving bodies.
  function paintField(){
    seed=992461;
    const size=Math.min(1,630/Math.max(w,h)),sky=sheet(w*size,h*size);
    const brush=sky.getContext('2d'),img=brush.createImageData(sky.width,sky.height),data=img.data;
    for(let iy=0,k=0;iy<sky.height;iy++){
      const y=iy/sky.height-.5;
      for(let ix=0;ix<sky.width;ix++,k+=4){
        const x=ix/sky.width-.5;
        const a=(mobile?y:x),b=(mobile?x:y);
        const bend=cloud(a*4.5+12.5,b*2.2+5.43)-.5;
        const dist=b+(mobile?-.28:.35)*a+.112*sin(a*6.9+.2)+bend*.45;
        const t=cloud(a*5+14,b*5+9.6);
        const n=cloud(a*12+76+1.9*t,b*11+3+3.4*bend);
        const g=cloud(a*25+17+4*n,b*21+4+2.5*t);
        const band=1/(1+dist*dist*43);
        const gas=clamp((.37*n+.48*g+.15*t-.32)*3);
        const dust=band*gas*gas*(.43+t*.5);
        const edge=clamp(1.1-(x*x+y*y)*1.25);
        const purple=clamp(.52-1.47*a);
        data[k]=2+edge*(5+9*band+dust*(5+41*purple));
        data[k+1]=6+edge*(6+9*band+dust*(41-20*purple));
        data[k+2]=18+edge*(11+18*band+dust*(95-12*purple));
        data[k+3]=255;
      }
    }
    brush.putImageData(img,0,0);bg.drawImage(sky,0,0,w,h);
    for(const f of families){
      const {x,y,r}=bodies[f.key];
      light(bg,x,y,r*5.2,f.halo,.23);
    }
    const hub=bodies.supervisor;
    light(bg,hub.x,hub.y,hub.r*5.6,'#ff9955',.136);
    stars=[];
    for(let i=0;i<Math.round(w*h/139);i++){
      const x=random()*w,y=random()*h;
      const q=random(),s=(.27+q**10*1.02)*(mobile?.89:1);
      bg.fillStyle=i%9===0?'#ffe5c6':i%3===0?'#9eaaff':'#e0eeff';
      bg.globalAlpha=.065+random()**2*.59;
      bg.fillRect(x,y,s,s);
      if(q>.994 && x>16 && x<w-16 && y>16 && y<h-16){
        bg.globalAlpha=1;
        const r=1.3+random()*(mobile?1.9:3.7);
        stars.push({x,y,r,angle:random()*tau});
        light(bg,x,y,5.5*r,'#90b9ff',.19);
      }
    }
    bg.globalAlpha=1;
    // Finer grains follow the ecliptic, leaving the satellite tracks unambiguous.
    for(let i=0;i<(mobile?3100:8100);i++){
      const a=random()*tau,spread=grain()*(.012+random()*.135);
      const p=orbit(mainRing,a,1+spread);
      bg.fillStyle=i%5===0?'#ffdfaf':'#b8d3ff';
      bg.globalAlpha=(.09+random()*.37)*(.25+.75*abs(sin(a)))*(1-clamp(abs(spread)*8));
      const size=.26+random()**4*.98;
      bg.fillRect(p.x,p.y,size,size);
    }
    bg.globalAlpha=1;
    // Dissolve the sky only. Routes, names and bodies keep their full contrast.
    bg.save();
    bg.globalCompositeOperation='destination-in';
    for(const axis of [0,1]){
      const g=bg.createLinearGradient(0,0,axis?0:w,axis?h:0);
      const extent=axis?(mobile?.19:.27):(mobile?.258:.186);
      for(let i=0;i<=48;i++){
        const t=i/48;
        g.addColorStop(t,'rgba(0,0,0,'+(.94*ease(Math.min(t,1-t)/extent))+')');
      }
      bg.fillStyle=g;bg.fillRect(0,0,w,h);
    }
    bg.restore();
  }

  // Sample a shaded hemisphere. Surface bands bend around the limb and the light
  // direction is calculated from the central star, including on the small moons.
  const spectra=[
    [[12,9,40],[60,37,135],[152,109,247],[220,185,255],[254,242,255]],
    [[2,12,36],[13,57,138],[42,148,231],[123,224,253],[236,249,255]],
    [[11,18,39],[41,55,88],[112,136,181],[198,217,246],[255,245,221]]
  ];
  function globe(body,kind){
    const moon=kind===2;
    const r=Math.max(12,Math.round(body.r*Math.max(1.7,px))),tex=sheet(2*r+2);
    const brush=tex.getContext('2d'),img=brush.createImageData(tex.width,tex.height);
    const arr=img.data,palette=spectra[kind],u=bodies.supervisor;
    const dir=Math.atan2(u.y-body.y,u.x-body.x),lx=cos(dir)*.966,ly=sin(dir)*.966;
    const tilt=kind===0?-.33:kind===1?.28:-.45;
    for(let iy=0,k=0;iy<tex.height;iy++){
      const y=(iy-r-.5)/r;
      for(let ix=0;ix<tex.width;ix++,k+=4){
        const x=(ix-r-.5)/r,d=x*x+y*y;
        if(d>1)continue;
        const z=sqrt(1-d);
        const incidence=x*lx+y*ly+.26*z;
        const fall=ease((incidence+.18)/.65);
        const tx=x*cos(tilt)+y*sin(tilt),ty=y*cos(tilt)-x*sin(tilt);
        const lon=Math.atan2(tx,z),lat=Math.asin(ty)+.135*z;
        const swirl=cloud(lon*2.4+11,lat*4.6+22)-.5;
        const stripe=lat+swirl*.169+.042*sin(lon*3+lat*4);
        const bands=cloud(18+lon*2+swirl,36+stripe*20);
        const details=noise(lon*88+180,lat*147+165)-.5;
        let level;
        if(moon)level=.52+(cloud(x*9+248,y*8+6)-.5)*.98+details*.11;
        else if(kind===0)level=.49+(bands-.5)*.92+.108*sin(stripe*24)+swirl*.35+details*.084;
        else{
          const ocean=cloud(lon*6+33+swirl*4,lat*9+bands*2+15);
          level=.405+(ocean-.45)*1.12+swirl*.6+.52*ease((bands+.32*ocean-.69)*5)+details*.1;
        }
        const diffuse=clamp(incidence);
        const rim=(1-z)**3.8;
        const q=clamp((.19+level*.78)*(.09+.79*sqrt(diffuse)+.20*fall)+.28*rim)*3.999;
        const band=Math.floor(q),f=q-band;
        for(let i=0;i<3;i++){
          const base=blend(palette[band][i],palette[band+1][i],f);
          arr[k+i]=base+rim*(28+182*fall)+diffuse**4*(i===0?23:16);
        }
        arr[k+3]=255*clamp((1-d)*r*.66);
      }
    }
    brush.putImageData(img,0,0);
    return tex;
  }

  // Thermal granulation, prominences and diffraction around the one self-luminous body.
  function makeSun(r){
    const side=Math.round(6.8*r*px),tex=sheet(side),brush=tex.getContext('2d');
    const img=brush.createImageData(side,side),a=img.data,mid=side/2;
    for(let j=0,k=0;j<side;j++){
      const y=(j-mid)/(px*r);
      for(let i=0;i<side;i++,k+=4){
        const x=(i-mid)/(px*r);
        const d=sqrt(x*x+y*y);
        if(d>1.95)continue;
        const hot=cloud(4*x+53,4*y+1);
        const cell=cloud(x*32+hot*2+33,y*32+hot*3+51);
        if(d<1){
          const m=.62*cell+.33*hot+.05*random();
          const heat=clamp(1.58*m+.36*(1-d)-.37*d**6);
          a[k]=255;a[k+1]=153+heat*118;a[k+2]=31+heat**1.6*192;
          a[k+3]=255;
        }else{
          const limb=d-1;
          const streak=noise(x/d*58+4,y/d*58+17);
          a[k]=255;a[k+1]=139+92*cell;a[k+2]=44+69*cell;
          a[k+3]=clamp(exp(-limb*(5+5*streak))*(.47+1.16*hot+.98*(cell-.5)))*239;
        }
      }
    }
    brush.putImageData(img,0,0);
    brush.translate(mid,mid);brush.scale(px,px);
    brush.globalCompositeOperation='lighter';
    for(let i=0;i<2700;i++){
      const b=random()*tau,ray=r*(.03+random()**6*.78);
      const u=r*(.92+random()*.16);
      brush.strokeStyle=i%2?'#ffb94f':'#ffd476';
      brush.globalAlpha=.03+random()*.12;brush.lineWidth=.17+random()*.46;
      brush.beginPath();brush.moveTo(u*cos(b),u*sin(b));
      brush.lineTo((u+ray)*cos(b),(u+ray)*sin(b));brush.stroke();
    }
    for(let i=0;i<124;i++){
      const b=random()*tau,gap=.04+random()*.18;
      const u=r*(1.022+random()**2*.24);
      brush.beginPath();brush.moveTo(cos(b)*r,sin(b)*r);
      brush.quadraticCurveTo(u*cos(b+.035),u*sin(b+.035),r*cos(b+gap),r*sin(b+gap));
      brush.strokeStyle='#ffad5a';brush.lineWidth=.15+random()*.74;brush.globalAlpha=.12+random()*.44;brush.stroke();
    }
    return tex;
  }
  const ellipse=(x,y,a,b,rotation)=>({x,y,a,b,rotation,ca:cos(rotation),sa:sin(rotation)});
  function orbit(o,t,scale=1){
    const x=o.a*cos(t)*scale,y=o.b*sin(t)*scale;
    return point(o.x+o.ca*x-o.sa*y,o.y+o.sa*x+o.ca*y);
  }
  function place(key,p,r,tint,above=false){
    const actor=bodies[key]={...p,r,tint};
    const el=nodes[key];
    el.style.setProperty('--cx',p.x+'px');
    el.style.setProperty('--cy',p.y+'px');
    el.style.setProperty('--radius',r+'px');
    el.toggleAttribute('data-above',above);
    return actor;
  }
  function measure(){
    const width=map.clientWidth,height=map.clientHeight,scale=Math.min(2,devicePixelRatio||1);
    if(!width||!height)return;
    if(measured&&width===w&&height===h&&px===scale&&!dirty)return;
    w=width;h=height;px=scale;dirty=false;
    mobile=matchMedia('(max-width:900px)').matches;
    S=mobile?Math.min(w/355,h/666):Math.min(w/1200,h/570);
    for(const el of [field,canvas]){
      el.width=Math.round(w*px);el.height=Math.round(h*px);el.getContext('2d').setTransform(px,0,0,px,0,0);
    }
    const origin=point(w*.5,mobile?h*.486:h*.46);
    const star=place('supervisor',origin,(mobile?31:48)*S,sun,true);
    mainRing=mobile?ellipse(origin.x,origin.y,h*.278,w*.352,PI/2):
       ellipse(origin.x,origin.y,w*.28,h*.346,-.049);
    for(const [i,f] of families.entries()){
      f.phase=i?0:PI;
      const pos=orbit(mainRing,f.phase);
      const a=place(f.key,pos,(mobile?23.5:37)*S,f.ink);
      a.skin=globe(a,i);
      f.track=mobile?ellipse(a.x,a.y,w*.313,h*.119,-.008):
        ellipse(a.x,a.y,w*.144,h*.216,-.24);
      f.angles=mobile
        ?(i?[-3.81,-1.555,.68]:[-3.56,-1.555,.432])
        :[-3.39,-1.33,i?.855:.66];
      for(const [j,key] of f.moons.entries()){
        const at=orbit(f.track,f.angles[j]);
        const body=place(key,at,(mobile?[7.6,8.4,7.1]:[11.4,13.8,11.8])[j]*S,f.ink,j===1);
        body.skin=globe(body,2);
      }
    }
    const record=mobile?point(w*.802,h*.542):point(w*.5,h*.819);
    place('feishu',record,(mobile?6:8)*S,archive);
    legs=makeLegs();
    paintField();corona=makeSun(star.r);
    measured=true;
    draw();
  }

  function track(o,tint,weight,alpha){
    const path=new Path2D();
    path.ellipse(o.x,o.y,o.a,o.b,o.rotation,0,tau);
    const g=c.createLinearGradient(o.x,o.y-o.b,o.x,o.y+o.b);
    g.addColorStop(0,tint+'94');g.addColorStop(.56,tint+'c7');g.addColorStop(1,tint);
    c.strokeStyle=g;c.globalAlpha=alpha;c.lineWidth=weight;c.stroke(path);
    c.globalAlpha=.085*alpha;c.lineWidth=weight*6;c.stroke(path);c.globalAlpha=1;
  }
  function star(t,energy){
    const {x,y,r}=bodies.supervisor;
    c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
    light(c,0,0,r*4.2,'#ff8732',.36+energy*.18);
    light(c,0,0,r*2.3,'#ef7f23',.32+energy*.1);
    const len=r*(4.28+energy*.76);
    c.save();c.scale(1,.092);
    light(c,0,0,len,'#ffbc63',.4+energy*.1);c.restore();
    c.save();c.scale(1,.009);light(c,0,0,len,'#fff6c9',.8);c.restore();
    c.globalCompositeOperation='source-over';
    c.rotate(t*.029);const a=r*3.4*(1+.014*sin(t*1.7)+energy*.041);
    c.drawImage(corona,-a,-a,2*a,2*a);
    c.globalCompositeOperation='lighter';
    light(c,0,0,r*1.05,'#ffcf8a',.3+energy*.2);
    light(c,0,0,r*1.65,'#ff9569',.22+.055*sin(2*t));c.restore();
  }
  function planet(body,p,energy,isMoon=false){
    const {r,tint,skin}=body,{x,y}=p,rr=r*(1+energy*(isMoon?.127:.039));
    c.save();
    if(energy>.01)light(c,x,y,rr*(isMoon?4:2.65),tint,energy*.48);
    light(c,x,y,rr*1.58,tint,isMoon?.28:.3);
    c.drawImage(skin,x-rr,y-rr,2*rr,2*rr);
    const lightDir=Math.atan2(bodies.supervisor.y-y,bodies.supervisor.x-x);
    c.translate(x,y);c.rotate(lightDir);
    const g=c.createLinearGradient(-rr,0,rr,0);
    g.addColorStop(0,tint+'47');g.addColorStop(.42,tint+'83');
    g.addColorStop(.84,tint);g.addColorStop(1,'#fffef4');
    c.beginPath();c.arc(0,0,rr*.981,0,tau);c.strokeStyle=g;c.lineWidth=isMoon?.81:1.35;
    c.shadowBlur=(isMoon?2:5)*px;c.shadowColor=tint;c.stroke();c.shadowBlur=0;
    if(isMoon&&energy>.015){
      c.beginPath();c.arc(0,0,rr+(2.6+energy*3)*S,0,tau);
      c.lineWidth=1;c.globalAlpha=.92*energy;c.strokeStyle=tint;c.stroke();
      c.globalAlpha=1;
    }
    c.restore();
  }
  // The catalogue is formed once. Further lessons resume from the saved progress.
  const script=[
    ['distill',0],['needs',1370],['catalog',2730],['supervisor',4380],
    ['plan',5850],['prepare',7220],['teach',8640],['feishu',10540]
  ];
  const restart=script[3][1],duration=11960,times=Object.fromEntries(script);
  times.learning=0;times.teaching=times.plan;
  function bezier(a,b,d,e){
    return t=>{
      const v=1-t;
      return point(a.x*v*v*v+3*b.x*v*v*t+3*d.x*v*t*t+e.x*t*t*t,
                   a.y*v*v*v+3*b.y*v*v*t+3*d.y*v*t*t+e.y*t*t*t);
    };
  }

  // Keep a single geometry for both the resting arrow and the moving trail.
  function makeLegs(){
    const legs=[];
    function add(from,to,curve,tint,at=.5,feedback=false){
      const path=new Path2D(),samples=[];
      let total=0;
      for(let i=0;i<=90;i++){
        const p=curve(i/90);
        if(i>0){
          const q=samples[i-1];
          total+=Math.hypot(p.x-q.x,p.y-q.y);path.lineTo(p.x,p.y);
        }else path.moveTo(p.x,p.y);
        samples.push({...p,d:total});
      }
      function sample(t){
        const d=clamp(t)*total;
        let i=1;
        while(i<samples.length-1&&samples[i].d<d)i++;
        const a=samples[i-1],b=samples[i],f=(d-a.d)/(b.d-a.d||1);
        return point(blend(a.x,b.x,f),blend(a.y,b.y,f));
      }
      const tip=sample(at),tail=sample(at-3/total);
      legs.push({from,to,path,sample,total,tint,feedback,tip,angle:Math.atan2(tip.y-tail.y,tip.x-tail.x)});
    }
    for(const f of families){
      for(const i of [0,1]){
        const angle=t=>blend(f.angles[i],f.angles[i+1],t);
        add(f.moons[i],f.moons[i+1],t=>orbit(f.track,angle(t)),f.ink,.52);
      }
    }
    const {catalog:a,supervisor:b,plan:d,teach:e,feishu:z}=bodies;
    const p=(x,y)=>point(x*w,y*h);
    const lilac=families[0].ink,ice=families[1].ink;
    if(!mobile){
      add('catalog','supervisor',bezier(a,p(.39,.57),p(.404,.46),b),lilac,.435);
      add('supervisor','plan',bezier(b,p(.594,.46),p(.604,.598),d),ice,.6);
      // Round the outside of the lesson caption, entering the archive horizontally.
      const outer=point(w*.984,e.y+58*S+12);
      const turn=bezier(e,point(outer.x-17*S,e.y),point(outer.x,e.y+16*S),outer);
      const back=bezier(outer,p(.984,.832),p(.716,.819),z);
      add('teach','feishu',t=>t<.26?turn(t/.26):back((t-.26)/.74),ice,.54);
      add('feishu','supervisor',bezier(z,p(.5,.70),p(.5,.606),b),sun,.42,true);
    }else{
      // Leave the caption area horizontally before bending around the outer edge.
      const east=w*.979;
      const shoulder=point(east,a.y+h*.079);
      const leave=bezier(a,point(east-8*S,a.y),point(east,a.y+12*S),shoulder);
      const arrive=bezier(shoulder,p(.979,.42),p(.759,.453),b);
      add('catalog','supervisor',t=>t<.33?leave(t/.33):arrive((t-.33)/.67),lilac,.49);
      add('supervisor','plan',bezier(b,p(-.08,.504),p(.005,.861),d),ice,.53);
      const elbow=point(east,z.y+h*.084);
      const rise=bezier(e,p(.961,.84),p(.979,.737),elbow);
      const land=bezier(elbow,point(east,z.y+9*S),point(east-6*S,z.y),z);
      add('teach','feishu',t=>t<.67?rise(t/.67):land((t-.67)/.33),ice,.535);
      add('feishu','supervisor',bezier(z,p(.744,.511),p(.64,.49),b),sun,.41,true);
    }
    return legs;
  }
  function paintLeg(leg,key,phase,hit,quiet){
    const {from,to,path,tint,tip,angle,feedback}=leg;
    const active=key===from;
    const emphasis=active||hit===from||hit===to;
    c.save();
    c.strokeStyle=tint;c.lineWidth=emphasis?1.88:1.24;
    c.globalAlpha=emphasis?.99:.78;
    if(feedback)c.setLineDash(mobile?[3,4]:[5,5]);
    c.stroke(path);
    c.setLineDash([]);
    const head=mobile?5.35:Math.max(6.3,8.1*S);
    c.save();c.translate(tip.x,tip.y);c.rotate(angle);
    c.globalAlpha=1;c.lineJoin='round';
    c.fillStyle=emphasis?'#ffffff':tint;
    c.shadowColor=tint;c.shadowBlur=emphasis?7:2;
    c.beginPath();c.moveTo(-head*.8,-head*.56);c.lineTo(head*.63,0);
    c.lineTo(-head*.8,head*.56);c.lineTo(-head*.46,0);c.closePath();c.fill();c.restore();
    c.restore();
    if(quiet||!active)return;
    const u=clamp((phase-.28)/.72),t=.44*u+.56*ease(u);
    if(t===0||t===1)return;
    const {sample,total}=leg;
    const start=Math.max(0,t-Math.min(.42,96*S/total));
    const a=sample(start),b=sample(t);
    const light=c.createLinearGradient(a.x,a.y,b.x,b.y);
    light.addColorStop(0,tint+'00');light.addColorStop(.72,tint);light.addColorStop(1,'#fff');
    c.save();c.strokeStyle=light;c.shadowColor=tint;c.shadowBlur=8*px;
    c.lineWidth=mobile?2.1:2.7;c.beginPath();
    for(let i=0;i<=21;i++){const q=sample(blend(start,t,i/21));if(i)c.lineTo(q.x,q.y);else c.moveTo(q.x,q.y)}
    c.stroke();c.restore();
    glint(c,b.x,b.y,8*S,tint,clamp(5*sin(PI*t)));
  }

  function draw(){
    if(!measured)return;
    const quiet=reduce.matches,t=quiet?0:clock/1000;
    const hit=hover||focus||selected;
    const idx=script.findLastIndex(pair=>pair[1]<=play);
    const key=quiet?hit:script[idx][0],span=(script[idx+1]?.[1]||duration)-script[idx][1];
    const phase=(play-script[idx][1])/span;
    if(lit!==key){
      lit=key;
      for(const [id,el] of Object.entries(nodes)){
        el.toggleAttribute('data-current',id===lit);
        if(id===lit)el.setAttribute('aria-current','step');
        else el.removeAttribute('aria-current');
      }
    }
    const power=id=>Math.max(hit===id?1:0,key===id?.68+.32*sin(phase*PI):0);
    c.clearRect(0,0,w,h);c.lineCap='round';
    for(const z of stars)glint(c,z.x,z.y,z.r,'#cadfff',.47+.31*sin(z.angle+t*.88));
    const position={supervisor:bodies.supervisor,feishu:bodies.feishu};
    // Only the numbered route carries an arrow and travelling light.
    track(mainRing,'#b7c7ff',.82,.186);
    for(const f of families){
      const host=position[f.key]=orbit(mainRing,f.phase+(quiet?0:.01*sin(t*.24)));
      const ring={...f.track,x:host.x,y:host.y};
      track(f.track,f.ink,.88,[f.key,...f.moons].includes(hit)?.53:.26);
      for(const [i,id] of f.moons.entries()){
        position[id]=orbit(ring,f.angles[i]+(quiet?0:.016*sin(t*.29)));
      }
    }
    for(const leg of legs)paintLeg(leg,key,phase,hit,quiet);
    star(t,power('supervisor'));
    for(const f of families){
      const highlight=f.moons.includes(key)||f.moons.includes(hit);
      planet(bodies[f.key],position[f.key],Math.max(power(f.key),highlight?.52:.05));
      for(const id of f.moons)planet(bodies[id],position[id],Math.max(power(id),hit===f.key?.62:0),true);
    }
    const record=bodies.feishu;
    glint(c,record.x,record.y,record.r*(1.12+power('feishu')*.72),archive,1);
  }

  function pick(){
    const key=hover||focus||selected;
    for(const [id,el] of Object.entries(nodes))el.toggleAttribute('data-university-active',key===id);
    draw();
  }
  for(const [key,el] of Object.entries(nodes)){
    el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=key;pick()}});
    el.addEventListener('pointerleave',()=>{if(hover===key){hover=null;pick()}});
    el.addEventListener('focus',()=>{if(el.matches(':focus-visible')){focus=key;hover=null;pick()}});
    el.addEventListener('blur',()=>{if(focus===key){focus=null;pick()}});
    el.addEventListener('click',()=>{
      play=times[key];last=0;
      selected=reduce.matches?key:null;
      pick();
      document.dispatchEvent(new CustomEvent('portfolio-cue',{detail:'choose'}));
    });
  }
  function tick(time){
    raf=0;
    if(!visible||document.hidden||reduce.matches)return;
    if(!last||time-last>=32){
      const step=last?Math.min(100,time-last):0;
      play+=step;clock+=step;last=time;
      if(play>=duration){
        play=restart+play-duration;
        map.dataset.universityMode='done';
      }
      draw();
    }
    raf=requestAnimationFrame(tick);
  }
  function sync(){
    cancelAnimationFrame(raf);raf=0;last=0;
    if(!visible||document.hidden)return;
    measure();
    if(reduce.matches)map.dataset.universityMode='done';
    else if(map.dataset.universityMode==='ready')map.dataset.universityMode='playing';
    draw();
    if(!reduce.matches)raf=requestAnimationFrame(tick);
  }
  new IntersectionObserver(entries=>{
    visible=entries.at(-1).isIntersecting;
    sync();
  },{rootMargin:'50px 0px'}).observe(map);
  new ResizeObserver(()=>{
    if(!visible){dirty=true;return}
    measure();
  }).observe(map);
  document.addEventListener('visibilitychange',sync);
  reduce.addEventListener('change',()=>{selected=null;pick();sync()});
})();
