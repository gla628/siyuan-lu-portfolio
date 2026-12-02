(() => {
  'use strict';

  const diagram = document.querySelector('[data-research-diagram]');
  if (!diagram) return;

  const root = document.documentElement;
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
    ['extract', 'refine', 'lead'],
    ['refine', 'score', 'lead'],
    ['score', 'value-map', 'lead'],
    ['value-map', 'sector-rank', 'lead'],
    ['sector-rank', 'stock-map', 'lead'],
    ['stock-map', 'valuation', 'lead'],
    ['valuation', 'decision', 'lead'],
    ['market-a', 'market-c', 'market'],
    ['market-b', 'market-c', 'market'],
    ['market-c', 'decision', 'market'],
    ['tide', 'decision', 'tide']
  ];
  const drawnAt = new Map();
  const positions = {
    top: [50, 0], bottom: [50, 100], left: [0, 50], right: [100, 50],
    topLeft: [25, 0], topRight: [75, 0]
  };
  const oppositeSide = { left: 'right', right: 'left' };
  const marketInputs = { 'market-a': 'topLeft', 'market-b': 'topRight' };
  const decisionInputs = { 'market-c': 'left', tide: 'right' };
  const mobileRails = { valuation: 'left', 'market-c': 'right' };
  const splitStart = 750;
  const splitEnd = 1650;
  const reviewStart = 2250;
  const reviewEnd = 9900;
  const duration = 10800;
  const autoplayThreshold = .32;
  const chapters = [
    { end: reviewStart, layer: null },
    { end: 5050, layer: 'lead' },
    { end: 7400, layer: 'market' },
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
    leaderInk.lineCap = 'butt';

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

      leaderInk.strokeStyle = focused ? colors[id] : '#c3c8db';
      leaderInk.globalAlpha = focused ? 1 : .76;
      leaderInk.lineWidth = focused ? 1.4 : .85;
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

  function draw(bounds, now) {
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
    const assembling = root.hasAttribute('data-assembly');
    let drawing = false;

    for (const edge of edges) {
      const [from, to, color] = edge;
      const a = nodes[from];
      const b = nodes[to];
      if (!a.element.getClientRects().length || !b.element.getClientRects().length) continue;
      let amount = 1;
      if (assembling) {
        if ([a, b].some(node => node.element.dataset.buildStage !== 'done')) continue;
        if (!drawnAt.has(edge)) drawnAt.set(edge, now);
        const began = drawnAt.get(edge);
        amount = easing(now, began, began + 315);
      }

      const railSide = to === 'decision' && narrow.matches && !focus ? mobileRails[from] : null;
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
      const relevant = active ? [from, to].includes(active) : !focus || color === focus;
      ink.strokeStyle = colors[color];
      ink.globalAlpha = relevant ? .94 : .3;
      ink.lineWidth = relevant && (active || focus) ? 2.05 : 1.35;
      ink.beginPath();
      ink.moveTo(start.x, start.y);

      let last, tip;
      if (railSide) {
        const rail = railSide === 'right' ? bounds.width - 3 : 3;
        tip = traceRail(start, end, rail, amount);
        last = { x: rail, y: end.y };
      } else if (oppositeSide[startPort]) {
        const bend = (end.x - start.x) * .57;
        last = { x: end.x - bend, y: end.y };
        tip = traceCurve(start, { x: start.x + bend, y: start.y }, last, end, amount);
      } else {
        const bend = (end.y - start.y) * .53;
        last = { x: end.x, y: end.y - bend };
        tip = traceCurve(start, { x: start.x, y: start.y + bend }, last, end, amount);
      }
      ink.stroke();

      if (amount < 1) {
        if (typeof drawConnectionCursor === 'function') drawConnectionCursor(ink, tip, colors[color]);
        drawing = true;
        continue;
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
    return drawing;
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
    playbackToggle.textContent = playbackLabels[next];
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
    if (repaint) {
      repaint = false;
      drawSystemArrows();
      if (draw(canvas.getBoundingClientRect(), now) && visibleRatio > 0 && !document.hidden) update(true);
    }
    if (canAdvance()) update();
  }

  function update(forcePaint = false) {
    repaint ||= forcePaint;
    if (!frame) frame = requestAnimationFrame(render);
  }

  function refreshLayout() {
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
    if (root.hasAttribute('data-assembly')) {
      if (diagram.dataset.buildStage !== 'done') return;
      const top = header?.getBoundingClientRect().bottom ?? 0;
      const pending = Object.values(nodes).some(({element}) => {
        if (element.dataset.buildStage === 'done') return false;
        const rect = element.getBoundingClientRect();
        const visible = Math.min(innerHeight, rect.bottom) - Math.max(top, rect.top);
        return rect.height > 0 && visible >= Math.min(36, rect.height * .55);
      });
      if (pending) return;
    }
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
  new IntersectionObserver(([entry]) => {
    visibleRatio = entry.intersectionRatio;
    if (!visibleRatio) lastTick = null;
    startIfVisible();
    update();
  }, { rootMargin: `-${header?.offsetHeight ?? 0}px 0px 0px`, threshold: [0, .05, autoplayThreshold] }).observe(diagram);
  const assembly = new MutationObserver(() => {
    startIfVisible();
    update(true);
  });
  assembly.observe(diagram, { attributes: true, subtree: true, attributeFilter: ['data-build-stage'] });
  assembly.observe(root, { attributes: true, attributeFilter: ['data-assembly'] });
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
  [diagram, deck, toolbar].forEach(element => resize.observe(element));
  document.fonts.ready.then(refreshLayout);
  refreshLayout();
})();
