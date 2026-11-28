(() => {
  'use strict';

  const figure = document.querySelector('[data-portrait]');
  if (!figure) return;
  const stage = figure.querySelector('.portrait-stage');
  const engraving = figure.querySelector('.engraved-lines');
  const lettering = figure.querySelector('.code-lines');
  const portrait = figure.querySelector('.portrait-shift');
  const picks = [...figure.querySelectorAll('[data-portrait-pick]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const seen = new Set();
  const limit = (x, min, max) => Math.max(min, Math.min(max, x));
  let target = 50;
  let shown = 50;
  let resting = 50;
  let previous = 0;
  let frame = 0;
  let travel = 16;
  let gesture = null;
  let role = 'balanced';
  let typing;
  let typingTimer;

  function paperContext(canvas, width, height, scale) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(scale, 0, 0, scale, 0, 0);
    return ctx;
  }
  function drawEtching(ctx, w, h, compact) {
    const start = compact ? -.18 : .055;
    const end = compact ? .38 : .462;
    const inks = ['#b29bd4', '#cf9a85', '#f0a670'];
    ctx.lineCap = 'round';
    for (let i=0; i<21; i++) {
      const u=(i-10)/10;
      const accent = i===4 || i===11 || i===16;
      const ink=accent ? inks[2] : inks[i % 2];
      const wash=ctx.createLinearGradient(start*w,0,end*w,0);
      wash.addColorStop(0, ink+'00');
      wash.addColorStop(.25, ink+(accent?'77':'44'));
      wash.addColorStop(.67, ink+(accent?'cf':'75'));
      wash.addColorStop(1, ink+'1c');
      ctx.strokeStyle = wash;
      ctx.lineWidth = (accent?1.2:.7)*(compact?.78:1);
      ctx.beginPath();
      ctx.moveTo((start+u*.026)*w, (.927+u*.057)*h);
      ctx.bezierCurveTo((start+.129+u*.012)*w,(.711+u*.09)*h, (.233+u*.038)*w,(1.005+u*.026)*h, (.302+u*.016)*w,(.849+u*.043)*h);
      ctx.bezierCurveTo((.337+u*.012)*w,(.757+u*.045)*h, (.394+u*.017)*w,(.685+u*.033)*h, (end+u*.021)*w,(.729+u*.026)*h);
      ctx.stroke();
    }
  }
  function drawLettering(ctx, w, h, compact) {
    const lines = [
      ['SELECT x, y', .640, .655, 13],
      ['FROM frame', .688, .704, 18],
      ['WHERE alpha > 0', .652, .755, 14],
      ['ORDER BY depth;', .702, .812, 17],
      ['return point;', .646, .867, 12]
    ];
    for(const [line,x,y,size] of lines) {
      const left = compact ? .78*w+(x-.65)*w : x*w;
      const fontSize = size*(compact?.60:limit(w/1090,.73,1.03));
      ctx.font='500 '+fontSize.toFixed(1)+'px "Geist Mono",Menlo,monospace';
      const right=left+ctx.measureText(line).width;
      const silver=ctx.createLinearGradient(left,0,right,0);
      silver.addColorStop(0,'#c8d8eeae');
      silver.addColorStop(.47,'#b4c9e37c');
      silver.addColorStop(1,'#abc0db19');
      ctx.fillStyle=silver;
      ctx.fillText(line,left,h*y);
    }
  }
  function stopTyping() {
    clearTimeout(typingTimer);
    typing?.removeAttribute('data-typing');
    typing = undefined;
  }

  function startTyping() {
    if (role === 'balanced' || seen.has(role) || reduced.matches || document.hidden) return;
    const button = picks.find(pick => pick.dataset.portraitPick === role);
    const title = button.querySelector('.role-title');
    if (root.hasAttribute('data-assembly') && title.dataset.buildStage !== 'done') return;
    seen.add(role);
    typing = title;
    typing.setAttribute('data-typing', '');
    typingTimer = setTimeout(stopTyping, 2320);
  }

  function setRole(next) {
    stopTyping();
    role = next;
    figure.dataset.role = role;
    for (const pick of picks) pick.setAttribute('aria-pressed', String(pick.dataset.portraitPick === role));
    startTyping();
  }

  function paint(value) {
    const bias = (value - 50) / 50;
    const left = Math.max(0, -bias);
    const right = Math.max(0, bias);
    const set = (element, key, v) => element.style.setProperty('--' + key, v);
    set(stage, 'portrait-cut', limit(49.1 - 55 * bias, 0, 100).toFixed(3) + '%');
    set(stage, 'print-shift', (-bias * travel).toFixed(2) + 'px');
    set(stage, 'engraving-shift', (-bias * travel * .55).toFixed(2) + 'px');
    set(stage, 'glyph-shift', (-bias * travel * .35).toFixed(2) + 'px');
    set(stage, 'teacher-lines', (.64 + left * .36 - right * .57).toFixed(3));
    set(stage, 'developer-lines', (.64 + right * .36 - left * .57).toFixed(3));
    set(figure, 'professor-emphasis', ((1 - bias) / 2).toFixed(3));
    set(figure, 'coder-emphasis', ((1 + bias) / 2).toFixed(3));

    // Follow the visible seam. Separate enter and leave thresholds avoid flicker at center.
    let next = 'balanced';
    if (value <= (role === 'professor' ? 44 : 33)) next = 'professor';
    if (value >= (role === 'coder' ? 56 : 67)) next = 'coder';
    if (next !== role) setRole(next);
  }

  function measure() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    travel = Math.min(19, portrait.offsetWidth * .034);
    const scale = Math.min(devicePixelRatio || 1, 1.8);
    const copper = paperContext(engraving, width, height, scale);
    const silver = paperContext(lettering, width, height, scale);
    if (copper) drawEtching(copper, width, height, width < 665);
    if (silver) drawLettering(silver, width, height, width < 665);
    paint(shown);
  }

  function advance(now) {
    shown += (target - shown) * (1 - Math.exp(-Math.min(72, now - previous) / 105));
    previous = now;
    if (Math.abs(target - shown) < .08) shown = target;
    paint(shown);
    frame = shown === target ? 0 : requestAnimationFrame(advance);
  }

  function select(next, immediate = false) {
    target = limit(next, 0, 100);
    const position = Math.round(target);
    stage.setAttribute('aria-valuenow', String(position));
    stage.setAttribute('aria-valuetext', position === 50 ? 'Professor 与 Coder 各半' :
      position <= 33 ? 'Professor，把经验编成课程' :
      position >= 67 ? 'Coder，把流程写成系统' : '双面肖像');
    if (immediate || reduced.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      shown = target;
      paint(shown);
    } else if (!frame && target !== shown) {
      previous = performance.now();
      frame = requestAnimationFrame(advance);
    }
  }

  function commit(next) {
    resting = limit(next, 0, 100);
    select(resting);
  }

  function positionAt(x) {
    const { left, width } = stage.getBoundingClientRect();
    const offset = x - (left + width / 2);
    const centerMargin = 8;
    const outsideCenter = Math.sign(offset) * Math.max(0, Math.abs(offset) - centerMargin);
    const halfSweep = Math.max(1, portrait.offsetWidth * .2 - centerMargin);
    return limit(50 + outsideCenter / halfSweep * 50, 0, 100);
  }

  function swipePosition(x) {
    return gesture.start + (x - gesture.x) * 100 / gesture.sweep;
  }

  figure.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || window.getSelection()?.type === 'Range' || event.buttons) return;
    const pick = event.target.closest('.portrait-role')?.querySelector('.role-select');
    select(pick ? (pick.dataset.portraitPick === 'professor' ? 0 : 100) : positionAt(event.clientX));
  });
  figure.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') select(resting);
  });

  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary) return;
    gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY, axis: null,
      start: target, sweep: limit(portrait.offsetWidth * .28, 72, 112)
    };
  });
  stage.addEventListener('pointermove', event => {
    if (event.pointerType !== 'touch' || gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 8) {
      gesture.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (gesture.axis === 'x') stage.setPointerCapture(event.pointerId);
    }
    if (gesture.axis === 'x') select(swipePosition(event.clientX), true);
  });
  stage.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    if (gesture.axis === 'x') commit(swipePosition(event.clientX));
    else if (!gesture.axis) commit(positionAt(event.clientX));
    gesture = null;
  });
  stage.addEventListener('pointercancel', () => { gesture = null; select(resting); });
  stage.addEventListener('keydown', event => {
    const steps = { ArrowLeft: target - 25, ArrowDown: target - 25, ArrowRight: target + 25, ArrowUp: target + 25, Home: 0, End: 100, Escape: 50 };
    if (!Object.hasOwn(steps, event.key)) return;
    event.preventDefault();
    commit(steps[event.key]);
  });

  for (const pick of picks) {
    pick.disabled = false;
    pick.addEventListener('click', () => {
      const side = pick.dataset.portraitPick === 'professor' ? 0 : 100;
      commit(resting === side ? 50 : side);
    });
  }
  stage.setAttribute('role', 'slider');
  stage.setAttribute('tabindex', '0');
  stage.setAttribute('aria-valuemin', '0');
  stage.setAttribute('aria-valuemax', '100');
  select(50);
  figure.setAttribute('data-portrait-ready', '');

  reduced.addEventListener('change', () => { stopTyping(); select(target); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopTyping(); });
  document.addEventListener('assemblyfallback', startTyping);
  for (const title of figure.querySelectorAll('.role-title')) title.addEventListener('assemblyreveal', startTyping);
  new ResizeObserver(measure).observe(stage);
  document.fonts.ready.then(measure);
  measure();
})();
