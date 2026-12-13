'use strict';
(() => {
 let main, observer;
 function homeRoute() { return !location.hash || location.hash === '#top'; }
 function syncVisibility(board) {
   const visible = homeRoute();
   board.hidden = !visible;
   if (visible) board.style.removeProperty('display');
   else board.style.setProperty('display', 'none', 'important');
 }
 function mountBillboard() {
  main = document.querySelector('main#top');
  if (!main) return;
  const existing = main.querySelector('.grand-billboard');
  if (existing) {
    if (existing.parentElement !== main) place(existing);
    syncVisibility(existing);
    return;
  }

  const source = window.TF2GRAND_BILLBOARD && typeof window.TF2GRAND_BILLBOARD === 'object'
    ? window.TF2GRAND_BILLBOARD
    : {};
  const config = {
    eyebrow: String(source.eyebrow || 'WORMYARD / PUBLIC NOTICE'),
    title: String(source.title || 'Welcome to TF2GRAND'),
    message: String(source.message || 'Check here for site announcements, event notices, and game updates.'),
    footer: String(source.footer || 'TF2GRAND BULLETIN BOARD'),
    stamp: String(source.stamp || 'NOTICE'),
    accent: /^#[0-9a-f]{6}$/i.test(String(source.accent || '')) ? source.accent : '#f6a548'
  };

  const billboard = document.createElement('aside');
  billboard.className = 'grand-billboard';
  billboard.setAttribute('aria-label', 'Site announcement');
  billboard.style.setProperty('--billboard-accent', config.accent);

  const icon = document.createElement('div');
  icon.className = 'grand-billboard-icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '!';

  const content = document.createElement('div');
  content.className = 'grand-billboard-content';

  const eyebrow = document.createElement('div');
  eyebrow.className = 'grand-billboard-eyebrow';
  eyebrow.textContent = config.eyebrow;

  const title = document.createElement('h3');
  title.className = 'grand-billboard-title';
  title.textContent = config.title;

  const message = document.createElement('p');
  message.className = 'grand-billboard-message';
  message.textContent = config.message;

  const footer = document.createElement('div');
  footer.className = 'grand-billboard-footer';
  footer.textContent = config.footer;
  content.append(eyebrow, title, message, footer);

  const stamp = document.createElement('div');
  stamp.className = 'grand-billboard-stamp';
  stamp.setAttribute('aria-hidden', 'true');
  stamp.textContent = config.stamp;

  billboard.append(icon, content, stamp);

  place(billboard);
  syncVisibility(billboard);
 }
 function place(board) {
   const home = main.querySelector(':scope > .grand-home');
   const intro = main.querySelector(':scope > .intro-grid');
   const anchor = home || main.querySelector(':scope > .feature-section');
   if (anchor) anchor.before(board);
   else if (intro) intro.after(board);
   else main.append(board);
 }
 function start() {
   mountBillboard();
   if (main && !observer) {
     // Observe only direct children: no inventory or wallet redraw polling.
     observer = new MutationObserver(() => {
       if (!main.querySelector(':scope > .grand-billboard')) mountBillboard();
     });
     observer.observe(main, {childList: true});
   }
 }
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
 else start();
 window.addEventListener('hashchange', mountBillboard);
 window.addEventListener('tf2grand:accountchange', mountBillboard);
 window.TF2GRAND_BILLBOARD_STATUS = () => {
   const board = document.querySelector('main#top > .grand-billboard');
   return {version:'5g-bulletin-r2', configured:!!window.TF2GRAND_BILLBOARD, mounted:!!board,
     home:homeRoute(), visible:!!board && board.getClientRects().length > 0};
 };
})();
