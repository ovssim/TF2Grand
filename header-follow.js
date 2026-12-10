'use strict';
(() => {
  const header = document.querySelector('.site-header');
  if (!header) return;

  let spacer = document.getElementById('grand-header-spacer');
  if (!spacer) {
    spacer = document.createElement('div');
    spacer.id = 'grand-header-spacer';
    spacer.setAttribute('aria-hidden', 'true');
    header.insertAdjacentElement('afterend', spacer);
  }

  let lastHeight = 0;
  const syncHeight = () => {
    const height = Math.max(1, Math.ceil(header.getBoundingClientRect().height));
    if (height === lastHeight) return;
    lastHeight = height;
    document.documentElement.style.setProperty('--grand-fixed-header-height', `${height}px`);
    spacer.style.height = `${height}px`;
    spacer.style.minHeight = `${height}px`;
  };

  syncHeight();
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(syncHeight);
    observer.observe(header);
  }
  window.addEventListener('resize', syncHeight, { passive: true });
})();
