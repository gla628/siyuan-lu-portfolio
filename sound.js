(() => {
  'use strict';

  const music = document.querySelector('#site-bgm');
  const video = document.querySelector('#film-player');
  const toggle = document.querySelector('[data-site-sound]');
  if (!music || !video || !toggle) return;
  const record = toggle.querySelector('.sound-record');
  const status = toggle.querySelector('[data-sound-status]');

  const preferenceKey = 'siyuan-portfolio-sound';
  const effects = new Map([...document.querySelectorAll('audio[data-sound-cue]')].map(audio => [audio.dataset.soundCue, audio]));
  const gains = { assemble: .11, branch: .12, choose: .15 };
  const spacing = { assemble: 850, branch: 460, choose: 190 };
  const lastCue = new Map();
  let enabled = preference() !== 'off';
  let needsGesture = false;
  let present = true;
  let playing = false;
  let request;
  let resumeTimer;
  let resumeAt = 0;
  let currentCue;

  music.volume = .10;
  for (const [kind, audio] of effects) audio.volume = gains[kind];

  function preference() {
    try { return localStorage.getItem(preferenceKey); }
    catch { return null; }
  }

  function mayPlay() {
    return enabled && present && !document.hidden && (video.paused || video.ended);
  }

  function elapsed(seconds) {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  }

  function paintSwitch() {
    const state = !enabled ? 'off' : needsGesture ? 'blocked' : 'on';
    const mode = !video.paused && !video.ended ? 'video' : state !== 'on' ? state : playing ? 'playing' : 'paused';
    const labels = { video: '作品原声', off: '声音已关', blocked: '开启声音', playing: '播放中', paused: '暂缓播放' };
    if (toggle.dataset.soundState !== state || toggle.dataset.soundMode !== mode) {
      toggle.dataset.soundState = state;
      toggle.dataset.soundMode = mode;
      toggle.setAttribute('aria-pressed', String(state === 'on'));
      toggle.setAttribute('aria-label', `VIBE 知识大赏，${labels[mode]}。${state === 'on' ? '关闭网页声音' : '开启网页声音'}`);
    }
    const time = music.currentTime;
    const fraction = Number.isFinite(music.duration) && music.duration > 0 ? Math.min(1, time / music.duration) : 0;
    record?.style.setProperty('--sound-progress', `${fraction * 360}deg`);
    const label = mode === 'playing' ? elapsed(time) : labels[mode];
    if (status && status.textContent !== label) status.textContent = label;
  }

  function silence() {
    clearTimeout(resumeTimer);
    request = undefined;
    if (!music.paused) music.pause();
    playing = false;
    for (const audio of effects.values()) if (!audio.paused) audio.pause();
    currentCue = undefined;
    paintSwitch();
  }

  function syncMusic() {
    clearTimeout(resumeTimer);
    if (!mayPlay()) {
      silence();
      return;
    }
    if (needsGesture || !music.paused) return;
    const delay = resumeAt - performance.now();
    if (delay > 0) {
      resumeTimer = setTimeout(syncMusic, delay);
      return;
    }
    const attempt = music.play();
    request = attempt;
    attempt.then(() => {
      if (request !== attempt) return;
      request = undefined;
      if (!mayPlay()) silence();
    }, error => {
      if (request !== attempt) return;
      request = undefined;
      if (error.name === 'AbortError') return;
      needsGesture = true;
      paintSwitch();
    });
  }

  function releaseVideo(event) {
    // Native media controls can activate the page without bubbling a click.
    if (enabled && needsGesture && event.type !== 'emptied' && navigator.userActivation?.hasBeenActive) {
      needsGesture = false;
      paintSwitch();
    }
    // Give successive pause and source-change events a single opportunity to resume.
    resumeAt = performance.now() + 175;
    paintSwitch();
    syncMusic();
  }

  function playCue(kind) {
    const effect = effects.get(kind);
    const now = performance.now();
    if (!effect || !mayPlay() || needsGesture || music.paused || now < resumeAt) return;
    if (now - (lastCue.get(kind) ?? -Infinity) < spacing[kind]) return;
    if (currentCue && !currentCue.paused) {
      if (kind === 'assemble') return;
      currentCue.pause();
    }
    lastCue.set(kind, now);
    currentCue = effect;
    effect.currentTime = 0;
    effect.play().catch(() => {});
  }

  function activate(event) {
    if (!event.isTrusted || !enabled || toggle.contains(event.target)) return;
    if (event.type === 'keydown' && (event.repeat || !['Enter', ' '].includes(event.key))) return;
    if (needsGesture) {
      needsGesture = false;
      paintSwitch();
    }
    syncMusic();
  }

  toggle.addEventListener('click', () => {
    enabled = !enabled || needsGesture;
    needsGesture = false;
    try { localStorage.setItem(preferenceKey, enabled ? 'on' : 'off'); }
    catch { /* The switch still applies for this document. */ }
    paintSwitch();
    syncMusic();
  });
  document.addEventListener('click', activate, true);
  document.addEventListener('keydown', activate, true);
  document.addEventListener('portfolio-cue', event => playCue(event.detail));
  for (const type of ['play', 'playing']) video.addEventListener(type, silence);
  for (const type of ['pause', 'ended', 'emptied']) video.addEventListener(type, releaseVideo);
  music.addEventListener('play', () => { if (!mayPlay()) silence(); });
  music.addEventListener('playing', () => { playing = mayPlay(); paintSwitch(); });
  for (const type of ['pause', 'waiting', 'ended', 'emptied', 'error']) {
    music.addEventListener(type, () => { playing = false; paintSwitch(); });
  }
  for (const type of ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked']) {
    music.addEventListener(type, paintSwitch);
  }
  for (const audio of effects.values()) {
    audio.addEventListener('play', () => { if (!mayPlay() || music.paused) audio.pause(); });
  }
  document.addEventListener('visibilitychange', syncMusic);
  window.addEventListener('pagehide', () => {
    present = false;
    silence();
  });
  window.addEventListener('pageshow', () => {
    present = true;
    const saved = preference();
    if (saved !== null) enabled = saved !== 'off';
    paintSwitch();
    syncMusic();
  });
  window.addEventListener('storage', event => {
    if (event.key !== preferenceKey) return;
    enabled = event.newValue !== 'off';
    paintSwitch();
    syncMusic();
  });

  paintSwitch();
  toggle.hidden = false;
  syncMusic();
})();
