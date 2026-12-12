'use strict';

const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');

// A small, static sky chart for the three projects in this chapter.
(function drawProjectStarChart() {
  const canvas = document.querySelector('.project-star-chart');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  ctx.scale(canvas.width / 460, canvas.height / 148);

  const gridInk = ctx.createRadialGradient(273, 72, 16, 273, 72, 206);
  gridInk.addColorStop(0, '#a6aad34f');
  gridInk.addColorStop(.66, '#9aa6d32e');
  gridInk.addColorStop(1, '#9aa6d300');
  ctx.strokeStyle = gridInk;
  ctx.lineWidth = .65;
  ctx.beginPath();
  for (const offset of [-50, -14, 22, 58]) {
    ctx.moveTo(2, 103 + offset);
    ctx.bezierCurveTo(140, 119 + offset, 332, 83 + offset, 458, 9 + offset);
  }
  for (const x of [70, 149, 228, 307, 386]) {
    ctx.moveTo(x - 36, -8);
    ctx.bezierCurveTo(x - 10, 33, x + 7, 90, x + 14, 152);
  }
  ctx.stroke();

  function trace(points) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
  }
  const stars = [
    { x: 98, y: 96, tint: '#accaff', size: 1.9 },
    { x: 252, y: 38, tint: '#faf0db', size: 2.6 },
    { x: 339, y: 85, tint: '#c3b4ff', size: 2.2 },
  ];
  ctx.lineWidth = .85;
  ctx.strokeStyle = '#bbccff99';
  trace([[64,82], [98,96], [158,74], [184,82], [252,38], [285,59], [339,85], [389,56]]);
  ctx.setLineDash([2, 5]);
  ctx.strokeStyle = '#b9b8e24f';
  trace([[98,96], [216,112], [339,85]]);
  ctx.setLineDash([]);

  for (const [x,y,r] of [[64,82,1.4],[158,74,1.4],[184,82,1.65],[285,59,1.4],[389,56,1.6],
       [45,109,.8],[83,40,.8],[119,59,1],[133,112,.8],[196,29,1],[216,112,1.2],
       [227,65,.85],[277,102,.8],[307,30,1],[362,107,.85],[381,32,1],[419,65,.8]]) {
    ctx.fillStyle = r > 1 ? '#cad8fc' : '#afbde8aa';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const {x, y, tint, size} of stars) {
    const radius = size * 7;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, radius);
    halo.addColorStop(0, tint);
    halo.addColorStop(.18, tint + '78');
    halo.addColorStop(.54, tint + '18');
    halo.addColorStop(1, tint + '00');
    ctx.fillStyle = halo;
    ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(x, y-size*4.2);
    ctx.quadraticCurveTo(x+.5, y-.5, x+size*3.3, y);
    ctx.quadraticCurveTo(x+.5, y+.5, x, y+size*4.2);
    ctx.quadraticCurveTo(x-.5, y+.5, x-size*3.3, y);
    ctx.quadraticCurveTo(x-.5, y-.5, x, y-size*4.2);
    ctx.fill();
    ctx.fillStyle = '#fbfaff';
    ctx.beginPath();
    ctx.arc(x, y, size*.72, 0, Math.PI*2);
    ctx.fill();
  }
})();

const homeCometCycle = 7480;
// Delay and duration in milliseconds, then start position and travel in viewport fractions.
// Alternate broad sweeps with short routes in the gutters beside the chapter content.
const homeCometRoutes = [
  [35, 450, .091, .53, -.078, .107],
  [170, 490, .90, .15, -.36, .29],
  [530, 495, .43, .45, -.31, .23],
  [890, 455, 1.006, .37, -.077, .092],
  [1260, 455, .098, .26, -.105, .12],
  [1650, 515, .65, .36, -.40, .27],
  [2030, 490, .84, .12, -.32, .24],
  [2390, 440, .075, .16, -.087, .095],
  [2770, 465, 1.006, .48, -.084, .115],
  [3170, 465, .94, .57, -.36, .25],
  [3520, 480, .49, .28, -.35, .26],
  [3860, 520, 1.006, .69, -.078, .098],
  [4270, 495, .092, .71, -.091, .112],
  [4700, 475, .55, .57, -.41, .27],
  [5055, 470, .88, .39, -.33, .23],
  [5410, 500, .080, .62, -.087, .11],
  [5790, 505, 1.006, .28, -.083, .101],
  [6190, 450, .78, .18, -.37, .20],
  [6540, 500, .56, .59, -.38, .25],
  [6900, 490, 1.007, .18, -.079, .093]
];

for (const field of document.querySelectorAll('[data-ambient]')) {
  const canvas = field.querySelector('[data-sky]');
  const context = canvas.getContext('2d');
  const continuousSky = field.matches('.home-field, .brand-intro');
  const colors = field.dataset.ambient === 'teal'
    ? ['172,247,226', '146,190,255', '255,219,178']
    : ['191,154,255', '141,191,255', '224,229,255'];
  let size;
  let visible = !('IntersectionObserver' in window);
  let frame = 0;
  let lastDraw = -Infinity;
  let clock = 0;
  let lastTick = null;
  const pointer = { x: 0, y: 0, inside: false, strength: 0, pulse: -1000 };

  // Only the long page has depth. The opening and the portrait keep their own sky.
  const longPage=field.matches('.home-field');
  let depth=0,fall=0,shade=[],entryTrail=null,dirty=true;
  const shadeNodes=new Set();
  const orbits=longPage?[...field.querySelectorAll('.orbital-traces')]:[];
  const cinema=longPage&&field.querySelector('#films');
  if(longPage){
    const observeInk=new IntersectionObserver(entries=>{
      for(const row of entries){
        if(row.isIntersecting)shadeNodes.add(row.target);
        else shadeNodes.delete(row.target);
      }
      dirty=true;
    },{rootMargin:'96px'});
    const inkSelectors='.chapter-wordmark,.capability-rail,.capability-description,.capability-overview-title,.career-role,.career-note,.career-work>p,.screening,.contact-invite,.contact-details,.closing-thought,#projects h3,#projects h4,#projects p';
    field.querySelectorAll(inkSelectors).forEach(el=>observeInk.observe(el));
    const arrivals=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting,boundingClientRect:r} of entries){
        if(!isIntersecting||r.top<innerHeight*.32||scrollY<innerHeight*.25||motionPreference.matches)continue;
        if(entryTrail&&clock-entryTrail.time<1450)continue;
        entryTrail={time:clock,heading:target};
      }
    },{rootMargin:'0px 0px -22% 0px',threshold:.15});
    field.querySelectorAll('#capabilities h2,#experience h2,#films h2,#contact h2').forEach(el=>arrivals.observe(el));
    window.addEventListener('scroll',()=>{dirty=true},{passive:true});
    new ResizeObserver(()=>{dirty=true}).observe(field);
  }
  function positionSky(){
    if(!dirty||!longPage)return;
    dirty=false;
    const {width,height}=size;
    const scroll=motionPreference.matches?0:Math.max(0,scrollY);
    depth=Math.min(1,Math.max(0,(scroll/height-.21)*2.1));
    fall=depth*scroll;
    shade=depth?[...shadeNodes].map(el=>el.getBoundingClientRect()):[];
    const offsets=orbits.map(el=>el.parentNode.getBoundingClientRect().top);
    const grid=cinema?.getBoundingClientRect().top;
    if(entryTrail){
      const h=entryTrail.heading.getBoundingClientRect();
      entryTrail.y=(h.top+h.height*.45)/height;
      entryTrail.x=Math.max(.54,Math.min(.82,(h.right+width*.14)/width));
    }
    const offset=y=>Math.max(-1,Math.min(1,.43-y/height))*depth;
    for(const [i,el] of orbits.entries()){
      const t=offset(offsets[i]);
      el.style.translate=(t*(i?18:-18)).toFixed(1)+'px '+(t*44).toFixed(1)+'px';
    }
    if(cinema)cinema.style.setProperty('--grid-shift',(offset(grid)*50).toFixed(1)+'px');
  }
  function openSpace(x,y){
    let nearest=43;
    for(const r of shade){
      const d=Math.max(0,r.left-x,x-r.right,r.top-y,y-r.bottom);
      if(d<nearest)nearest=d;
      if(!nearest)break;
    }
    return 1-depth*.87*(1-nearest/43);
  }

  function locate(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  }

  function wake() {
    if (!frame && visible && !document.hidden && !motionPreference.matches) {
      lastTick = null;
      frame = requestAnimationFrame(animate);
    }
  }

  field.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || motionPreference.matches) return;
    locate(event);
    pointer.inside = true;
    wake();
  }, { passive: true });
  field.addEventListener('pointerdown', event => {
    if (motionPreference.matches) return;
    locate(event);
    pointer.pulse = clock;
    wake();
  }, { passive: true });
  field.addEventListener('pointerleave', () => { pointer.inside = false; });
  field.addEventListener('pointercancel', () => { pointer.inside = false; });

  function fraction(index) {
    const value = Math.sin(index * 128.37 + 26.7) * 43758.5453;
    return value - Math.floor(value);
  }

  const stars = Array.from({ length: 150 }, (_, index) => ({
    x: fraction(index * 7 + 1),
    y: fraction(index * 7 + 2),
    radius: .42 + fraction(index * 7 + 3) * 1.33,
    depth: fraction(index * 7 + 4),
    phase: fraction(index * 7 + 5) * Math.PI * 2,
    color: colors[index % colors.length],
    sparkle: index % 12 === 0
  }));

  function trail(x, y, tx, ty, fade, tint, head) {
    const ray = context.createLinearGradient(tx, ty, x, y);
    ray.addColorStop(0, 'transparent');
    ray.addColorStop(.45, 'rgba(' + tint + ',.35)');
    ray.addColorStop(1, 'rgb(' + head + ')');

    context.save();
    context.globalAlpha = fade;
    context.strokeStyle = ray;
    context.lineWidth = 1.7;
    context.beginPath();
    context.moveTo(tx, ty);
    context.lineTo(x, y);
    context.stroke();
    context.fillStyle = 'rgb(' + head + ')';
    context.shadowColor = 'rgb(' + tint + ')';
    context.shadowBlur = 13;
    context.beginPath();
    context.arc(x, y, 2.2, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function comet(stage, fromX, fromY, dx, dy) {
    if (stage < 0 || stage > 1) return;

    const { width, height } = size;
    const sweep = stage * stage * (3 - 2 * stage);
    const x = (fromX + sweep * dx) * width;
    const y = (fromY + sweep * dy) * height;
    trail(x, y, x - dx * width * .24, y - dy * height * .24, Math.sin(stage * Math.PI), colors[0], '255,240,217');
  }

  function skyGlow(elapsed) {
    const { width, height } = size;
    const x = width * (.5 + .32 * Math.sin(elapsed * .37));
    const y = height * (.55 + .28 * Math.cos(elapsed * .44) - .095*depth*Math.sin(fall/height*1.8));
    const radius = Math.max(width * .54, height * .64);
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, 'rgba(92,115,221,.25)');
    glow.addColorStop(.5, 'rgba(66,158,207,.10)');
    glow.addColorStop(1, 'transparent');
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
  }

  function orbitPoint(progress, right) {
    const { width, height } = size;
    const margin = Math.min(112, width * .055);
    const inset = margin * (.19 + .78 * Math.sin(Math.PI * progress));
    const y = height * (.09 + .86 * progress);
    return { x: right ? width - inset : inset, y: right ? height - y : y };
  }

  function orbitalStreak(time, right) {
    const phase = (time / 4750 + (right ? .55 : .06)) % 1;
    const fade = Math.min(1, phase * 9, (1 - phase) * 9);
    const head = orbitPoint(phase, right);
    const tail = orbitPoint(Math.max(0, phase - .095), right);
    const tint = right ? '114,239,220' : '196,169,255';
    trail(head.x, head.y, tail.x, tail.y, fade * .78, tint, '224,242,255');
  }

  function draw(time) {
    if (!context || !size || !size.width || !size.height) return;
    const { width, height, scale } = size;
    const elapsed = time / 1000;
    const count = width < 580 ? 108 : stars.length;
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    positionSky();
    if (continuousSky) skyGlow(elapsed);
    const free=depth?openSpace(pointer.x,pointer.y):1;
    const pointerLight=pointer.strength*free;
    const range = Math.min(155, width * .24);
    const pulse = (time - pointer.pulse) / 780;
    const near = [];
    if (pointerLight > .025) {
      const glow = context.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, range);
      glow.addColorStop(0, 'rgba(155,215,255,' + .17 * pointerLight + ')');
      glow.addColorStop(.54, 'rgba(134,133,255,' + .085 * pointerLight + ')');
      glow.addColorStop(1, 'transparent');
      context.fillStyle = glow;
      context.fillRect(pointer.x - range, pointer.y - range, range * 2, range * 2);
    }

    for (let index = 0; index < count; index++) {
      const star = stars[index];
      const drift=depth*star.depth*star.depth;
      const x = (star.x*width + time*.008*star.depth + drift*11*Math.sin(fall/height)) % width;
      const y = ((star.y*height + time*.004*star.depth - fall*(.025+.19*drift))%height+height)%height;
      const air=depth?openSpace(x,y):1;
      if (pointerLight>.09&&air>.55) {
        const distance = Math.hypot(x - pointer.x, y - pointer.y);
        if (distance < range) near.push({ x, y, distance });
      }
      const aura = .5 + .5 * Math.sin(elapsed * (1.3 + star.depth) + star.phase);
      const alpha = (.17 + .45 * aura + (continuousSky ? .075 : 0))*air;
      context.fillStyle = 'rgba(' + star.color + ',' + alpha + ')';
      context.beginPath();
      context.arc(x, y, star.radius * (.72 + aura * .28), 0, Math.PI * 2);
      context.fill();

      if (star.sparkle && aura > .44) {
        const reach = star.radius * (1.8 + aura);
        context.strokeStyle = 'rgba(' + star.color + ',' + (alpha * .72) + ')';
        context.lineWidth = .72;
        context.beginPath();
        context.moveTo(x - reach, y);
        context.lineTo(x + reach, y);
        context.moveTo(x, y - reach);
        context.lineTo(x, y + reach);
        context.stroke();
      }
    }
    near.sort((a, b) => a.distance - b.distance);
    const linked = near.slice(0, depth>.35?4:6);
    linked.forEach((star, index) => {
      const strength = (1 - star.distance / range) * pointerLight;
      const previous = linked[index - 1];
      context.strokeStyle = 'rgba(176,214,255,' + (.12 + .6 * strength) * pointerLight + ')';
      context.lineWidth = .9;
      context.beginPath();
      context.moveTo(pointer.x, pointer.y);
      context.lineTo(star.x, star.y);
      if (previous && Math.hypot(previous.x - star.x, previous.y - star.y) < range * .69) {
        context.lineTo(previous.x, previous.y);
      }
      context.stroke();
      context.fillStyle = 'rgba(217,244,255,' + strength + ')';
      context.beginPath();
      context.arc(star.x, star.y, 1.2 + strength * 1.4, 0, Math.PI * 2);
      context.fill();
    });
    if (pulse >= 0 && pulse < 1 && !motionPreference.matches) {
      context.strokeStyle = 'rgba(206,230,255,' + .58 * free * (1 - pulse) ** 2 + ')';
      context.lineWidth = 1.3;
      context.beginPath();
      context.arc(pointer.x, pointer.y, 5 + pulse * 59, 0, Math.PI * 2);
      context.stroke();
    }
    if (time > 0) {
      if (longPage&&depth>.48) {
        if(entryTrail&&time-entryTrail.time<1150&&entryTrail.y!=null){
          const x=entryTrail.x, y=entryTrail.y;
          comet((time-entryTrail.time)/1150,.986,y-.15,x-.986,.15);
        }else{
          comet(((time-1000)%8900)/1280,.054,.15,-.067,.21);
          comet(((time-5320)%8900)/1380,1.007,.62,-.064,.24);
        }
      }else if (continuousSky) {
        const phase = time % homeCometCycle;
        for (const [delay, duration, fromX, fromY, dx, dy] of homeCometRoutes) {
          comet((phase - delay) / duration, fromX, fromY, dx, dy);
        }
        orbitalStreak(time, false);
        orbitalStreak(time, true);
      } else {
        comet(((time - 620) % 7500) / 1140, .52, .025, -.34, .22);
        comet(((time - 2380) % 7500) / 1140, .98, .045, -.25, .3);
      }
    }
  }

  function fit() {
    const scale = Math.min(devicePixelRatio || 1, 1.6);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    size = { width, height, scale };dirty=true;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    draw(motionPreference.matches ? 0 : clock);
  }

  function animate(timestamp) {
    frame = 0;
    if (!visible || document.hidden || motionPreference.matches) return;
    if (lastTick !== null) clock += Math.min(timestamp - lastTick, 80);
    lastTick = timestamp;
    if (timestamp - lastDraw >= 32) {
      lastDraw = timestamp;
      pointer.strength += ((pointer.inside ? 1 : 0) - pointer.strength) * .32;
      draw(clock);
    }
    if (continuousSky || clock < 5000 || pointer.inside || pointer.strength > .025 || clock - pointer.pulse < 790) {
      frame = requestAnimationFrame(animate);
    }
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    const enabled = !document.hidden && !motionPreference.matches;
    lastTick = null;
    if (enabled && visible) frame = requestAnimationFrame(animate);
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(field);
  }
  motionPreference.addEventListener('change', () => {
    pointer.strength = 0;
    pointer.inside = false;
    fit();
    sync();
  });
  document.addEventListener('visibilitychange', sync);

  new ResizeObserver(fit).observe(canvas);
  fit();
  sync();
}

if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (!motionPreference.matches) entry.target.classList.add('has-entered');
      reveal.unobserve(entry.target);
    }
  }, { threshold: .11 });

  document.querySelectorAll('[data-reveal]').forEach(section => reveal.observe(section));
}

const countTargets = document.querySelectorAll('[data-count-up]');
if (countTargets.length && !motionPreference.matches && 'IntersectionObserver' in window) {
  const root = document.documentElement;
  const visible = new Set();
  let remaining = countTargets.length;

  function animateCount(counter) {
    const finalText = counter.textContent;
    const target = Number(finalText.replaceAll(',', ''));
    if (target <= 1) {
      counter.animate([{ opacity: .35 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' });
      return;
    }

    const label = document.createElement('span');
    label.className = 'count-label';
    label.textContent = finalText;
    const current = document.createElement('span');
    current.className = 'count-current';
    current.setAttribute('aria-hidden', 'true');
    current.textContent = '1';
    counter.setAttribute('data-counting', '');
    counter.replaceChildren(label, current);

    const steps = Math.min(target - 1, 40);
    const formatter = finalText.includes(',') ? new Intl.NumberFormat('en-US') : null;
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      if (step === steps || motionPreference.matches) {
        clearInterval(timer);
        counter.textContent = finalText;
        counter.removeAttribute('data-counting');
        return;
      }
      const value = 1 + Math.floor((target - 1) * step / steps);
      current.textContent = formatter ? formatter.format(value) : String(value);
    }, 950 / steps);
  }

  function startVisibleCounts() {
    for (const counter of visible) {
      const block = counter.closest('[data-build]');
      if (root.hasAttribute('data-assembly') && block?.dataset.buildStage !== 'done') continue;
      visible.delete(counter);
      viewObserver.unobserve(counter);
      if (!motionPreference.matches) animateCount(counter);
      remaining -= 1;
      if (remaining === 0) assemblyObserver.disconnect();
    }
  }
  const viewObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= .6) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    startVisibleCounts();
  }, { threshold: .6 });
  const assemblyObserver = new MutationObserver(startVisibleCounts);
  assemblyObserver.observe(root, { attributes: true, attributeFilter: ['data-assembly'] });
  for (const counter of countTargets) {
    const block = counter.closest('[data-build]');
    if (block) assemblyObserver.observe(block, { attributes: true, attributeFilter: ['data-build-stage'] });
    viewObserver.observe(counter);
  }
}

for (const tile of document.querySelectorAll('.project-card, .capability')) {
  const panel = tile.querySelector('[data-spotlight]');
  function light(event) {
    const bounds = tile.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    tile.toggleAttribute('data-lit', true);
    tile.style.setProperty('--light-x', (x * 100).toFixed(1) + '%');
    tile.style.setProperty('--light-y', (y * 100).toFixed(1) + '%');
    if (!panel || motionPreference.matches) return;
    const frame = panel.getBoundingClientRect();
    const spotX = Math.min(1, Math.max(0, (event.clientX - frame.left) / frame.width));
    const spotY = Math.min(1, Math.max(0, (event.clientY - frame.top) / frame.height));
    panel.style.setProperty('--spot-x', spotX * 100 + '%');
    panel.style.setProperty('--spot-y', spotY * 100 + '%');
    panel.style.setProperty('--tilt-x', ((.5 - y) * 14).toFixed(1) + 'deg');
    panel.style.setProperty('--tilt-y', ((x - .5) * 14).toFixed(1) + 'deg');
  }
  function reset() {
    tile.removeAttribute('data-lit');
    if (panel) {
      panel.style.removeProperty('--tilt-x');
      panel.style.removeProperty('--tilt-y');
    }
  }
  tile.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') light(event); }, { passive: true });
  tile.addEventListener('pointerdown', light, { passive: true });
  tile.addEventListener('pointerup', event => { if (event.pointerType === 'touch') reset(); });
  tile.addEventListener('pointerleave', reset);
  tile.addEventListener('pointercancel', reset);
}

const career = document.querySelector('.career-body');
if (career) {
  let fadeWatermark;
  career.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    career.setAttribute('data-watermark-touch', '');
    clearTimeout(fadeWatermark);
    fadeWatermark = setTimeout(() => career.removeAttribute('data-watermark-touch'), 820);
  }, { passive: true });
}
