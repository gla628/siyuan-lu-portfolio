(() => {
  'use strict';

  const diagram = document.querySelector('[data-research-diagram]');
  if (!diagram) return;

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
  const positions = {
    top: [50, 0], bottom: [50, 100], left: [0, 50], right: [100, 50],
    topLeft: [25, 0], topRight: [75, 0]
  };
  const oppositeSide = { left: 'right', right: 'left' };
  const marketInputs = { 'market-a': 'topLeft', 'market-b': 'topRight' };
  const decisionInputs = { 'market-c': 'left', tide: 'right' };
  const mobileRails = { valuation: 'left', 'market-c': 'right' };
  const splitStart = 2400;
  const splitEnd = 3450;
  const reviewStart = 4450;
  const reviewEnd = 12100;
  const duration = 13000;
  const autoplayThreshold = .62;
  const chapters = [
    { end: reviewStart, layer: null },
    { end: 7250, layer: 'lead' },
    { end: 9600, layer: 'market' },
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

    for (const [from, to, color] of edges) {
      const a = nodes[from];
      const b = nodes[to];
      if (!a.element.getClientRects().length || !b.element.getClientRects().length) continue;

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

      let last;
      if (railSide) {
        const rail = railSide === 'right' ? bounds.width - 3 : 3;
        ink.lineTo(rail, start.y);
        ink.lineTo(rail, end.y);
        ink.lineTo(end.x, end.y);
        last = { x: rail, y: end.y };
      } else if (oppositeSide[startPort]) {
        const bend = (end.x - start.x) * .57;
        last = { x: end.x - bend, y: end.y };
        ink.bezierCurveTo(start.x + bend, start.y, last.x, last.y, end.x, end.y);
      } else {
        const bend = (end.y - start.y) * .53;
        last = { x: end.x, y: end.y - bend };
        ink.bezierCurveTo(start.x, start.y + bend, last.x, last.y, end.x, end.y);
      }
      ink.stroke();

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
    setPose(narrow.matches && focus ? 0 : unfold, camera);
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
      draw(canvas.getBoundingClientRect());
      repaint = false;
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
      setPose(narrow.matches ? 0 : 1, 0);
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
    if (playback === 'ready' && visibleRatio >= autoplayThreshold && !intro?.open && !reduced.matches && !document.hidden) start();
  }

  function selectManually(layer) {
    setPlayback('manual');
    setFocus(layer);
    setPose(narrow.matches && focus ? 0 : Number(Boolean(focus) || spread >= .5), 0);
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
  new ResizeObserver(refreshLayout).observe(diagram);
  document.fonts.ready.then(refreshLayout);
  refreshLayout();
})();
