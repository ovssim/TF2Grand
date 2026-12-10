'use strict';
(() => {
  const profile = document.getElementById('grand-profile');
  if (!profile) {
    console.warn('[TF2GRAND] Promo placement: dashboard profile was not found.');
    return;
  }

  const tabs = profile.querySelector('.grand-profile-tabs');
  const content = profile.querySelector('.grand-profile-content');
  if (!tabs || !content) {
    console.warn('[TF2GRAND] Promo placement: profile tabs/content were not found.');
    return;
  }

  const isRedeemControl = (node) => {
    const label = [
      node.textContent,
      node.id,
      node.className,
      node.getAttribute('aria-label'),
      node.getAttribute('name'),
      node.getAttribute('data-action')
    ].filter(Boolean).join(' ').toLowerCase();
    return /redeem|promo/.test(label);
  };

  const hasInput = (node) => Boolean(node.querySelector('input:not([type="hidden"])'));
  const hasRedeem = (node) => [...node.querySelectorAll('button, input[type="submit"], [role="button"]')].some(isRedeemControl);
  const promoText = (node) => /promo\s*code|redeem\s*code|promo/i.test(node.textContent || '');

  function findPromoSection() {
    const explicit = [...document.querySelectorAll(
      '[data-promo-section], #promo-section, #promo-codes-section, .promo-section, .promo-codes-section'
    )].find(node => hasInput(node) && (hasRedeem(node) || promoText(node)));
    if (explicit) return explicit;

    const inputs = [...document.querySelectorAll('input:not([type="hidden"])')];
    const promoInput = inputs.find(input => {
      const label = [input.id, input.name, input.placeholder, input.getAttribute('aria-label'), input.className]
        .filter(Boolean).join(' ').toLowerCase();
      return /promo|coupon|redeem/.test(label);
    });

    const redeemButton = [...document.querySelectorAll('button, input[type="submit"], [role="button"]')]
      .find(isRedeemControl);

    // Start with the known promo input or redeem button, then climb only to a
    // meaningful section/panel containing both controls. Existing handlers and
    // input IDs remain untouched because the original DOM node is moved intact.
    for (const start of [promoInput, redeemButton].filter(Boolean)) {
      let node = start.parentElement;
      let fallback = null;
      while (node && node !== document.body && node !== document.documentElement) {
        if (hasInput(node) && hasRedeem(node) && promoText(node)) {
          const structural = node.tagName === 'SECTION' ||
            /promo|feature-section|panel|card|box/i.test(String(node.className || '')) ||
            node.hasAttribute('data-promo-section');
          if (structural) return node;
          fallback = fallback || node;
        }
        node = node.parentElement;
      }
      if (fallback) return fallback;
    }
    return null;
  }

  function installStyles() {
    if (document.getElementById('grand-promo-profile-styles')) return;
    const style = document.createElement('style');
    style.id = 'grand-promo-profile-styles';
    style.textContent = `
      .grand-profile-content > .grand-profile-promo-panel {
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        margin: 0;
      }
      /* The dashboard router captured top-level sections before this section
         was moved. Keep it visible inside the profile when the profile is open. */
      .grand-profile-content > .grand-profile-promo-panel.grand-page-off {
        display: block !important;
      }
      .grand-profile-content > .grand-profile-promo-panel.grand-profile-hidden {
        display: none !important;
      }
      .grand-profile-promo-panel input:not([type="hidden"]) {
        max-width: 100%;
        box-sizing: border-box;
      }
      .grand-profile-tabs [data-profile].grand-promo-tab {
        white-space: nowrap;
      }
    `;
    document.head.appendChild(style);
  }

  function syncProfile(activeId) {
    [...content.children].forEach(section => {
      if (section.id) section.classList.toggle('grand-profile-hidden', section.id !== activeId);
    });
    tabs.querySelectorAll('[data-profile]').forEach(button => {
      const active = button.dataset.profile === activeId;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
  }

  function install() {
    const promo = findPromoSection();
    if (!promo) {
      console.warn('[TF2GRAND] Promo placement: could not find the existing promo code input and redeem button. The promo system may not be installed or its controls may use different labels.');
      return;
    }

    const existingTab = tabs.querySelector('[data-profile="' + CSS.escape(promo.id || 'promo-codes-section') + '"]');
    if (promo.parentElement === content && existingTab) return;

    if (!promo.id) promo.id = 'promo-codes-section';
    promo.classList.add('grand-profile-promo-panel', 'grand-profile-hidden');
    content.appendChild(promo);
    installStyles();

    let promoTab = tabs.querySelector('[data-profile="' + CSS.escape(promo.id) + '"]');
    if (!promoTab) {
      promoTab = document.createElement('button');
      promoTab.type = 'button';
      promoTab.className = 'grand-promo-tab';
      promoTab.dataset.profile = promo.id;
      promoTab.setAttribute('role', 'tab');
      promoTab.setAttribute('aria-selected', 'false');
      promoTab.textContent = 'Promo Codes';
      tabs.appendChild(promoTab);
    }

    // Existing dashboard tabs keep their original handlers. This delegated
    // listener synchronizes the newly added panel after those handlers run.
    if (!tabs.dataset.promoSyncBound) {
      tabs.dataset.promoSyncBound = '1';
      tabs.addEventListener('click', event => {
        const button = event.target.closest('[data-profile]');
        if (!button || !tabs.contains(button)) return;
        requestAnimationFrame(() => syncProfile(button.dataset.profile));
      });
    }

    promoTab.addEventListener('click', () => {
      location.hash = 'grand-profile';
      requestAnimationFrame(() => syncProfile(promo.id));
    });

    // Keep the initial Backpack tab as the default view.
    const selected = tabs.querySelector('[data-profile][aria-selected="true"]');
    syncProfile(selected?.dataset.profile || 'inventory-section');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install, { once: true });
  } else {
    install();
  }
})();
