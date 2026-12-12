(() => {
  'use strict';

  const STORAGE_KEY = 'tf2grand_redeemed_promos_v1';
  const byId = id => document.getElementById(id);

  const readRedemptions = () => {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch (_) { return {}; }
  };

  const writeRedemptions = value => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); return true; }
    catch (_) { return false; }
  };

  const setStatus = (node, message, kind = '') => {
    if (!node) return;
    node.textContent = message;
    node.classList.toggle('is-success', kind === 'success');
    node.classList.toggle('is-error', kind === 'error');
  };

  const blockedByActiveGame = () =>
    (typeof CaseBattle !== 'undefined' && CaseBattle.running) ||
    (typeof isSpinning !== 'undefined' && isSpinning) ||
    (typeof isFlipping !== 'undefined' && isFlipping) ||
    (typeof Upgrader !== 'undefined' && Upgrader.upgrading) ||
    (typeof Champion !== 'undefined' && Champion.battleRunning) ||
    (typeof Blackjack !== 'undefined' && Blackjack.running);

  async function redeemPromoCode(input, status) {
    if (!input) return;
    const code = input.value.trim().toUpperCase();
    if (!code) return setStatus(status, 'Enter a promo code first.', 'error');

    const session=window.TF2GRAND_ACCOUNT?.getSession();
    if(session){
      try { await window.TF2GRAND_ACCOUNT.api('/api/tf2grand/economy/promo',{method:'POST',token:session.token,body:{code}});
        if(window.TF2GRAND_ACCOUNT.getSession()?.token!==session.token)return;
        input.value=''; setStatus(status,'Code redeemed to your account.','success'); await window.TF2GRAND_ECONOMY.refresh();
      } catch(e){setStatus(status,e.message,'error');} return;
    }
    const codes = window.TF2GRAND_PROMO_CODES;
    const reward = codes && Object.prototype.hasOwnProperty.call(codes, code) ? codes[code] : null;
    if (!reward || typeof reward !== 'object' || Array.isArray(reward))
      return setStatus(status, 'That promo code is not valid.', 'error');
    if (blockedByActiveGame())
      return setStatus(status, 'Finish your active game before redeeming a promo code.', 'error');

    const coinsReward = reward.coins === undefined ? 0 : Number(reward.coins);
    const rawItems = reward.items === undefined ? [] : reward.items;
    const maxRedemptions = reward.maxRedemptions === undefined ? 1 : Number(reward.maxRedemptions);
    if (!Number.isFinite(coinsReward) || coinsReward < 0 || coinsReward > 1e12 ||
        !Array.isArray(rawItems) || rawItems.length > 100 ||
        !Number.isSafeInteger(maxRedemptions) || maxRedemptions < 1 || maxRedemptions > 100000) {
      return setStatus(status, 'This promo code has an invalid reward configuration.', 'error');
    }

    const items = [];
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !String(raw.name || '').trim())
        return setStatus(status, 'This promo code contains an invalid item reward.', 'error');
      const price = raw.price === undefined ? 0 : Number(raw.price);
      if (!Number.isFinite(price) || price < 0 || price > 1e12)
        return setStatus(status, 'This promo code contains an invalid item value.', 'error');
      items.push({
        name: String(raw.name).trim(),
        rarity: String(raw.rarity || 'common').toLowerCase(),
        price,
        image: String(raw.image || ''),
        ...(typeof raw.paint === 'string' ? { paint: raw.paint } : {}),
        ...(typeof raw.sheen === 'string' ? { sheen: raw.sheen } : {}),
        ...(typeof raw.spell === 'string' ? { spell: raw.spell } : {})
      });
    }
    if (coinsReward <= 0 && items.length === 0)
      return setStatus(status, 'This promo code has no rewards configured.', 'error');

    const redemptions = readRedemptions();
    const used = Math.max(0, Math.floor(Number(redemptions[code]) || 0));
    if (used >= maxRedemptions)
      return setStatus(status, 'You have already redeemed this code the maximum number of times in this browser.', 'error');

    if (typeof coins !== 'number' || !Array.isArray(inventory) ||
        typeof normalizedItem !== 'function' || typeof refreshEconomy !== 'function')
      return setStatus(status, 'The wallet or backpack is not ready yet. Refresh and try again.', 'error');

    // Persist the redemption before mutating the save so a storage failure
    // cannot award a reward without recording its local redemption limit.
    redemptions[code] = used + 1;
    if (!writeRedemptions(redemptions))
      return setStatus(status, 'Your browser could not save the redemption. Check storage settings and try again.', 'error');

    coins = Math.round((coins + coinsReward) * 100) / 100;
    for (const item of items) inventory.push(normalizedItem(item));
    refreshEconomy();
    input.value = '';

    const rewardParts = [];
    if (coinsReward > 0) rewardParts.push(`+⛃ ${coinsReward.toFixed(2)}`);
    if (items.length) rewardParts.push(`${items.length} item${items.length === 1 ? '' : 's'}`);
    setStatus(status, `Code redeemed! You received ${rewardParts.join(' and ')}.`, 'success');
  }

  function bindCodeInput(inputId, buttonId, statusId, formId = '') {
    const input = byId(inputId);
    const button = byId(buttonId);
    const status = byId(statusId);
    const form = formId ? byId(formId) : null;
    if (!input || (!button && !form)) return;

    const redeem = event => {
      event?.preventDefault();
      redeemPromoCode(input, status);
    };
    if (form) form.addEventListener('submit', redeem);
    else button.addEventListener('click', redeem);
    if (!form) input.addEventListener('keydown', event => {
      if (event.key === 'Enter') redeem(event);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    // Existing Promo Codes tab/input.
    bindCodeInput('promo-code-input', 'promo-redeem-btn', 'promo-status');
    // Always-visible Home dashboard input.
    bindCodeInput('grand-dashboard-promo-input', 'grand-dashboard-promo-button', 'grand-dashboard-promo-status', 'grand-dashboard-promo-form');
  });
})();
