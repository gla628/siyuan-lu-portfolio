'use strict';

(() => {
  const video = document.querySelector('#film-player');
  const options = [...document.querySelectorAll('.film-option')];
  const title = document.querySelector('#current-film-title');
  const description = document.querySelector('[data-film-description]');
  const original = document.querySelector('[data-film-original]');
  const positions = new Map();
  let selected = options[0];
  let objectURL;

  function decodeChunk(element) {
    const encoded = element.textContent;
    if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(encoded);
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  }

  function attachSource(option) {
    const previous = objectURL;
    const chunks = [...document.querySelectorAll(`[data-film-bytes="${option.dataset.film}"]`)];
    objectURL = chunks.length ? URL.createObjectURL(new Blob(chunks.map(decodeChunk), { type: 'video/mp4' })) : null;
    const source = objectURL || option.dataset.source;
    original.href = source;
    video.preload = 'metadata';
    video.src = source;
    if (previous) URL.revokeObjectURL(previous);
  }

  function selectFilm(option) {
    if (option === selected) {
      if (!video.hasAttribute('src')) attachSource(option);
      return;
    }

    if (video.ended) positions.delete(selected);
    else if (video.currentTime > 0) positions.set(selected, video.currentTime);

    video.pause();
    selected.setAttribute('aria-pressed', 'false');
    selected = option;
    selected.setAttribute('aria-pressed', 'true');
    title.textContent = option.querySelector('.film-name').textContent;
    description.replaceChildren(option.querySelector('template').content.cloneNode(true));
    video.style.setProperty('--film-aspect', option.dataset.aspect);
    video.poster = option.querySelector('img').src;
    attachSource(option);
  }

  video.addEventListener('loadedmetadata', () => {
    const position = positions.get(selected);
    if (position && position < video.duration) video.currentTime = position;
  });

  for (const option of options) {
    option.addEventListener('click', () => {
      const cue = option !== selected && (video.paused || video.ended);
      selectFilm(option);
      if (cue) document.dispatchEvent(new CustomEvent('portfolio-cue', { detail: 'choose' }));
    });
  }

  function filmForAnchor(hash) {
    return options.find(option => hash === '#' + option.id);
  }

  window.addEventListener('hashchange', () => {
    const film = filmForAnchor(location.hash);
    if (film) selectFilm(film);
  });
  const requested = new URLSearchParams(location.search).get('film');
  const requestedFilm = filmForAnchor(location.hash) || options.find(option => option.dataset.film === requested);
  if (requestedFilm) selectFilm(requestedFilm);

  if (!selected.dataset.source && !video.hasAttribute('src')) {
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        if (!video.hasAttribute('src')) attachSource(selected);
        observer.disconnect();
      }, { rootMargin: '500px 0px' });
      observer.observe(video);
    } else {
      attachSource(selected);
    }
  }
})();
