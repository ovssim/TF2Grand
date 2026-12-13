'use strict';
(() => {
 function mountBillboard() {
  const home = document.querySelector('.grand-home');
  if (!home || home.querySelector('.grand-billboard')) return;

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

  const balance = home.querySelector('.grand-dashboard-balance');
  const header = home.querySelector('.home-header');
  if (balance) balance.before(billboard);
  else if (header) header.after(billboard);
  else home.prepend(billboard);
 }
 // Deferred scripts can execute before the dashboard creates its Home section.
 mountBillboard();
 if (document.readyState !== "complete") {
   document.addEventListener("DOMContentLoaded", mountBillboard, { once: true });
 }
})();
