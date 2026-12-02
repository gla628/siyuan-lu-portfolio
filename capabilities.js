(() => {
  'use strict';

  const marquee = document.querySelector('[data-capability-marquee]');
  if (!marquee) return;

  const viewport = marquee.querySelector('.capability-rail');
  const cards = marquee.querySelector('.capability-cards');
  const root = document.documentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const copy = cards.cloneNode(true);
  copy.setAttribute('aria-hidden', 'true');
  for (const card of copy.children) card.removeAttribute('id');
  cards.after(copy);

  let paused = [...cards.children].some(card => location.hash === `#${card.id}`);
  let visible = false;
  let hovering = false;
  let touching = false;
  let touchedCard;
  let touchTimer = 0;
  let frame = 0;
  let lastTime = 0;
  let position = 0;
  let cycleWidth = 0;

  function advance(now) {
    const seconds = Math.min(now - lastTime, 60) / 1000;
    const pixelsPerSecond = hovering ? 29 : 64;
    position = (position + seconds * pixelsPerSecond) % cycleWidth;
    viewport.scrollLeft = position;
    lastTime = now;
    frame = requestAnimationFrame(advance);
  }

  function syncPlayback() {
    const focused = document.activeElement;
    const keyboardFocus = viewport.contains(focused) && focused.matches(':focus-visible');
    const entered = !root.dataset.brandEntry || root.dataset.brandEntry === 'entered';
    const revealed = !root.hasAttribute('data-assembly') || viewport.dataset.buildStage === 'done';
    const playing = entered && revealed && cycleWidth > 0 && visible && !paused &&
      !reducedMotion.matches && !touching && !keyboardFocus && !document.hidden;
    if (playing && !frame) {
      position = viewport.scrollLeft % cycleWidth;
      lastTime = performance.now();
      frame = requestAnimationFrame(advance);
    } else if (!playing && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function syncMotionPreference() {
    copy.hidden = reducedMotion.matches;
    viewport.toggleAttribute('data-autoplay', !reducedMotion.matches);
    syncPlayback();
  }
  reducedMotion.addEventListener('change', syncMotionPreference);

  for (const card of viewport.querySelectorAll('.capability-card')) {
    card.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') card.setAttribute('data-capability-hover', '');
    });
    card.addEventListener('pointerleave', () => card.removeAttribute('data-capability-hover'));
  }

  viewport.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') hovering = true;
  });
  viewport.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') hovering = false;
  });
  viewport.addEventListener('focusin', syncPlayback);
  viewport.addEventListener('focusout', () => requestAnimationFrame(syncPlayback));
  viewport.addEventListener('keydown', () => requestAnimationFrame(syncPlayback));
  viewport.addEventListener('click', event => {
    if (reducedMotion.matches || !event.target.closest('.capability-card')) return;
    paused = !paused;
    syncPlayback();
  });
  viewport.addEventListener('touchstart', event => {
    clearTimeout(touchTimer);
    touchedCard?.removeAttribute('data-capability-touch');
    touchedCard = event.target.closest('.capability-card');
    touchedCard?.setAttribute('data-capability-touch', '');
    touching = true;
    syncPlayback();
  }, { passive: true });
  function resumeAfterSwipe(event) {
    if (event.touches.length) return;
    touchTimer = setTimeout(() => {
      touchedCard?.removeAttribute('data-capability-touch');
      touchedCard = null;
      touching = false;
      syncPlayback();
    }, 750);
  }
  viewport.addEventListener('touchend', resumeAfterSwipe, { passive: true });
  viewport.addEventListener('touchcancel', resumeAfterSwipe, { passive: true });
  document.addEventListener('visibilitychange', syncPlayback);

  const assembly = new MutationObserver(syncPlayback);
  assembly.observe(root, { attributeFilter: ['data-assembly', 'data-brand-entry'] });
  assembly.observe(viewport, { attributeFilter: ['data-build-stage'] });

  new ResizeObserver(() => {
    cycleWidth = cards.getBoundingClientRect().width;
    syncPlayback();
  }).observe(cards);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  }).observe(viewport);

  syncMotionPreference();
})();
