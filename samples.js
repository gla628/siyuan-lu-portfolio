'use strict';

window.addEventListener('hashchange', () => {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.getClientRects().length) target.scrollIntoView({ block: 'start', behavior: 'instant' });
});

const captureDialog = document.querySelector('.capture-dialog');
if (captureDialog && typeof captureDialog.showModal === 'function') {
  const viewport = captureDialog.querySelector('.capture-scroll');
  const largeImage = viewport.querySelector('img');
  const title = captureDialog.querySelector('h2');
  const zoom = captureDialog.querySelector('[data-capture-zoom]');

  function setOriginalSize(original) {
    viewport.toggleAttribute('data-original-size', original);
    zoom.textContent = original ? '适应窗口' : '原始大小';
    viewport.scrollLeft = 0;
    viewport.scrollTop = 0;
  }

  for (const opener of document.querySelectorAll('[data-enlarge]')) {
    const figure = opener.closest('figure');
    const image = figure?.querySelector('img');
    opener.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      largeImage.src = image?.currentSrc || image?.src || opener.href;
      largeImage.alt = image?.alt ?? opener.dataset.captureAlt ?? '';
      title.textContent = opener.dataset.captureTitle ?? figure?.dataset.captureTitle ?? opener.textContent.trim();
      captureDialog.showModal();
      setOriginalSize(true);
    });
  }
  zoom.addEventListener('click', () => setOriginalSize(!viewport.hasAttribute('data-original-size')));
  captureDialog.querySelector('[data-close-capture]').addEventListener('click', () => captureDialog.close());
  captureDialog.addEventListener('click', event => {
    if (event.target !== captureDialog) return;
    const rect = captureDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) captureDialog.close();
  });
}
