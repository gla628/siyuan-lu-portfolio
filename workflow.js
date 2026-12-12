const drawConnectionCursor = (() => {
  const pointer = new Path2D('M 0 0 L 20 10 L 12 12 L 16 21 L 12 23 L 7 14 L 2 21 Z');
  return (ink, point, color) => {
    ink.save();
    ink.translate(point.x, point.y);
    ink.globalAlpha = 1;
    ink.strokeStyle = '#f3f4ff';
    ink.fillStyle = color;
    ink.lineWidth = 1.35;
    ink.shadowColor = color;
    ink.shadowBlur = 6;
    ink.fill(pointer);
    ink.stroke(pointer);
    ink.restore();
  };
})();

(() => {
  'use strict';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const colors = {
    shared: '#90c7ff', systems: '#85e5f5', data: '#8fe9cd', business: '#d4aaff', feedback: '#c9a7ff',
    'structure-call': '#85e5f5', 'draft-call': '#c9a7ff'
  };
  const universitySchedule = [
    ['distill', 'needs', 310, 645, 'shared'],
    ['needs', 'catalog', 865, 1205, 'shared'],
    ['catalog', 'supervisor', 1370, 1700, 'shared'],
    ['supervisor', 'systems', 1840, 2155, 'systems'],
    ['supervisor', 'data', 1840, 2155, 'data'],
    ['supervisor', 'business', 1840, 2155, 'business'],
    ['systems', 'plan', 2300, 2610, 'systems'],
    ['plan', 'prepare', 2750, 3100, 'systems'],
    ['prepare', 'teach', 3310, 3675, 'systems'],
    ['teach', 'feishu', 3910, 4270, 'systems'],
    ['data', 'feishu', 3880, 4270, 'data'],
    ['business', 'feishu', 3880, 4270, 'business'],
    ['feishu', 'supervisor', 4500, 5200, 'feedback']
  ];
  const skillSchedule = [
    ['root', 'topic', 270, 760, 'shared'],
    ['topic', 'structure', 860, 1360, 'shared'],
    ['structure', 'review', 1450, 1960, 'structure-call'],
    ['structure', 'draft', 2060, 2520, 'shared'],
    ['draft', 'review', 2670, 3220, 'draft-call'],
    ['draft', 'visual', 3330, 3990, 'shared'],
    ['visual', 'deliver', 4380, 5200, 'shared']
  ];

  const point = (x, y) => ({ x, y });
  const interpolate = (a, b, t) => point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
  const progress = (value, start, end) => Math.max(0, Math.min(1, (value - start) / (end - start)));

  function bezier(a, b, c, d) {
    return Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      const q = 1 - t;
      return point(q ** 3 * a.x + 3 * q ** 2 * t * b.x + 3 * q * t ** 2 * c.x + t ** 3 * d.x,
        q ** 3 * a.y + 3 * q ** 2 * t * b.y + 3 * q * t ** 2 * c.y + t ** 3 * d.y);
    });
  }

  function down(a, b) {
    const easing = (b.y - a.y) * .57;
    return bezier(a, point(a.x, a.y + easing), point(b.x, b.y - easing), b);
  }

  function top(node, dx = 0) { return point(node.x + dx, node.top); }
  function bottom(node, dx = 0) { return point(node.x + dx, node.bottom); }
  function side(node, isRight, dy = 0) { return point(isRight ? node.right : node.left, node.y + dy); }

  function sequencePath(from, to, boxes) {
    const a = boxes[from];
    const b = boxes[to];
    if (Math.abs(a.y - b.y) < 13 && b.left > a.right) return [side(a, true), side(b, false)];
    return down(bottom(a), top(b));
  }

  function universityPath(from, to, boxes, width) {
    const a = boxes[from];
    const b = boxes[to];
    const lowerRail = width - 10;
    if (from === 'feishu') {
      const start = side(a, true, 3);
      const end = side(b, true);
      return [start, point(lowerRail, start.y), point(lowerRail, end.y), end];
    }
    if (to === 'feishu' && (from === 'data' || from === 'business')) {
      const right = from === 'business';
      const rail = right ? width - 24 : 13;
      const start = side(a, right);
      const end = side(b, right, -11);
      return [start, point(rail, start.y), point(rail, end.y), end];
    }
    if (from === 'supervisor') {
      const port = (b.x - boxes.systems.x) / Math.max(1, boxes.business.x - boxes.data.x) * Math.min(48, a.width * .23);
      return down(bottom(a, port), top(b));
    }
    return sequencePath(from, to, boxes);
  }

  function skillPath(from, to, boxes, width) {
    const a = boxes[from];
    const b = boxes[to];
    if (to === 'review') {
      const port = Math.min(48, b.width * .2) * (from === 'structure' ? -1 : 1);
      return down(bottom(a), top(b, port));
    }
    if (from === 'draft' && to === 'visual' && b.top > boxes.review.bottom) {
      const rail = width - 11;
      const start = side(a, true);
      const end = side(b, true);
      return [start, point(rail, start.y), point(rail, end.y), end];
    }
    return sequencePath(from, to, boxes);
  }

  function mount(map, { kind, starts, schedule, layoutPath, branches = new Set() }) {
    if (!map) return;
    const canvas = map.querySelector('canvas');
    const ink = canvas.getContext('2d');
    if (!ink) return;

    const nodeAttr = 'data-' + kind + '-node';
    const activeAttr = 'data-' + kind + '-active';
    const linkAttr = 'data-' + kind + '-linked';
    const modeAttr = 'data-' + kind + '-mode';
    const callAttr = 'data-' + kind + '-call';
    const elementSelector = '[' + nodeAttr + ']';
    const elements = Object.fromEntries([...map.querySelectorAll(elementSelector)].map(node => [node.getAttribute(nodeAttr), node]));
    const calls = [...map.querySelectorAll('[' + callAttr + ']')].map(label => {
      const to = label.closest(elementSelector).getAttribute(nodeAttr);
      const from = label.getAttribute(callAttr);
      const edge = schedule.find(([source, target]) => source === from && target === to);
      return { label, to, at: edge[3] };
    });
    const total = schedule.at(-1)[3];
    const arrives = Object.fromEntries(starts.map(id => [id, 0]));
    for (const [, to, , end] of schedule) if (!(to in arrives)) arrives[to] = end;
    const milestones = Object.values(arrives).concat(calls.map(call => call.at));
    const branchTimes = kind === 'skill'
      ? calls.map(call => call.at)
      : schedule.filter(([from, , , , branch]) => from === 'supervisor' || branch === 'feedback').map(edge => edge[3]);
    let mode = 'ready';
    let elapsed = 0;
    let glow = 0;
    let frame = 0;
    let tick = null;
    let lastPaint = -Infinity;
    let visible = !('IntersectionObserver' in window);
    let routes = [];
    let size;
    let hovered = null;
    let focused = null;
    let pinned = null;
    let active = null;
    let pulseAt = -1;
    let currentArrival = -1;

    function follows(from, to, branch) {
      return active === from || active === to || (branches.has(active) && (branch === active || branch === 'feedback'));
    }

    function highlight() {
      const next = hovered ?? focused ?? pinned;
      if (active === next) return;
      active = next;
      pulseAt = glow;
      const linked = new Set();
      for (const [from, to, , , branch] of schedule) {
        if (!follows(from, to, branch)) continue;
        linked.add(from);
        linked.add(to);
      }
      for (const [id, node] of Object.entries(elements)) {
        node.toggleAttribute(activeAttr, id === active);
        node.toggleAttribute(linkAttr, id !== active && linked.has(id));
      }
      paint();
    }

    function fit() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const origin = canvas.getBoundingClientRect();
      const boxes = {};
      for (const [id, node] of Object.entries(elements)) {
        const rect = node.getBoundingClientRect();
        boxes[id] = {
          left: rect.left - origin.left, top: rect.top - origin.top,
          right: rect.right - origin.left, bottom: rect.bottom - origin.top, width: rect.width,
          x: rect.x + rect.width / 2 - origin.left, y: rect.y + rect.height / 2 - origin.top
        };
      }
      const scale = Math.min(devicePixelRatio || 1, 1.65);
      size = { width, height, scale };
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      routes = schedule.map(([from, to, start, end, branch]) => {
        const points = layoutPath(from, to, boxes, width);
        const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
        return { points, lengths, distance: lengths.reduce((sum, length) => sum + length, 0), from, to, start, end, branch };
      });
      paint();
    }

    function trace(route, fraction, draw) {
      let remaining = route.distance * fraction;
      const { points, lengths } = route;
      if (draw) {
        ink.beginPath();
        ink.moveTo(points[0].x, points[0].y);
      }
      for (const [i, length] of lengths.entries()) {
        if (remaining <= length && length > 0) {
          const end = interpolate(points[i], points[i + 1], remaining / length);
          if (draw) ink.lineTo(end.x, end.y);
          return { end, from: points[i] };
        }
        remaining -= length;
        if (draw) ink.lineTo(points[i + 1].x, points[i + 1].y);
      }
      return { end: points.at(-1), from: points.at(-2) };
    }

    function spark(p, color, alpha, radius) {
      ink.globalAlpha = alpha;
      ink.fillStyle = color;
      ink.shadowColor = color;
      ink.shadowBlur = 15;
      ink.beginPath();
      ink.arc(p.x, p.y, radius, 0, 2 * Math.PI);
      ink.fill();
      ink.shadowBlur = 0;
    }

    function paint() {
      if (!size) return;
      ink.setTransform(size.scale, 0, 0, size.scale, 0, 0);
      ink.clearRect(0, 0, size.width, size.height);
      ink.lineCap = 'round';
      ink.lineJoin = 'round';
      for (const [i, route] of routes.entries()) {
        const amount = progress(elapsed, route.start, route.end);
        if (!amount) continue;
        const strong = follows(route.from, route.to, route.branch);
        const strength = strong ? 1 : active ? .26 : .75;
        const color = colors[route.branch];
        ink.strokeStyle = color;
        ink.setLineDash(route.branch === 'feedback' ? [6, 6] : []);
        const tip = trace(route, amount, true);
        ink.lineWidth = strong ? 8 : 5;
        ink.globalAlpha = strength * (strong ? .22 : .14);
        ink.stroke();
        ink.lineWidth = strong ? 2.6 : 1.4;
        ink.globalAlpha = strength;
        ink.stroke();
        ink.setLineDash([]);

        if (amount < 1) {
          if (document.documentElement.dataset.assembly === 'live') drawConnectionCursor(ink, tip.end, color);
          else spark(tip.end, color, .94, 3.2);
        } else {
          const arrow = trace(route, .96, false);
          const angle = Math.atan2(arrow.end.y - arrow.from.y, arrow.end.x - arrow.from.x);
          ink.save();
          ink.translate(arrow.end.x, arrow.end.y);
          ink.rotate(angle);
          ink.beginPath();
          ink.moveTo(-5, -3);
          ink.lineTo(0, 0);
          ink.lineTo(-5, 3);
          ink.stroke();
          ink.restore();
          const fraction = (glow / 3.35 + i * .171) % 1;
          if (!reduced.matches && strength > .3) {
            spark(trace(route, fraction, false).end, color, Math.sin(fraction * Math.PI) * strength, 1.9);
          }
          if (strong && !reduced.matches) {
            const pulse = progress(glow - pulseAt, .01, .74);
            if (pulse > 0 && pulse < 1) {
              const start = trace(route, Math.max(0, pulse - .11), false).end;
              const head = trace(route, pulse, false).end;
              ink.globalAlpha = Math.sin(pulse * Math.PI) * .95;
              ink.strokeStyle = '#e6f8ff';
              ink.lineWidth = 2.5;
              ink.beginPath();
              ink.moveTo(start.x, start.y);
              ink.lineTo(head.x, head.y);
              ink.stroke();
              spark(head, '#e6f8ff', .95, 3.45);
            }
          }
        }
      }
      ink.globalAlpha = 1;
    }

    function markNodes() {
      const arrival = Math.max(...milestones.filter(time => time <= elapsed));
      if (arrival === currentArrival && mode !== 'done') return;
      currentArrival = arrival;
      for (const { label, at } of calls) label.toggleAttribute('data-reached', at <= elapsed);
      for (const [id, node] of Object.entries(elements)) {
        node.toggleAttribute('data-reached', arrives[id] <= elapsed);
        const current = arrives[id] === arrival || calls.some(call => call.to === id && call.at === arrival);
        node.toggleAttribute('data-current', mode === 'playing' && current);
        node.disabled = (mode === 'waiting' || mode === 'playing') && arrives[id] > elapsed;
      }
    }

    function setMode(next) {
      mode = next;
      map.setAttribute(modeAttr, next);
    }

    function animate(timestamp) {
      frame = 0;
      const delta = tick === null ? 0 : Math.min(timestamp - tick, 75);
      tick = timestamp;
      glow += delta / 1000;
      if (mode === 'playing') {
        const previous = elapsed;
        elapsed = Math.min(total, elapsed + delta);
        if (elapsed === total) setMode('done');
        markNodes();
        if (branchTimes.some(time => previous < time && elapsed >= time)) {
          document.dispatchEvent(new CustomEvent('portfolio-cue', { detail: 'branch' }));
        }
      }
      if (timestamp - lastPaint >= 28) {
        paint();
        lastPaint = timestamp;
      }
      frame = requestAnimationFrame(animate);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      tick = null;
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(animate);
      else paint();
    }

    function start() {
      if (elapsed >= total) elapsed = 0;
      currentArrival = -1;
      setMode('playing');
      markNodes();
      sync();
    }

    function showFull() {
      elapsed = total;
      setMode('done');
      markNodes();
      sync();
    }

    function startWhenDrawn() {
      const pending = document.documentElement.hasAttribute('data-assembly') && map.dataset.buildStage !== 'done';
      if (visible && mode === 'waiting' && !pending) start();
      else sync();
    }

    for (const [id, node] of Object.entries(elements)) {
      node.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse' || node.disabled) return;
        hovered = id;
        highlight();
      });
      node.addEventListener('pointerleave', () => {
        if (hovered !== id) return;
        hovered = null;
        highlight();
      });
      node.addEventListener('focus', () => {
        if (!node.matches(':focus-visible')) return;
        hovered = null;
        focused = id;
        highlight();
      });
      node.addEventListener('blur', () => {
        if (focused !== id) return;
        focused = null;
        highlight();
      });
      node.addEventListener('click', () => {
        pinned = pinned === id ? null : id;
        for (const [key, card] of Object.entries(elements)) card.setAttribute('aria-pressed', String(key === pinned));
        highlight();
        document.dispatchEvent(new CustomEvent('portfolio-cue', { detail: 'choose' }));
      });
    }

    // Show all steps when opening the workflow directly.
    const directView = () => kind === 'skill' && ['#skill-work', '#skill-workflow'].includes(location.hash);
    window.addEventListener('hashchange', () => { if (directView()) showFull(); });
    if (reduced.matches || directView()) showFull();
    else {
      setMode('waiting');
      markNodes();
    }
    if ('IntersectionObserver' in window) {
      const viewport = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        startWhenDrawn();
      }, { rootMargin: '0px 0px -48px 0px' });
      viewport.observe(map);
      new MutationObserver(() => {
        if (map.dataset.buildStage === 'done' && mode === 'waiting') startWhenDrawn();
      }).observe(map, { attributes: true, attributeFilter: ['data-build-stage'] });
      document.addEventListener('assemblyfallback', startWhenDrawn);
    } else if (mode === 'waiting') {
      start();
    }

    reduced.addEventListener('change', () => {
      if (reduced.matches) showFull();
      else sync();
    });
    document.addEventListener('visibilitychange', sync);
    new ResizeObserver(fit).observe(map);
    document.fonts.ready.then(fit);
    fit();
    sync();
  }

  const university = document.querySelector('[data-university-map]');
  mount(university, {
    kind: 'university',
    starts: ['distill'],
    schedule: universitySchedule,
    layoutPath: universityPath,
    branches: new Set([...university?.querySelectorAll('[data-university-room]') ?? []].map(node => node.dataset.universityNode))
  });
  mount(document.querySelector('[data-skill-map]'), {
    kind: 'skill',
    starts: ['root'],
    schedule: skillSchedule,
    layoutPath: skillPath
  });
})();
