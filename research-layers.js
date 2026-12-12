(() => {
  'use strict';

  const diagram = document.querySelector('[data-research-diagram]');
  if (!diagram) return;

  const heading = document.querySelector('#research-title');
  const header = document.querySelector('.home-header');
  const intro = document.querySelector('[data-brand-intro]');
  const stage = diagram.querySelector('.research-diagram-stage');
  const deck = stage.querySelector('.research-deck');
  const canvas = stage.querySelector('canvas');
  const ink = canvas.getContext('2d');
  const toolbar = diagram.querySelector('.research-diagram-toolbar');
  const playbackToggle = toolbar.querySelector('[data-research-playback-toggle]');
  const selectors = [...toolbar.querySelectorAll('[data-research-select]')];
  const layers = [...stage.querySelectorAll('[data-research-layer]')];
  const colors = Object.fromEntries(layers.map(layer => [
    layer.dataset.researchLayer, getComputedStyle(layer).getPropertyValue('--sheet-ink').trim()
  ]));
  const leaderCanvas = diagram.querySelector('.research-system-arrows');
  const leaderInk = leaderCanvas.getContext('2d');
  const leaders = selectors.map(button => {
    const sheet = document.getElementById(button.getAttribute('aria-controls'));
    return { button, anchor: sheet.querySelector('.research-sheet-anchor') };
  });
  const nodes = Object.fromEntries([...stage.querySelectorAll('[data-research-node]')].map(element => [
    element.dataset.researchNode, { element, ports: new Map() }
  ]));
  const edges = [
    // Each input arrives once on its own, then all three arrive together.
    ['extract', 'refine', 'lead', 2010, 2400],
    ['refine', 'score', 'lead', 2440, 2820],
    ['score', 'value-map', 'lead', 2860, 3210],
    ['value-map', 'sector-rank', 'lead', 3250, 3630],
    ['sector-rank', 'stock-map', 'lead', 3670, 4050],
    ['stock-map', 'valuation', 'lead', 4090, 4690],
    ['valuation', 'decision', 'lead', 4730, 5190],
    ['market-a', 'market-c', 'market', 5510, 6260],
    ['market-b', 'market-c', 'market', 5510, 6260],
    ['market-c', 'decision', 'market', 6410, 7210],
    ['tide', 'decision', 'tide', 7860, 8630]
  ];
  const positions = {
    top: [50, 0], bottom: [50, 100], left: [0, 50], right: [100, 50],
    topLeft: [25, 0], topRight: [75, 0]
  };
  const oppositeSide = { left: 'right', right: 'left' };
  const marketInputs = { 'market-a': 'topLeft', 'market-b': 'topRight' };
  const decisionInputs = { 'market-c': 'left', tide: 'right' };
  const mobileRails = { valuation: 'left', 'market-c': 'right' };
  const splitStart = 680;
  const splitEnd = 1720;
  const reviewStart = 1950;
  const reviewEnd = 9020;
  const duration = 11140;
  const autoplayThreshold = .32;
  const chapters = [
    { end: reviewStart, layer: null },
    { end: 5350, layer: 'lead' },
    { end: 7510, layer: 'market' },
    { end: reviewEnd, layer: 'tide' }
  ];
  const playbackLabels = { ready: '播放', playing: '暂停', paused: '继续', complete: '重播', manual: '重播' };
  const narrow = matchMedia('(max-width: 54rem)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let focus = null;
  let selected = null;
  let hovered = null;
  let playback = null;
  let visibleRatio = 0;
  let elapsed = 0;
  let lastTick = null;
  let spread = -1;
  let framing = -1;
  let progress = -1;
  let frame = 0;
  let repaint = true;

  function port(node, side, bounds) {
    if (!node.ports.has(side)) {
      const anchor = document.createElement('span');
      const [left, top] = positions[side];
      anchor.className = 'research-node-port';
      anchor.style.left = left + '%';
      anchor.style.top = top + '%';
      anchor.setAttribute('aria-hidden', 'true');
      node.element.append(anchor);
      node.ports.set(side, anchor);
    }
    const box = node.ports.get(side).getBoundingClientRect();
    return { x: box.left - bounds.left, y: box.top - bounds.top };
  }

  function interpolate(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  function traceCurve(start, first, last, end, amount) {
    const a = interpolate(start, first, amount);
    const b = interpolate(first, last, amount);
    const c = interpolate(last, end, amount);
    const control = interpolate(a, b, amount);
    const tip = interpolate(control, interpolate(b, c, amount), amount);
    ink.bezierCurveTo(a.x, a.y, control.x, control.y, tip.x, tip.y);
    return tip;
  }

  function traceRail(start, end, x, amount) {
    const points = [start, { x, y: start.y }, { x, y: end.y }, end];
    const lengths = [Math.abs(x - start.x), Math.abs(end.y - start.y), Math.abs(end.x - x)];
    let distance = lengths.reduce((sum, length) => sum + length, 0) * amount;
    for (const [index, length] of lengths.entries()) {
      if (length && distance < length) {
        const tip = interpolate(points[index], points[index + 1], distance / length);
        ink.lineTo(tip.x, tip.y);
        return tip;
      }
      distance -= length;
      ink.lineTo(points[index + 1].x, points[index + 1].y);
    }
    return end;
  }

  function drawSystemArrows() {
    const bounds = leaderCanvas.getBoundingClientRect();
    if (!leaderInk || !bounds.width || !bounds.height || toolbar.hidden) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width * dpr), height = Math.round(bounds.height * dpr);
    if (leaderCanvas.width !== width) leaderCanvas.width = width;
    if (leaderCanvas.height !== height) leaderCanvas.height = height;
    leaderInk.setTransform(dpr, 0, 0, dpr, 0, 0);
    leaderInk.clearRect(0, 0, bounds.width, bounds.height);
    leaderInk.lineJoin = 'round';
    leaderInk.lineCap = 'round';

    const callouts = leaders.map(({button, anchor}) => ({
      id: button.dataset.researchSelect,
      label: button.getBoundingClientRect(),
      target: anchor.getBoundingClientRect()
    }));
    const left = callouts[0].label.left;
    const available = Math.min(...callouts.map(({target}) => target.left)) - left;
    const shoulder = left - bounds.left + Math.min(callouts[0].label.width, available * .62);
    const maxLanding = Math.min(28, bounds.width * .075);

    for (const {id, label, target} of callouts) {
      const endX = target.left - bounds.left, endY = target.top - bounds.top;
      const startX = label.left - bounds.left;
      const baseline = label.bottom - bounds.top - 1;
      const landing = endX - Math.min(maxLanding, (endX - shoulder) * .35);
      const focused = focus === id;
      const square = focused ? 5.5 : 4.5;

      leaderInk.strokeStyle = colors[id];
      leaderInk.globalAlpha = focused ? 1 : .78;
      leaderInk.lineWidth = focused ? 1.48 : 1.04;
      leaderInk.beginPath();
      leaderInk.moveTo(startX, baseline);
      leaderInk.lineTo(shoulder, baseline);
      leaderInk.lineTo(landing, endY);
      leaderInk.lineTo(endX, endY);
      leaderInk.stroke();

      leaderInk.globalAlpha = 1;
      leaderInk.fillStyle = colors[id];
      leaderInk.fillRect(endX - square / 2, endY - square / 2, square, square);
    }
    leaderInk.globalAlpha = 1;
  }

  function draw(bounds) {
    if (!ink || !bounds.width || !bounds.height) return;
    const scale = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width * scale);
    const height = Math.round(bounds.height * scale);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    ink.setTransform(scale, 0, 0, scale, 0, 0);
    ink.clearRect(0, 0, bounds.width, bounds.height);
    ink.lineCap = 'round';
    ink.lineJoin = 'round';
    const active = hovered ?? selected;
    const animating = !reduced.matches && (playback === 'playing' || playback === 'paused');
    const merging = animating && elapsed >= 9320;
    const lit = new Set();
    for (const [from, to, color, begin, finish] of edges) {
      const startAt = merging && to === 'decision' ? 9420 : begin;
      const endAt = merging && to === 'decision' ? 10400 : finish;
      const flowing = animating && elapsed >= startAt && elapsed < endAt;
      if (flowing) lit.add(from);
      if (animating && elapsed >= endAt && elapsed < endAt + (merging ? 660 : 160)) lit.add(to);
      const a = nodes[from];
      const b = nodes[to];
      if (!a.element.getClientRects().length || !b.element.getClientRects().length) continue;
      const railSide = to === 'decision' && narrow.matches ? mobileRails[from] : null;
      let startPort = 'bottom';
      let endPort = to === 'market-c' ? marketInputs[from] : 'top';
      if (railSide) {
        startPort = endPort = railSide;
      } else if (to === 'decision' && !narrow.matches && decisionInputs[from]) {
        endPort = decisionInputs[from];
        startPort = oppositeSide[endPort];
      } else if (to !== 'decision' && a.element.offsetTop === b.element.offsetTop) {
        startPort = a.element.offsetLeft < b.element.offsetLeft ? 'right' : 'left';
        endPort = oppositeSide[startPort];
      }
      const start = port(a, startPort, bounds);
      const end = port(b, endPort, bounds);
      const relevant = flowing || (active ? [from, to].includes(active)
        : merging ? to === 'decision' : !focus || color === focus);
      ink.strokeStyle = colors[color];
      ink.globalAlpha = relevant ? .97 : .42;
      ink.lineWidth = flowing ? 2.08 : relevant && (active || focus || merging) ? 1.84 : 1.35;
      ink.beginPath();
      ink.moveTo(start.x, start.y);

      let last, trace;
      if (railSide) {
        const rail = railSide === 'right' ? bounds.width - 3 : 3;
        trace = t => traceRail(start, end, rail, t);
        last = { x: rail, y: end.y };
      } else if (oppositeSide[startPort]) {
        const bend = (end.x - start.x) * .57;
        last = { x: end.x - bend, y: end.y };
        trace = t => traceCurve(start, { x: start.x + bend, y: start.y }, last, end, t);
      } else {
        const bend = (end.y - start.y) * .53;
        last = { x: end.x, y: end.y - bend };
        trace = t => traceCurve(start, { x: start.x, y: start.y + bend }, last, end, t);
      }
      trace(1);
      ink.stroke();
      if (flowing) {
        ink.save();
        const t = easing(elapsed, startAt, endAt);
        ink.beginPath();
        ink.moveTo(start.x, start.y);
        const tip = trace(t);
        ink.strokeStyle = colors[color];
        ink.shadowColor = colors[color];
        ink.shadowBlur = 9 * scale;
        ink.lineWidth = 2.7;
        ink.stroke();
        ink.beginPath();
        ink.arc(tip.x, tip.y, narrow.matches ? 2.6 : 3.1, 0, Math.PI * 2);
        ink.fillStyle = '#ffffff';
        ink.fill();
        ink.restore();
      }
      const angle = Math.atan2(end.y - last.y, end.x - last.x);
      ink.save();
      ink.translate(end.x, end.y);
      ink.rotate(angle);
      ink.beginPath();
      ink.moveTo(-5, -2.7);
      ink.lineTo(0, 0);
      ink.lineTo(-5, 2.7);
      ink.stroke();
      ink.restore();
    }
    ink.globalAlpha = 1;
    for (const [id, { element }] of Object.entries(nodes)) {
      element.toggleAttribute('data-routed', lit.has(id));
    }
  }

  function setFocus(layer) {
    if (layer === focus) return;
    focus = layer;
    if (focus) diagram.dataset.focus = focus;
    else delete diagram.dataset.focus;
    for (const option of selectors) option.setAttribute('aria-pressed', String(option.dataset.researchSelect === focus));
    for (const sheet of layers) sheet.toggleAttribute('data-selected', sheet.dataset.researchLayer === focus);
    repaint = true;
  }

  function setPose(nextSpread, nextFraming) {
    nextSpread = Math.round(nextSpread * 1000) / 1000;
    nextFraming = Math.round(nextFraming * 1000) / 1000;
    if (nextSpread === spread && nextFraming === framing) return;
    spread = nextSpread;
    framing = nextFraming;
    stage.style.setProperty('--spread', String(spread));
    stage.style.setProperty('--framing', String(framing));
    repaint = true;
  }

  function easing(time, start, end) {
    const t = Math.min(1, Math.max(0, (time - start) / (end - start)));
    return t * t * (3 - 2 * t);
  }

  function present(time) {
    setFocus(chapters.find(item => time < item.end)?.layer ?? null);
    const unfold = reduced.matches ? Number(time >= splitEnd) : easing(time, splitStart, splitEnd);
    const camera = narrow.matches || reduced.matches
      ? 0
      : easing(time, reviewStart, reviewStart + 650) * (1 - easing(time, reviewEnd, reviewEnd + 700));
    setPose(unfold, camera);
    const percent = Math.floor(time * 100 / duration);
    if (percent === progress) return;
    progress = percent;
    playbackToggle.style.setProperty('--play-progress', percent + '%');
  }

  function setPlayback(next) {
    playback = next;
    lastTick = null;
    diagram.dataset.playbackState = next;
    repaint = true;
    playbackToggle.textContent = playbackLabels[next];
    playbackToggle.title = playbackLabels[next];
    if (next !== 'playing' && next !== 'paused') stage.style.removeProperty('--play-stage-height');
  }

  function canAdvance() {
    return playback === 'playing' && visibleRatio > 0 && !document.hidden;
  }

  function render(now) {
    frame = 0;
    if (canAdvance()) {
      elapsed = Math.min(duration, elapsed + (lastTick === null ? 0 : now - lastTick));
      lastTick = now;
      present(elapsed);
      if (elapsed === duration) setPlayback('complete');
    } else {
      lastTick = null;
    }
    if (repaint) drawSystemArrows();
    if (repaint || canAdvance()) draw(canvas.getBoundingClientRect());
    repaint = false;
    if (canAdvance()) update();
  }

  function update(forcePaint = false) {
    repaint ||= forcePaint;
    if (!frame) frame = requestAnimationFrame(render);
  }

  function refreshLayout() {
    const titleBox = heading.getBoundingClientRect();
    const top = titleBox.top - diagram.getBoundingClientRect().top + (titleBox.height - playbackToggle.offsetHeight) / 2;
    diagram.style.setProperty('--control-y', top + 'px');
    if (playback === 'playing' || playback === 'paused') {
      present(elapsed);
      if (!narrow.matches) stage.style.removeProperty('--play-stage-height');
      else if (!focus) stage.style.setProperty('--play-stage-height', deck.offsetHeight + 'px');
    } else if (playback === 'manual' && focus) {
      setPose(1, 0);
    }
    update(true);
  }

  function highlight() {
    const active = hovered ?? selected;
    const linked = new Set();
    if (active) for (const [from, to] of edges) {
      if (from === active) linked.add(to);
      if (to === active) linked.add(from);
    }
    for (const [key, { element }] of Object.entries(nodes)) {
      element.toggleAttribute('data-research-active', key === active);
      element.toggleAttribute('data-research-linked', linked.has(key));
      element.setAttribute('aria-pressed', String(key === selected));
    }
    update(true);
  }

  function start() {
    elapsed = 0;
    selected = hovered = null;
    setPlayback('playing');
    refreshLayout();
    highlight();
  }

  function startIfVisible() {
    if (playback !== 'ready' || visibleRatio < autoplayThreshold || intro?.open || reduced.matches || document.hidden) return;
    start();
  }

  function selectManually(layer) {
    setPlayback('manual');
    setFocus(layer);
    setPose(Number(Boolean(focus) || spread >= .5), 0);
    progress = -1;
    playbackToggle.style.removeProperty('--play-progress');
  }

  playbackToggle.addEventListener('click', () => {
    if (playback === 'playing') setPlayback('paused');
    else if (playback === 'paused') setPlayback('playing');
    else start();
    update();
  });
  stage.addEventListener('focusin', event => {
    if (playback === 'playing' && event.target.matches(':focus-visible')) setPlayback('paused');
  });
  for (const button of selectors) button.addEventListener('click', () => {
    const id = button.dataset.researchSelect;
    selectManually(playback === 'manual' && focus === id ? null : id);
    selected = hovered = null;
    highlight();
  });
  for (const [id, { element }] of Object.entries(nodes)) {
    element.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      hovered = id;
      highlight();
    });
    element.addEventListener('pointerleave', () => {
      if (hovered !== id) return;
      hovered = null;
      highlight();
    });
    element.addEventListener('click', () => {
      selected = selected === id ? null : id;
      highlight();
      document.dispatchEvent(new CustomEvent('portfolio-cue', { detail: 'choose' }));
    });
  }

  setPlayback('ready');
  setPose(0, 0);
  toolbar.hidden = false;
  new IntersectionObserver(entries => {
    visibleRatio = entries.at(-1).intersectionRatio;
    if (!visibleRatio) lastTick = null;
    startIfVisible();
    update();
  }, { rootMargin: `-${header?.offsetHeight ?? 0}px 0px 0px`, threshold: [0, .05, autoplayThreshold] }).observe(diagram);
  document.addEventListener('portfolio-entered', startIfVisible, { once: true });
  document.addEventListener('visibilitychange', () => {
    lastTick = null;
    startIfVisible();
    update();
  });
  narrow.addEventListener('change', refreshLayout);
  reduced.addEventListener('change', () => {
    if (reduced.matches && playback === 'playing') setPlayback('paused');
    refreshLayout();
  });
  const resize = new ResizeObserver(refreshLayout);
  [diagram, deck, heading, diagram.closest('.research-case')].forEach(element => resize.observe(element));
  document.fonts.ready.then(refreshLayout);
  refreshLayout();
})();
