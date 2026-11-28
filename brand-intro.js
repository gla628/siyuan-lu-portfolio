(() => {
  'use strict';

  const intro = document.querySelector('[data-brand-intro]');
  if (!intro?.open) return;
  const canvas = intro.querySelector('[data-intro-art]');
  const ctx = canvas.getContext('2d');
  const wordCanvas = intro.querySelector('[data-intro-wordmark]');
  const word = wordCanvas.getContext('2d');
  const source = intro.querySelector('[data-intro-mark-source]');
  if (!ctx || !word) return;

  const unit = 420;
  const still = 2.5;
  const origin = { x: 210, y: 209 };
  const grid = [133, 210, 287];
  const rows = [132, 209, 286];
  const face = roundedRect(56, 55, 308, 308, 62);
  const rimWidth = 6.8;
  const innerFace = roundedRect(56 + rimWidth, 55 + rimWidth, 308 - 2 * rimWidth, 308 - 2 * rimWidth, 62 - rimWidth);
  const fullRim = new Path2D();
  fullRim.addPath(roundedRect(56 - rimWidth, 55 - rimWidth, 308 + 2 * rimWidth, 308 + 2 * rimWidth, 62 + rimWidth));
  fullRim.addPath(innerFace);
  const glassSide = roundedRect(51, 51.5, 320.8, 322.5, 68);
  const outlineLength = 2 * (308 + 308) - (8 - 2 * Math.PI) * 62;
  const wordCrop = { x: 765, y: 290, width: 875, height: 294 };
  const glyphs = [[767, 1035], [1053, 1325], [1327, 1573], [1583, 1637]];
  // The contacts follow the three moves in the original brand outro.
  const moves = [
    { x: 210, y: 132, at: .87, drift: -30, lift: 108, white: false },
    { x: 287, y: 286, at: 1.18, drift: 36, lift: 112, white: true },
    { x: 133, y: 209, at: 1.55, drift: -44, lift: 114, white: false },
  ];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let wordMask;
  let began;

  function roundedRect(x, y, w, h, r) {
    const path = new Path2D();
    path.moveTo(x + r, y);
    path.arcTo(x + w, y, x + w, y + h, r);
    path.arcTo(x + w, y + h, x, y + h, r);
    path.arcTo(x, y + h, x, y, r);
    path.arcTo(x, y, x + w, y, r);
    path.closePath();
    return path;
  }

  const clamp = p => Math.max(0, Math.min(1, p));
  const part = (t, from, to) => clamp((t - from) / (to - from));
  const easeOut = p => 1 - (1 - p) ** 3;

  function paintGradient(gradient, stops) {
    for (const [stop, tint] of stops) gradient.addColorStop(stop, tint);
    return gradient;
  }

  function line(x1, y1, x2, y2, tint, width) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = tint;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function oval(x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }

  function glassRim() {
    const texture = document.createElement('canvas');
    const detail = 1.5;
    const size = unit * detail;
    texture.width = texture.height = size;
    const surface = texture.getContext('2d');
    const image = surface.createImageData(size, size);
    for (let row = 0; row < size; row++) {
      const y = (row + .5) / detail;
      const roundY = Math.abs(y - origin.y) - 92;
      for (let col = 0; col < size; col++) {
        const x = (col + .5) / detail;
        const roundX = Math.abs(x - origin.x) - 92;
        const distance = Math.hypot(Math.max(0, roundX), Math.max(0, roundY)) +
          Math.min(Math.max(roundX, roundY), 0) - 62;
        const coverage = clamp((rimWidth - Math.abs(distance)) * detail + .5);
        if (!coverage) continue;

        // Two polished lips surround a darker, transmitting band of glass.
        const across = clamp((distance + rimWidth) / (2 * rimWidth));
        const key = Math.exp(-(((x - 77) / 221) ** 2 + ((y - 62) / 133) ** 2));
        const bounce = Math.exp(-(((x - 76) / 121) ** 2 + ((y - 361) / 79) ** 2));
        const coolFill = Math.exp(-(((x - 369) / 45) ** 2 + ((y - 267) / 140) ** 2));
        const body = (.29 + .32 * key + .24 * bounce + .18 * coolFill) *
          (.77 + .23 * Math.cos((across - .66) * Math.PI));
        const outer = Math.exp(-(((across - .90) / .067) ** 2));
        const inner = Math.exp(-(((across - .104) / .062) ** 2));
        const shoulder = Math.exp(-(((across - .69) / .19) ** 2)) * (.25 * key + .17 * bounce);
        const reflections = outer * (.32 + .77 * key + .54 * bounce) +
          inner * (.38 + .35 * key + .33 * bounce + .18 * coolFill) + shoulder;
        const pixel = (row * size + col) * 4;
        image.data[pixel] = 34 + body * 111 + reflections * 150;
        image.data[pixel + 1] = 34 + body * 101 + reflections * 154;
        image.data[pixel + 2] = 81 + body * 139 + reflections * 126;
        image.data[pixel + 3] = coverage * (202 + 53 * Math.min(1, reflections));
      }
    }
    surface.putImageData(image, 0, 0);
    return texture;
  }

  const rim = glassRim();
  const rimReveal = document.createElement('canvas');
  rimReveal.width = rimReveal.height = rim.width;
  const rimMask = rimReveal.getContext('2d');

  function stoneMaterial(white, useButtonLighting = false) {
    const texture = document.createElement('canvas');
    const size = 144;
    const radius = size / 2 - 1;
    texture.width = texture.height = size;
    const surface = texture.getContext('2d');
    const image = surface.createImageData(size, size);
    const tones = white
      ? [[131, 151, 201], [105, 91, 54], [52, 48, 36], [77, 71, 53], [28, 35, 49]]
      : [[4, 5, 17], [12, 12, 31], [61, 56, 103], [205, 156, 255], [28, 45, 89]];

    // Each pixel is lit using the normal of the rounded face of the stone.
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x + .5 - size / 2) / radius;
        const ny = (y + .5 - size / 2) / radius;
        const length = Math.hypot(nx, ny);
        const opacity = clamp((1 - length) * radius + .55);
        if (!opacity) continue;
        const nz = Math.sqrt(Math.max(0, 1 - length * length));
        const diffuse = clamp(-.52 * nx - .58 * ny + .63 * nz);
        const shine = useButtonLighting
          ? clamp(-.36 * nx - .47 * ny + .81 * nz) ** 29
          : .67 * Math.exp(-(((nx + .31 + .50 * (ny + .48)) / .40) ** 2 + ((ny + .48) / .22) ** 2));
        const edge = (1 - nz) ** (useButtonLighting ? 2.2 : 2.9);
        const keyRim = edge * clamp(.24 - .57 * nx - .72 * ny);
        const bouncedRim = edge * clamp(.10 + .44 * nx + .62 * ny);
        const pixel = (y * size + x) * 4;
        for (let channel = 0; channel < 3; channel++) {
          image.data[pixel + channel] = tones[0][channel] + tones[1][channel] * diffuse +
            tones[2][channel] * shine + tones[3][channel] * keyRim + tones[4][channel] * bouncedRim;
        }
        image.data[pixel + 3] = opacity * 255;
      }
    }
    surface.putImageData(image, 0, 0);
    return texture;
  }

  const stoneTextures = { black: stoneMaterial(false), white: stoneMaterial(true) };
  const buttonStone = intro.querySelector('[data-intro-button-stone]');
  buttonStone.getContext('2d')?.drawImage(stoneMaterial(true, true), 0, 0, buttonStone.width, buttonStone.height);

  function lightThread(t) {
    const draw = easeOut(part(t, .07, .54));
    if (!draw) return;
    const shine = .38 + .62 * (1 - part(t, .55, 1.16));
    const reach = -18 + 227 * draw;
    ctx.save();
    const silk = paintGradient(ctx.createLinearGradient(0, 0, reach + 1, 0), [
      [0, '#9389ff00'], [.36, '#a8a3ff5f'], [.70, '#c8afffd5'], [.9, '#f1e8ff'], [1, '#cbdfff'],
    ]);
    ctx.strokeStyle = silk;
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#a993ff';
    for (let trace = 0; trace < 3; trace++) {
      ctx.beginPath();
      for (let i = 0; i < 25; i++) {
        const f = i / 24 * draw;
        const x = -18 + 227 * f;
        const y = origin.y + (44 - trace * 23) * (1 - f) * Math.cos(f * Math.PI * .82);
        if (!i) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.globalAlpha = shine * (trace === 1 ? .92 : .37);
      ctx.lineWidth = trace === 1 ? 1.5 : .65;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFootReflection(t) {
    const strength = easeOut(part(t, .50, 1.05));
    ctx.save();
    ctx.translate(0, 366);
    ctx.scale(1, .18);
    ctx.globalAlpha *= strength;
    ctx.fillStyle = paintGradient(ctx.createRadialGradient(204, 27, 16, 204, 27, 190), [
      [0, '#161431dd'], [.61, '#1012297d'], [1, '#10122900'],
    ]);
    ctx.fillRect(10, -163, 388, 380);
    ctx.fillStyle = paintGradient(ctx.createRadialGradient(106, 52, 0, 112, 66, 108), [
      [0, '#ddd0ff9c'], [.15, '#9d7bfa85'], [.42, '#7c52e54d'], [1, '#6d4adf00'],
    ]);
    ctx.fillRect(3, -42, 220, 221);
    ctx.restore();

    // A short, blurred mirror of the glass itself gives the plate a point of contact.
    const detail = rim.width / unit;
    ctx.save();
    ctx.translate(0, 375);
    ctx.scale(1, -.29);
    ctx.filter = 'blur(2.5px)';
    ctx.globalAlpha *= .22 * strength;
    ctx.drawImage(rim, 0, 299 * detail, rim.width, 70 * detail, 0, -70, unit, 70);
    ctx.restore();
  }

  function drawRim(amount) {
    if (amount === 1) {
      ctx.drawImage(rim, 0, 0, unit, unit);
      return;
    }
    const detail = rim.width / unit;
    rimMask.setTransform(1, 0, 0, 1, 0, 0);
    rimMask.globalCompositeOperation = 'copy';
    rimMask.drawImage(rim, 0, 0);
    rimMask.setTransform(detail, 0, 0, detail, 0, 0);
    rimMask.globalCompositeOperation = 'destination-in';
    const half = outlineLength / 2;
    const trace = half * amount;
    rimMask.setLineDash([trace, half - trace]);
    rimMask.lineDashOffset = trace * .5 - 92;
    rimMask.lineCap = 'round';
    rimMask.lineWidth = 16;
    rimMask.stroke(face);
    ctx.drawImage(rimReveal, 0, 0, unit, unit);
  }

  function drawFrame(t) {
    const amount = easeOut(part(t, .26, .91));
    if (!amount) return;
    ctx.save();
    ctx.globalAlpha = amount;
    drawFootReflection(t);
    ctx.fillStyle = paintGradient(ctx.createLinearGradient(75, 59, 350, 370), [
      [0, '#30245da1'], [.43, '#12132d9c'], [.76, '#181630b8'], [1, '#574788d4'],
    ]);
    ctx.fill(glassSide);
    ctx.fillStyle = paintGradient(ctx.createLinearGradient(90, 48, 329, 392), [
      [0, '#4138777d'], [.40, '#17173586'], [.69, '#1516306c'], [1, '#29235369'],
    ]);
    ctx.fill(face);

    ctx.save();
    ctx.clip(face);
    ctx.fillStyle = paintGradient(ctx.createRadialGradient(65, 323, 0, 65, 323, 212), [
      [0, '#9f6cfa70'], [.25, '#784dc840'], [.56, '#5b3ba41c'], [1, '#45319000'],
    ]);
    ctx.fillRect(56, 55, 308, 308);
    const sweep = part(t, 1.54, 2.34);
    if (sweep > 0 && sweep < 1) {
      const light = -170 + sweep * 560;
      ctx.fillStyle = paintGradient(ctx.createLinearGradient(light - 70, 72, light + 94, 202), [
        [0, '#b0bcfd00'], [.32, '#ae91e902'], [.53, '#f3eaff30'], [.66, '#c0a7fa11'], [1, '#a8b8fa00'],
      ]);
      ctx.fillRect(56, 55, 308, 308);
    }
    ctx.restore();

    drawRim(amount);
    if (sweep > 0 && sweep < 1) {
      const light = -70 + sweep * 455;
      ctx.fillStyle = paintGradient(ctx.createLinearGradient(light - 36, 22, light + 30, 60), [
        [0, '#f5efff00'], [.43, '#e7d2ff1a'], [.55, '#faf0ff8c'], [.68, '#ddc1ff23'], [1, '#f5efff00'],
      ]);
      ctx.fill(fullRim, 'evenodd');
    }
    ctx.restore();
  }

  function drawGrid(t) {
    const seed = easeOut(part(t, .11, .24));
    if (!seed) return;
    ctx.save();
    // The original mark joins the grid and rim at the inner bevel.
    ctx.clip(innerFace);
    ctx.shadowBlur = 4.5;
    ctx.shadowColor = '#b193f080';
    ctx.lineCap = 'round';
    for (let index = 0; index < grid.length; index++) {
      const center = index === 1;
      const reach = easeOut(part(t, center ? .23 : .39, center ? .62 : .76));
      if (!reach) continue;
      const span = 154 * reach;
      const v = [grid[index], origin.y - span, grid[index], origin.y + span];
      const h = [origin.x - span, rows[index], origin.x + span, rows[index]];
      line(...v, '#9c80d977', 2.9);
      line(...h, '#9c80d977', 2.9);
      const highlight = center ? '#f2e9ffeb' : '#ddd6f8d9';
      line(...v, highlight, 1.4);
      line(...h, highlight, 1.4);
    }
    const glow = paintGradient(ctx.createRadialGradient(origin.x, origin.y, 1, origin.x, origin.y, 17), [
      [0, '#f5faffbe'], [.27, '#bcd8ffc2'], [1, '#96b8ff00'],
    ]);
    ctx.globalAlpha = seed;
    ctx.fillStyle = glow;
    ctx.fillRect(origin.x - 17, origin.y - 17, 34, 34);
    oval(origin.x, origin.y, 8.9 * seed, 8.9 * seed);
    ctx.fillStyle = '#121730';
    ctx.fill();
    ctx.strokeStyle = '#e9e2ffdd';
    ctx.lineWidth = 1.75;
    ctx.stroke();
    ctx.restore();
  }

  function drawStone(t, move) {
    const launch = move.at - .27;
    const fly = part(t, launch, move.at);
    if (!fly) return;

    const since = t - move.at;
    const airborne = 1 - fly * fly;
    const rebound = since > 0 && since < .18 ? Math.sin(since / .18 * Math.PI) * 3 * (1 - since / .21) : 0;
    const height = move.lift * airborne + rebound;
    const visibility = easeOut(part(t, launch, launch + .115));

    ctx.save();
    if (since >= 0 && since < .48) {
      const contact = since / .48;
      oval(move.x, move.y, 30 + contact * 62, 29 + contact * 60);
      ctx.globalAlpha = (1 - contact) ** 2 * .7;
      ctx.strokeStyle = move.white ? '#e5efff' : '#aeccff';
      ctx.lineWidth = 1.2;
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#a1baff';
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = visibility * (.38 - .21 * airborne);
    ctx.fillStyle = paintGradient(ctx.createRadialGradient(move.x + 5, move.y + 7, 5, move.x + 7, move.y + 10, 39), [
      [0, '#080b1d'], [.46, '#0a112a94'], [1, '#0d122300'],
    ]);
    ctx.fillRect(move.x - 37, move.y - 31, 83, 79);

    ctx.globalAlpha = visibility;
    ctx.translate(move.x + move.drift * airborne, move.y - height);
    const scale = 1 + .13 * airborne;
    const squash = since >= 0 && since < .09 ? .02 * (1 - since / .09) : 0;
    ctx.scale(scale + squash * .5, scale - squash);
    ctx.drawImage(stoneTextures[move.white ? 'white' : 'black'], -34, -34, 68, 68);
    ctx.restore();
  }

  function shadeLetterEdge(target, silhouette, dx, dy, tint) {
    const edge = document.createElement('canvas');
    edge.width = silhouette.width;
    edge.height = silhouette.height;
    const layer = edge.getContext('2d');
    layer.drawImage(silhouette, 0, 0);
    layer.globalCompositeOperation = 'destination-out';
    layer.drawImage(silhouette, dx, dy);
    layer.globalCompositeOperation = 'source-in';
    layer.fillStyle = tint;
    layer.fillRect(0, 0, edge.width, edge.height);
    target.globalCompositeOperation = 'source-atop';
    target.drawImage(edge, 0, 0);
  }

  function prepareWordmark() {
    if (!intro.open || !source.naturalWidth) return;
    const crop = wordCrop;
    const tile = document.createElement('canvas');
    tile.width = crop.width;
    tile.height = crop.height;
    const mask = tile.getContext('2d', { willReadFrequently: true });
    mask.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
    const image = mask.getImageData(0, 0, crop.width, crop.height);
    const pixels = image.data;
    // Use the ink silhouette from the original mark, as its outro renderer does.
    for (let i = 0; i < pixels.length; i += 4) {
      const shade = .2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2];
      pixels[i + 3] *= clamp((248 - shade) / 242);
    }
    mask.putImageData(image, 0, 0);
    const lettering = tile.cloneNode();
    const sides = lettering.getContext('2d');
    for (let offset = 6; offset >= 1; offset--) sides.drawImage(tile, offset * .45, offset);
    sides.globalCompositeOperation = 'source-in';
    sides.fillStyle = paintGradient(sides.createLinearGradient(30, 18, 400, crop.height), [
      [0, '#c0acd9'], [.42, '#8676ae'], [.80, '#555e92'], [1, '#6b6ba2'],
    ]);
    sides.fillRect(0, 0, crop.width, crop.height);

    const front = tile.cloneNode();
    const surface = front.getContext('2d');
    surface.drawImage(tile, 0, 0);
    surface.globalCompositeOperation = 'source-in';
    surface.fillStyle = paintGradient(surface.createLinearGradient(73, 16, 220, crop.height), [
      [0, '#fffcff'], [.32, '#f2ecff'], [.64, '#dad5f4'], [.87, '#c9d0eb'], [1, '#d4def7'],
    ]);
    surface.fillRect(0, 0, crop.width, crop.height);
    surface.globalCompositeOperation = 'source-atop';
    surface.fillStyle = paintGradient(surface.createLinearGradient(323, -70, 550, 310), [
      [0, '#fff7ff00'], [.31, '#fff7ff00'], [.50, '#fff7ff4d'], [.73, '#fff7ff08'], [1, '#fff7ff00'],
    ]);
    surface.fillRect(0, 0, crop.width, crop.height);
    shadeLetterEdge(surface, tile, 2, 3, '#fffafff4');
    shadeLetterEdge(surface, tile, -.8, -2.7, '#9c92c4a8');
    sides.globalCompositeOperation = 'source-over';
    sides.drawImage(front, 0, 0);
    wordMask = lettering;
    intro.setAttribute('data-brand-wordmark', '');
    render(time(performance.now()));
  }

  function drawWordmark(t) {
    if (!wordMask || !wordCanvas.width || !wordCanvas.height) return;
    const crop = wordCrop;
    word.setTransform(wordCanvas.width / crop.width, 0, 0, wordCanvas.height / crop.height, 0, 0);
    word.clearRect(0, 0, crop.width, crop.height);
    glyphs.forEach(([left, right], index) => {
      const start = 1.93 + index * .048;
      const reveal = easeOut(part(t, start, start + .34));
      if (!reveal) return;
      const x = left - crop.x;
      word.globalAlpha = reveal;
      word.drawImage(wordMask, x, 0, right - left, crop.height,
        x - (1 - reveal) * 27, 0, right - left, crop.height);
    });
    word.globalAlpha = 1;
    const scan = part(t, 1.99, 2.5);
    if (scan > 0 && scan < 1) {
      const center = -170 + scan * 1170;
      word.save();
      word.globalCompositeOperation = 'source-atop';
      word.fillStyle = paintGradient(word.createLinearGradient(center - 74, 10, center + 83, 130), [
        [0, '#f9f6ff00'], [.44, '#f9f6ff00'], [.57, '#f9f6ff58'], [.7, '#f9f6ff1b'], [1, '#f9f6ff00'],
      ]);
      word.fillRect(0, 0, crop.width, crop.height);
      word.restore();
    }
  }

  function render(t) {
    if (!canvas.width || !canvas.height) return;
    ctx.setTransform(canvas.width / unit, 0, 0, canvas.height / unit, 0, 0);
    ctx.clearRect(0, 0, unit, unit);
    ctx.save();
    const zoom = .88 + .12 * easeOut(part(t, .04, .76)) - .075 * easeOut(part(t, 1.73, 2.29));
    ctx.translate(origin.x, origin.y);
    ctx.scale(zoom, zoom);
    ctx.translate(-origin.x, -origin.y);
    lightThread(t);
    drawFrame(t);
    drawGrid(t);
    for (const move of moves) drawStone(t, move);
    ctx.restore();
    drawWordmark(t);
  }

  function time(now) {
    return reduce.matches || began === undefined ? still : Math.min(still, Math.max(0, now - began) / 1000);
  }

  function tick(now) {
    frame = 0;
    const t = time(now);
    render(t);
    if (t < still && intro.open) frame = requestAnimationFrame(tick);
    else intro.dispatchEvent(new Event('brand-intro-finished'));
  }

  function fit() {
    const resolution = Math.min(devicePixelRatio || 1, 2);
    for (const layer of [canvas, wordCanvas]) {
      const width = Math.round(layer.clientWidth * resolution);
      const height = Math.round(layer.clientHeight * resolution);
      if (layer.width !== width || layer.height !== height) {
        layer.width = width;
        layer.height = height;
      }
    }
    render(time(performance.now()));
  }

  function onMotionChange() {
    if (!frame || !reduce.matches) return;
    cancelAnimationFrame(frame);
    tick(performance.now());
  }

  intro.setAttribute('data-brand-art', '');
  const resize = new ResizeObserver(fit);
  resize.observe(canvas);
  resize.observe(wordCanvas);
  fit();
  if (source.complete) prepareWordmark();
  else source.addEventListener('load', prepareWordmark, { once: true });
  intro.addEventListener('brand-intro-start', event => {
    began = performance.now() - event.detail * 1000;
    intro.setAttribute('data-brand-playing', '');
    render(time(performance.now()));
    frame = requestAnimationFrame(tick);
  }, { once: true });
  reduce.addEventListener('change', onMotionChange);
  intro.addEventListener('close', () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    reduce.removeEventListener('change', onMotionChange);
  }, { once: true });
})();
