(function assemblePortfolio() {
  'use strict';

  const root = document.documentElement;
  if (root.dataset.brandEntry && root.dataset.brandEntry !== 'entered') {
    document.addEventListener('portfolio-entered', assemblePortfolio, { once: true });
    return;
  }
  const layer = document.querySelector('[data-opening-layer]');
  const canvas = layer?.querySelector('canvas');
  const ink = canvas?.getContext('2d');
  const header = document.querySelector('.home-header');
  const chapters = document.querySelector('.night-continuum');
  if (!ink || !header || !chapters || typeof claimAssembly !== 'function') return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dialog = document.querySelector('.capture-dialog');
  const player = document.querySelector('#film-player');
  const filmFigure = player?.closest('.film-player');
  const marquee = document.querySelector('.capability-rail');
  const researchStage = document.querySelector('.research-diagram-stage');
  const jobs = [...document.querySelectorAll('[data-build]')].map(element => ({ element, kind: element.dataset.build }));
  const byElement = new Map(jobs.map(job => [job.element, job]));
  const firstFilm = document.querySelector('.film-options > .film-option');
  const firstCard = byElement.get(firstFilm);
  const firstParts = jobs.filter(({ element }) => firstFilm?.contains(element));
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;
  const crew = ['#cbb1ff', '#79c9ff', '#7decc0', '#ffca81', '#ffa7ce', '#9caeff', '#8deef6', '#ffad94'].map((color, index) => {
    const cursor = document.createElement('span');
    cursor.className = 'opening-cursor';
    cursor.style.setProperty('--cursor-color', color);
    return { cursor, color, index, opacity: 0, guideCount: 0 };
  });
  const nav = [...header.querySelectorAll('nav a')];
  const guideTargets = [
    header.querySelector('.brand'), ...nav,
    ...document.querySelectorAll('.hero-name, .hero-role-name, .hero-role-english, .role-label, .role-title, .portrait-proof, #capabilities-title')
  ];

  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const unit = n => clamp(n, 0, 1);
  const ease = n => n * n * (3 - 2 * n);
  const mix = (a, b, by) => a + (b - a) * by;
  const near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  let frame = 0;
  let previous;
  let started = performance.now();
  let scroll = window.scrollY;
  let lastScroll = started;
  let velocity = 0;
  let dirty = true;
  let initial = false;
  let enabled = true;
  let candidates = [];
  let view;
  let viewportWidth = root.clientWidth;
  let viewportHeight = innerHeight;

  const launchDelays = new Map([
    ['.brand-name', 0], ['.brand-english', 280], ['.site-sound', 180],
    ['.hero-name', 55], ['.hero-role-name', 640], ['.hero-role-english', 940],
    ['.portrait-proof', 1080], ['.professor-role .role-label', 1660], ['.coder-role .role-label', 1870],
    ['.professor-role .role-subtitle', 2050], ['.coder-role .role-subtitle', 2190],
    ['.professor-role .role-title', 2500], ['.coder-role .role-title', 2730],
    ['#professor-evidence', 2880], ['#coder-evidence', 3090],
    ['.marginalia', 880], ['#capabilities-title', 1160], ['#capabilities .spectrum-rule', 1280],
    ['.capability-overview-title', 1200], ['.capability-rail', 1420]
  ]);
  for (const [selector, delay] of launchDelays) {
    for (const element of document.querySelectorAll(selector)) byElement.get(element).delay = delay;
  }
  nav.forEach((link, index) => {
    [...link.querySelectorAll('[data-build]')].forEach((element, part) => {
      byElement.get(element).delay = [0, 70, 170, 270, 375][index] + [0, 25, 85][part];
    });
  });
  for (const job of jobs) {
    job.header = header.contains(job.element);
    job.node = job.element.closest('.process-node');
    job.onRail = job.element !== marquee && marquee?.contains(job.element);
    job.sheetLabel = job.element.matches('.research-sheet-label');
    job.typewriter = job.element.hasAttribute('data-signature-typewriter');
    job.parent = byElement.get(job.element.parentElement?.closest('[data-build="panel"], [data-build="copy"]'));
  }

  function complete(job, placed = false) {
    if (job.done) return;
    job.done = true;
    job.element.dataset.buildStage = 'done';
    job.element.style.removeProperty('--build-mask');
    if (placed) document.dispatchEvent(new CustomEvent('portfolio-cue', { detail: 'assemble' }));
    dirty = true;
  }

  function finishIntro() {
    if (!initial) return;
    initial = false;
    root.removeAttribute('data-opening-active');
    root.setAttribute('data-opening-played', '');
  }

  function readBranch(element) {
    if (!element) return;
    for (const job of jobs) {
      if (element.contains(job.element) || job.element.contains(element)) complete(job);
    }
    if (initial && header.contains(element)) {
      for (const job of jobs) if (job.header || job.element.closest('.hero-identity')) complete(job);
      finishIntro();
    }
  }

  function measureText(element, box) {
    const rows = [];
    const glyphs = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.data.trim() || node.parentElement.closest('.visually-hidden')) continue;
      const segments = segmenter ? segmenter.segment(node.data) : Array.from(node.data, segment => ({ segment }));
      let offset = 0;
      for (const { segment } of segments) {
        range.setStart(node, offset);
        offset += segment.length;
        range.setEnd(node, offset);
        const rect = range.getClientRects()[0];
        if (!rect || rect.width < .4 || rect.height < 1) continue;
        const x = rect.left - box.left;
        const y = rect.top - box.top;
        const center = y + rect.height / 2;
        let row = rows.at(-1);
        if (!row || Math.abs(row.center - center) > Math.max(5, Math.min(11, rect.height * .32))) {
          row = { left: x, right: x + rect.width, top: y, bottom: y + rect.height, center };
          rows.push(row);
        } else {
          row.left = Math.min(row.left, x);
          row.right = Math.max(row.right, x + rect.width);
          row.top = Math.min(row.top, y);
          row.bottom = Math.max(row.bottom, y + rect.height);
        }
        glyphs.push({ row: rows.length - 1, x: x + rect.width, y, height: rect.height });
      }
    }
    rows.forEach((row, index) => {
      row.from = index ? Math.max(0, (rows[index - 1].bottom + row.top) / 2) : Math.max(0, row.top - 2);
      row.to = index + 1 < rows.length ? (row.bottom + rows[index + 1].top) / 2 : Math.min(box.height, row.bottom + 2);
    });
    return { rows, glyphs };
  }

  function rectMask(x, y, width, height) {
    return `linear-gradient(#000, #000) ${x.toFixed(2)}px ${y.toFixed(2)}px / ${Math.max(0, width).toFixed(2)}px ${Math.max(0, height).toFixed(2)}px no-repeat`;
  }

  function displayText(job, count) {
    const { element, text, rect } = job;
    const glyph = text.glyphs[count - 1];
    if (count === job.count || !glyph) return;
    const line = text.rows[glyph.row];
    const { maskScaleX = 1, maskScaleY = 1 } = text;
    const masks = text.rows.slice(0, glyph.row).map(row =>
      rectMask(0, row.from * maskScaleY, rect.width * maskScaleX, (row.to - row.from) * maskScaleY));
    masks.push(rectMask(0, line.from * maskScaleY, glyph.x * maskScaleX, (line.to - line.from) * maskScaleY));
    element.style.setProperty('--build-mask', masks.join(', '));
    element.dataset.buildChars = String(count);
    job.count = count;
  }

  function bounds(job) {
    const { rect, text } = job;
    const rows = text?.rows;
    const left = rows?.length ? rect.left + Math.min(...rows.map(row => row.left)) : rect.left;
    const right = rows?.length ? rect.left + Math.max(...rows.map(row => row.right)) : rect.right;
    const minX = Math.max(2, job.onRail ? view.rail.left : 2);
    const maxX = Math.min(view.width - 2, job.onRail ? view.rail.right : view.width - 2);
    const minY = job.header ? 1 : view.top;
    return {
      left: clamp(left - 3, minX, maxX - 5), right: clamp(right + 3, minX + 5, maxX),
      top: clamp(rect.top - 3, minY, view.height - 7),
      bottom: clamp(rect.bottom + 3, minY + 4, view.height - 2)
    };
  }

  function discover() {
    view = {
      width: root.clientWidth, height: innerHeight,
      top: header.getBoundingClientRect().bottom + 3, ratio: Math.min(devicePixelRatio || 1, 1.5),
      rail: marquee?.getBoundingClientRect()
    };
    candidates = [];
    for (const job of jobs) {
      if (job.done) continue;
      job.rect = job.element.getBoundingClientRect();
      const { width, height, top, bottom, left, right } = job.rect;
      const floor = job.header ? 0 : view.top;
      const overlap = Math.min(bottom, view.height) - Math.max(top, floor);
      const insetLeft = job.onRail ? Math.max(0, view.rail.left) : 0;
      const insetRight = job.onRail ? Math.min(view.width, view.rail.right) : view.width;
      const seenWidth = Math.min(right, insetRight) - Math.max(left, insetLeft);
      job.visible = width > 2 && height > 1 && seenWidth >= Math.min(30, width * .42) &&
        overlap >= Math.min(job.assigned ? 10 : 36, height * .55) && !job.node?.disabled;
      if (!job.visible) continue;
      const style = getComputedStyle(job.element);
      job.visible = style.visibility === 'visible' && (!job.sheetLabel || Number(style.opacity) > .16);
      if (!job.visible) continue;
      if (job.kind === 'image' && !job.element.naturalWidth) {
        if (job.element.complete) complete(job);
        continue;
      }
      candidates.push(job);
    }
    candidates.sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
    dirty = false;
  }

  function tool(actor, name) {
    if (actor.cursor.dataset.tool !== name) actor.cursor.dataset.tool = name;
    if (actor.job && actor.job.element.dataset.buildStage !== name) actor.job.element.dataset.buildStage = name;
  }

  function boxLine(box, progress, color, alpha) {
    const { left, top, right, bottom } = box;
    const width = Math.max(1, right - left);
    const height = Math.max(1, bottom - top);
    const run = 2 * (width + height) * unit(progress);
    const points = [[left, top], [right, top], [right, bottom], [left, bottom], [left, top]];
    ink.strokeStyle = color;
    ink.globalAlpha = alpha;
    ink.lineWidth = progress < 1 ? 1.65 : 1.15;
    ink.beginPath();
    ink.moveTo(left, top);
    let rest = run;
    let point = { x: left, y: top };
    for (let i = 1; i < points.length; i++) {
      const length = i % 2 ? width : height;
      const n = unit(rest / length);
      point = { x: mix(points[i - 1][0], points[i][0], n), y: mix(points[i - 1][1], points[i][1], n) };
      ink.lineTo(point.x, point.y);
      rest -= length;
      if (rest <= 0) break;
    }
    ink.shadowColor = color;
    ink.shadowBlur = progress < 1 ? 7 : 0;
    ink.stroke();
    ink.shadowBlur = 0;
    return point;
  }

  function handle(x, y, color) {
    ink.globalAlpha = .8;
    ink.strokeStyle = color;
    ink.strokeRect(x - 2.5, y - 2.5, 5, 5);
  }

  function placementEdge(box, point, color, progress) {
    ink.strokeStyle = color;
    ink.shadowColor = color;
    ink.shadowBlur = 9;
    ink.lineWidth = 1.6;
    ink.globalAlpha = .92 * (1 - unit((progress - .78) / .22));
    ink.beginPath();
    ink.moveTo(point.x, box.top);
    ink.lineTo(point.x, point.y);
    ink.lineTo(box.left, point.y);
    ink.stroke();
    ink.shadowBlur = 0;
  }

  function align(actor, now) {
    // A free cursor checks the edges of real elements while the rest of the crew builds.
    if (!actor.guide || now - actor.guide.began >= 735 + actor.index * 24) {
      const visible = guideTargets.filter(element => {
        const rect = element.getBoundingClientRect();
        return header.contains(element) || rect.bottom > view.top + 12 && rect.top < view.height - 25;
      });
      const element = visible[(actor.index + actor.guideCount++ * 3) % visible.length];
      actor.guide = { element, began: now, from: actor.point };
    }
    const { element, began, from } = actor.guide;
    const rect = element.getBoundingClientRect();
    const floor = header.contains(element) ? 10 : view.top + 10;
    const x = clamp(rect.left + Math.min(rect.width * (.23 + (actor.index % 3) * .19), 125), 10, view.width - 75);
    const y = clamp(rect.bottom + 8 + (actor.index % 2) * 6, floor, view.height - 19);
    const elapsed = now - began;
    if (elapsed < 168) {
      tool(actor, 'approach');
      const fraction = ease(elapsed / 168);
      return { x: mix(from?.x ?? x + 18, x, fraction), y: mix(from?.y ?? y - 15, y, fraction) };
    }
    tool(actor, 'align');
    const fraction = ease(unit((elapsed - 169) / 264));
    const finish = x + Math.min(55, rect.width * .46) * fraction;
    ink.save();
    ink.globalAlpha = .32;
    ink.lineWidth = 1;
    ink.strokeStyle = actor.color;
    ink.setLineDash([4, 4]);
    ink.beginPath();
    ink.moveTo(x, y - 10);
    ink.lineTo(x, y);
    ink.lineTo(finish, y);
    ink.stroke();
    ink.restore();
    return { x: finish, y };
  }

  function release(actor) {
    if (actor.job) actor.job.assigned = false;
    actor.job = null;
    actor.replica?.remove();
    actor.replica = null;
  }

  function duplicate(actor, amount) {
    if (!actor.replica) {
      const copy = firstFilm.cloneNode(true);
      copy.removeAttribute('id');
      copy.removeAttribute('data-film');
      copy.removeAttribute('aria-controls');
      copy.removeAttribute('data-source');
      for (const part of [copy, ...copy.querySelectorAll('[data-build]')]) {
        for (const name of ['data-build', 'data-build-stage', 'data-build-chars', 'data-build-progress']) part.removeAttribute(name);
      }
      copy.classList.add('opening-replica');
      copy.inert = true;
      copy.tabIndex = -1;
      copy.style.setProperty('--cursor-color', actor.color);
      actor.replica = copy;
      layer.insertBefore(copy, crew[0].cursor);
    }
    const source = firstFilm.getBoundingClientRect();
    const target = actor.job.rect;
    const fraction = ease(amount);
    const x = mix(source.left, target.left, fraction);
    const y = mix(source.top, target.top, fraction);
    const sx = mix(1, target.width / source.width, fraction);
    const sy = mix(1, target.height / source.height, fraction);
    const style = actor.replica.style;
    style.width = source.width + 'px';
    style.height = source.height + 'px';
    style.transform = `translate3d(${x}px, ${y}px, 0) scale(${sx}, ${sy})`;
    style.opacity = String(1 - unit((amount - .77) / .23));
    return { x: x + source.width * sx * .54, y: y + source.height * sy * .58 };
  }

  function choose(actor, available, now) {
    let best = Infinity;
    let selected;
    const sourceHere = firstCard && firstCard.element.getBoundingClientRect();
    for (const [index, job] of available.entries()) {
      if (job.assigned || job.done || job.parent && !job.parent.done) continue;
      if (initial && now - started < (job.delay ?? 0)) continue;
      const canCopy = job.kind === 'copy' && sourceHere && sourceHere.bottom > view.top + 12 && sourceHere.top < view.height - 12;
      if (canCopy && !firstParts.every(part => part.done)) continue;
      const point = { x: job.rect.left, y: job.rect.top };
      const distance = actor.point ? near(actor.point, point) : 0;
      const launchPriority = initial && job.delay !== undefined ? 48 : 0;
      const score = index * 5 + distance * .14 - launchPriority - (job.node ? 45 : 0) - (canCopy ? 65 : 0);
      if (score < best) {
        best = score;
        selected = job;
        job.copy = canCopy;
      }
    }
    return selected;
  }

  function take(actor, job) {
    const { rect, element, node } = job;
    if (job.kind === 'text') {
      job.text = measureText(element, rect);
      if (!job.text.glyphs.length) {
        complete(job);
        return;
      }
      if (job.onRail) {
        job.text.maskScaleX = element.offsetWidth / rect.width;
        job.text.maskScaleY = element.offsetHeight / rect.height;
      }
      element.dataset.buildChars = '0';
      job.count = undefined;
    }
    actor.job = job;
    actor.guide = null;
    job.assigned = true;
    const box = bounds(job);
    const start = job.copy ? { x: firstCard.element.getBoundingClientRect().left, y: firstCard.element.getBoundingClientRect().top } : { x: box.left, y: box.top };
    actor.origin = actor.point ?? { x: clamp(start.x + 45, 5, view.width - 24), y: clamp(start.y + 47, 4, view.height - 24) };
    actor.travel = clamp(100 + near(actor.origin, start) * .095, 104, 242);
    actor.outline = job.copy ? 110 : job.kind === 'text' ? (node ? 100 : 178) : (node ? 240 : 355);
    actor.work = job.kind === 'text'
      ? clamp(job.text.glyphs.length * (node ? 7 : 11), node ? 122 : 190, node ? 370 : 940)
      : ['image', 'poster'].includes(job.kind) ? 495 : (node ? 250 : 405);
    if (job.typewriter) actor.work = clamp(job.text.glyphs.length * 55, 1200, 2700);
    actor.time = 0;
    tool(actor, 'approach');
  }

  function draw(actor) {
    const { job, color, time, travel, outline, work } = actor;
    const box = bounds(job);
    const copyTime = job.copy ? 375 : 0;
    if (time < travel) {
      const from = job.copy ? firstFilm.getBoundingClientRect() : box;
      const fraction = ease(unit(time / travel));
      return { x: mix(actor.origin.x, from.left, fraction), y: mix(actor.origin.y, from.top, fraction) };
    }
    if (time < travel + copyTime) {
      tool(actor, 'copying');
      boxLine(box, 1, color, .42);
      return duplicate(actor, (time - travel) / copyTime);
    }
    if (actor.replica) {
      actor.replica.remove();
      actor.replica = null;
    }
    const elapsed = time - travel - copyTime;
    if (elapsed < outline) {
      tool(actor, 'outline');
      const point = boxLine(box, ease(elapsed / outline), color, .86);
      handle(box.left, box.top, color);
      handle(point.x, point.y, color);
      return point;
    }
    const progress = unit((elapsed - outline) / work);
    boxLine(box, 1, color, job.kind === 'text' ? .36 : .63);
    if (job.kind === 'text') {
      tool(actor, 'typing');
      const glyphs = job.text.glyphs;
      const count = Math.floor(progress * glyphs.length);
      displayText(job, count);
      const glyph = glyphs[count - 1];
      const x = job.rect.left + (glyph?.x ?? job.text.rows[0].left);
      const y = job.rect.top + (glyph?.y ?? job.text.rows[0].top);
      const height = glyph?.height ?? job.text.rows[0].bottom - job.text.rows[0].top;
      const caretAge = Math.max(0, elapsed - outline - work);
      if (!job.typewriter || caretAge % 440 < 260) {
        ink.fillStyle = job.typewriter ? '#a5effa' : color;
        ink.globalAlpha = .95;
        ink.fillRect(x + 1, y, 1.6, height);
      }
      if (progress >= 1 && (!job.typewriter || caretAge >= 660)) complete(job, true);
      return { x: x + 1, y: y + height / 2 };
    }
    tool(actor, 'placing');
    const along = ease(unit(progress * 1.2));
    const down = ease(progress);
    const width = job.rect.width * along;
    const height = job.rect.height * down;
    const localWidth = job.element.offsetWidth || job.rect.width;
    const localHeight = job.element.offsetHeight || job.rect.height;
    job.element.style.setProperty('--build-mask', rectMask(0, 0, localWidth * along, localHeight * down));
    job.element.dataset.buildProgress = progress.toFixed(2);
    const point = { x: clamp(job.rect.left + width, box.left, box.right), y: clamp(job.rect.top + height, box.top, box.bottom) };
    placementEdge(box, point, color, progress);
    handle(point.x, point.y, color);
    if (progress >= 1) complete(job, true);
    return point;
  }

  function showLayer() {
    if (layer.hidden) {
      layer.hidden = false;
      for (const { cursor } of crew) layer.append(cursor);
    }
    const width = Math.round(view.width * view.ratio);
    const height = Math.round(view.height * view.ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ink.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
    ink.clearRect(0, 0, view.width, view.height);
    ink.lineJoin = 'round';
  }

  function hideLayer() {
    layer.hidden = true;
    previous = undefined;
    for (const actor of crew) {
      release(actor);
      actor.cursor.remove();
      actor.opacity = 0;
      actor.point = null;
      actor.guide = null;
    }
  }

  function stop() {
    enabled = false;
    cancelAnimationFrame(frame);
    delete root.dataset.assembly;
    finishIntro();
    hideLayer();
    document.dispatchEvent(new Event('assemblyfallback'));
  }

  function advance(now) {
    frame = 0;
    if (!enabled || document.hidden || dialog?.open) return;
    if (dirty) discover();
    if (initial && now - started >= 4950 && !candidates.some(job => !job.done && job.delay !== undefined)) finishIntro();
    const dt = previous === undefined ? 16 : Math.min(60, now - previous);
    previous = now;
    const available = candidates.filter(job => !job.done);
    const pace = 1 + Math.min(.45, velocity * Math.exp(-(now - lastScroll) / 270) * .22) + Math.min(.23, Math.max(0, available.length - 12) * .009);
    if (initial || available.length || crew.some(actor => actor.opacity > 0)) {
      showLayer();
      const placed = [];
      for (const actor of crew) {
        if (actor.job?.done) release(actor);
        if (actor.job && !actor.job.visible) {
          actor.job.element.style.removeProperty('--build-mask');
          delete actor.job.element.dataset.buildStage;
          release(actor);
        }
        if (!actor.job) {
          const job = choose(actor, available, now);
          if (job) take(actor, job);
        }
        actor.opacity = clamp(actor.opacity + dt * (actor.job || initial ? 1 / 74 : -1 / 190), 0, 1);
        if (actor.job) {
          actor.time += dt * pace;
          ink.save();
          const floor = actor.job.header ? 0 : view.top;
          ink.beginPath();
          ink.rect(0, floor, view.width, view.height - floor);
          ink.clip();
          actor.point = draw(actor);
          ink.restore();
        } else if (initial) {
          actor.point = align(actor, now);
        }
        if (actor.point && actor.opacity) {
          const x = clamp(actor.point.x, 2, view.width - 20);
          const actualY = clamp(actor.point.y, 2, view.height - 24);
          const y = actor.job && actor.cursor.dataset.tool !== 'approach' ? actualY :
            [0, 23, -22, 43, -40].map(dy => clamp(actualY + dy, 2, view.height - 24))
              .find(candidate => placed.every(other => Math.abs(x - other.x) > 18 || Math.abs(candidate - other.y) > 19)) ?? actualY;
          placed.push({ x, y });
          actor.cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        }
        actor.cursor.style.opacity = String(actor.opacity);
      }
    }
    if (initial || available.some(job => job.assigned || (!job.done && (!job.parent || job.parent.done))) || crew.some(actor => actor.opacity > 0)) wake(false);
    else hideLayer();
  }

  function wake(update = true) {
    if (update) dirty = true;
    if (!frame && enabled && !document.hidden && !dialog?.open) {
      frame = requestAnimationFrame(now => {
        try {
          advance(now);
        } catch (error) {
          stop();
          throw error;
        }
      });
    }
  }

  function settleInFlight() {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const { job } of crew) if (job) complete(job);
    hideLayer();
  }

  try {
    const mode = claimAssembly();
    if (!mode) return;
    const anchor = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    const atTop = (!anchor || anchor === document.body) && scroll <= 8;
    initial = mode === 'full' && atTop;
    if (mode === 'signature') {
      if (!atTop) return;
      // The page is already readable. Only the subtitle needs to enter late.
      for (const job of jobs) if (!job.typewriter) complete(job);
    } else if (initial) root.setAttribute('data-opening-active', '');
    else {
      if (anchor && anchor !== document.body) anchor.scrollIntoView({ behavior: 'instant', block: 'start' });
      for (const job of jobs) if (job.header || job.element.closest('.hero-identity')) complete(job);
    }
    root.dataset.assembly = 'live';
    const revealWorkflow = () => readBranch(document.getElementById('skill-work'));
    if (anchor && anchor.closest('#skill-work')) revealWorkflow();
    started = performance.now();
    window.addEventListener('scroll', () => {
      const now = performance.now();
      velocity = Math.abs(window.scrollY - scroll) / Math.max(14, now - lastScroll);
      lastScroll = now;
      scroll = window.scrollY;
      if (initial && scroll > innerHeight * .24) finishIntro();
      wake();
    }, { passive: true });
    window.addEventListener('resize', () => {
      if (viewportWidth === root.clientWidth && viewportHeight === innerHeight) return;
      viewportWidth = root.clientWidth;
      viewportHeight = innerHeight;
      settleInFlight();
      wake();
    }, { passive: true });
    window.visualViewport?.addEventListener('resize', () => wake(), { passive: true });
    window.addEventListener('hashchange', () => {
      const destination = document.getElementById(location.hash.slice(1));
      if (destination?.matches('.film-option')) readBranch(filmFigure);
      if (destination?.closest('#skill-work')) revealWorkflow();
      wake();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) settleInFlight();
      else wake();
    });
    document.addEventListener('focusin', event => {
      if (event.target.matches(':focus-visible')) readBranch(event.target.closest('.sample-choice') ?? event.target);
    }, true);
    document.addEventListener('click', event => {
      const control = event.target.closest('a[href], button, summary, input, video, .sample-choice');
      if (control?.matches('.film-option, #film-player')) readBranch(filmFigure);
      if (control?.closest('.sample-choice')) readBranch(control.closest('.lead-demo'));
      readBranch(control);
    }, true);
    document.addEventListener('change', event => {
      if (event.target.matches('input[name="lead-sample"]')) readBranch(event.target.closest('.lead-demo'));
    }, true);
    player?.addEventListener('play', () => readBranch(filmFigure));
    reduced.addEventListener('change', event => { if (event.matches) stop(); });
    chapters.addEventListener('load', () => wake(), true);
    document.fonts.ready.then(() => {
      for (const { job } of crew) {
        if (!job?.text || job.done) continue;
        job.text = measureText(job.element, job.element.getBoundingClientRect());
        if (!job.text.glyphs.length) complete(job);
        else job.count = undefined;
      }
      wake();
    });
    new ResizeObserver(() => wake()).observe(chapters);
    const changes = new MutationObserver(() => wake());
    for (const graph of chapters.querySelectorAll('.process-map')) changes.observe(graph, { subtree: true, attributeFilter: ['data-reached'] });
    if (researchStage) changes.observe(researchStage, { attributeFilter: ['style'] });
    for (const detail of chapters.querySelectorAll('details')) changes.observe(detail, { attributeFilter: ['open'] });
    if (dialog) new MutationObserver(() => { if (dialog.open) settleInFlight(); else wake(); }).observe(dialog, { attributeFilter: ['open'] });
    wake();
  } catch (error) {
    stop();
    throw error;
  }
})();

(function cycleHeroTypewriters() {
  'use strict';

  if (typeof IntersectionObserver !== 'function') return;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const typewriters = [...document.querySelectorAll('[data-typewriter-source]')].map(prepareTypewriter);

  function prepareTypewriter(original, index) {
    const line = original.parentElement;
    const typed = original.cloneNode(true);
    typed.removeAttribute('data-typewriter-source');
    const parts = [...typed.children].map(element => ({ element, text: element.textContent }));
    const sentence = parts.map(part => part.text).join('');
    const cycle = document.createElement('span');
    cycle.className = 'hero-role-cycle';
    cycle.dataset.typingText = sentence;
    cycle.setAttribute('aria-hidden', 'true');
    cycle.append(typed);
    line.append(cycle);

    const hold = 1600;
    let count = sentence.length;
    let erasing = true;
    let delay = hold + index * 420;
    let visible = false;
    let timer = 0;

    function step() {
      count += erasing ? -1 : 1;
      let remaining = count;
      for (const { element, text } of parts) {
        const displayed = text.slice(0, remaining);
        if (element.textContent !== displayed) element.textContent = displayed;
        remaining -= displayed.length;
      }

      if (count === 0) {
        erasing = false;
        delay = 180;
      } else if (count === sentence.length) {
        erasing = true;
        delay = hold;
      } else {
        delay = erasing ? 45 : 90;
      }
      timer = setTimeout(step, delay);
    }

    function sync() {
      const animate = !reduced.matches;
      original.classList.toggle('visually-hidden', animate);
      cycle.hidden = !animate;

      const entered = !root.dataset.brandEntry || root.dataset.brandEntry === 'entered';
      const built = !root.dataset.assembly || line.dataset.buildStage === 'done';
      const running = animate && visible && !document.hidden && entered && built;
      cycle.toggleAttribute('data-cycling', running);
      if (running && !timer) timer = setTimeout(step, delay);
      if (!running) {
        clearTimeout(timer);
        timer = 0;
      }
    }

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(line);
    new MutationObserver(sync).observe(line, { attributes: true, attributeFilter: ['data-build-stage'] });
    return sync;
  }

  const syncAll = () => typewriters.forEach(sync => sync());
  document.addEventListener('portfolio-entered', syncAll, { once: true });
  document.addEventListener('assemblyfallback', syncAll);
  document.addEventListener('visibilitychange', syncAll);
  reduced.addEventListener('change', syncAll);
  syncAll();
})();
