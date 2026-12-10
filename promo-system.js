/* TF2GRAND promo redemption integration. Loaded after script.js and promo-codes.js. */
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
  const writeRedemptions = value => localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  const setStatus = (message, kind = '') => {
    const status = byId('promo-status');
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('is-success', kind === 'success');
    status.classList.toggle('is-error', kind === 'error');
  };
  const blockedByActiveGame = () =>
    (typeof CaseBattle !== 'undefined' && CaseBattle.running) ||
    (typeof isSpinning !== 'undefined' && isSpinning) ||
    (typeof isFlipping !== 'undefined' && isFlipping) ||
    (typeof Upgrader !== 'undefined' && Upgrader.upgrading) ||
    (typeof Champion !== 'undefined' && Champion.battleRunning) ||
    (typeof Blackjack !== 'undefined' && Blackjack.running);

  function redeemPromoCode() {
    const input = byId('promo-code-input');
    const button = byId('promo-redeem-btn');
    if (!input || !button) return;
    const code = input.value.trim().toUpperCase();
    if (!code) return setStatus('Enter a promo code first.', 'error');

    const codes = window.TF2GRAND_PROMO_CODES;
    const reward = codes && Object.prototype.hasOwnProperty.call(codes, code) ? codes[code] : null;
    if (!reward || typeof reward !== 'object' || Array.isArray(reward))
      return setStatus('That promo code is not valid.', 'error');
    if (blockedByActiveGame())
      return setStatus('Finish your active game before redeeming a promo code.', 'error');

    const coinsReward = reward.coins === undefined ? 0 : Number(reward.coins);
    const rawItems = reward.items === undefined ? [] : reward.items;
    const maxRedemptions = reward.maxRedemptions === undefined ? 1 : Number(reward.maxRedemptions);
    if (!Number.isFinite(coinsReward) || coinsReward < 0 || coinsReward > 1e12 ||
        !Array.isArray(rawItems) || rawItems.length > 100 ||
        !Number.isSafeInteger(maxRedemptions) || maxRedemptions < 1 || maxRedemptions > 100000) {
      return setStatus('This promo code has an invalid reward configuration.', 'error');
    }
    const items = [];
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !String(raw.name || '').trim())
        return setStatus('This promo code contains an invalid item reward.', 'error');
      const price = raw.price === undefined ? 0 : Number(raw.price);
      if (!Number.isFinite(price) || price < 0 || price > 1e12)
        return setStatus('This promo code contains an invalid item value.', 'error');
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
      return setStatus('This promo code has no rewards configured.', 'error');

    const redemptions = readRedemptions();
    const used = Math.max(0, Math.floor(Number(redemptions[code]) || 0));
    if (used >= maxRedemptions)
      return setStatus('You have already redeemed this code the maximum number of times in this browser.', 'error');

    // All validation is complete before changing the player's save.
    if (typeof coins !== 'number' || !Array.isArray(inventory) ||
        typeof normalizedItem !== 'function' || typeof refreshEconomy !== 'function')
      return setStatus('The wallet or backpack is not ready yet. Refresh and try again.', 'error');

    coins = Math.round((coins + coinsReward) * 100) / 100;
    for (const item of items) inventory.push(normalizedItem(item));
    redemptions[code] = used + 1;
    writeRedemptions(redemptions);
    refreshEconomy();
    input.value = '';
    const rewardParts = [];
    if (coinsReward > 0) rewardParts.push(`+⛃ ${coinsReward.toFixed(2)}`);
    if (items.length) rewardParts.push(`${items.length} item${items.length === 1 ? '' : 's'}`);
    setStatus(`Code redeemed! You received ${rewardParts.join(' and ')}.`, 'success');
  }

  document.addEventListener('DOMContentLoaded', () => {
    const input = byId('promo-code-input');
    const button = byId('promo-redeem-btn');
    if (!input || !button) return;
    button.addEventListener('click', redeemPromoCode);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        redeemPromoCode();
      }
    });
  });
})();
