(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const API_ROOT = String(window.TF2GRAND_POCKETBASE_URL || 'http://127.0.0.1:8090').replace(/\/+$/, '');
  const TRACKED_KEY = 'tf2grand_coinflip_challenges_v1';
  function botEmoji(name) {
    const key = String(name || '').trim().toLowerCase();
    try {
      if (typeof AQUATIC_BOTS !== 'undefined' && Array.isArray(AQUATIC_BOTS)) {
        const match = AQUATIC_BOTS.find((entry) =>
          entry && String(entry.name || '').trim().toLowerCase() === key
        );
        if (match && typeof match.emoji === 'string' && match.emoji.trim()) {
          return match.emoji;
        }
      }
    } catch (_) {
    }
    return '🤖';
  }

  function updateRivalAppearance(name) {
    const isBot = state.mode === 'bot';
    const displayName = String(name || state.botName || 'FishBot');
    const rival = $('coinflip-rival-name');
    const avatar = document.querySelector('#coinflip-section .bot-combatant .coinflip-ring span');
    if (rival) rival.textContent = isBot ? displayName.toUpperCase() : 'PLAYER MATCH';
    if (avatar) {
      avatar.textContent = isBot ? botEmoji(displayName) : '👤';
      avatar.setAttribute('role', 'img');
      avatar.setAttribute('aria-label', isBot ? displayName + ' avatar' : 'Player opponent');
      avatar.title = isBot ? displayName : 'Player opponent';
    }
  }

  const state = {
    mode: 'bot',
    choice: 'heads',
    botName: 'FishBot',
    options: null,
    wallet: null,
    preview: null,
    previewLoading: false,
    walletLoading: false,
    walletSerial: 0,
    walletFlight: null,
    walletStale: true,
    accountKey: null,
    optionsFlight: null,
    busy: false,
    selectedIds: new Set(),
    challenges: [],
    lastPlayerMatch: null,
    trackedIds: readTrackedIds(),
    pollTimer: null,
    polling: false,
    previewSerial: 0,
    botQuoteId: null,
    botRewardPreview: null,
    botPreviewLoading: false,
    botPreviewSerial: 0,
    initialized: false
  };

  function getSession() {
    return window.TF2GRAND_ACCOUNT && typeof window.TF2GRAND_ACCOUNT.getSession === 'function'
      ? window.TF2GRAND_ACCOUNT.getSession()
      : null;
  }

  function requestId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return 'cf-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function readTrackedIds() {
    try {
      const value = JSON.parse(localStorage.getItem(TRACKED_KEY) || '[]');
      return Array.isArray(value) ? value.filter((id) => typeof id === 'string' && id.length < 100) : [];
    } catch (_) { return []; }
  }

  function saveTrackedIds() {
    try { localStorage.setItem(TRACKED_KEY, JSON.stringify([...new Set(state.trackedIds)])); } catch (_) {}
  }

  function addTrackedId(id) {
    state.trackedIds = [...new Set([...state.trackedIds, id])];
    saveTrackedIds();
  }

  function removeTrackedId(id) {
    state.trackedIds = state.trackedIds.filter((entry) => entry !== id);
    saveTrackedIds();
  }

  function apiError(payload, fallback) {
    if (payload && payload.data && typeof payload.data === 'object') {
      const details = Object.values(payload.data).map((entry) => entry && (entry.message || entry.code)).filter(Boolean);
      if (details.length) return details.join(' ');
    }
    return payload && payload.message ? String(payload.message) : fallback;
  }

  async function api(path, method = 'GET', body) {
    const session = getSession();
    if (!session || !session.token) throw new Error('Sign in to your TF2GRAND account to use server-backed Coinflip.');
    if (path === '/api/tf2grand/wallet' && method === 'GET' && body === undefined && window.TF2GRAND_PERFORMANCE) return window.TF2GRAND_ACCOUNT.api(path, {token:session.token});
    const headers = { Accept: 'application/json', Authorization: 'Bearer ' + session.token };
    const options = { method, headers, cache: 'no-store' };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    let response;
    window.TF2GRAND_PERFORMANCE?.invalidate();
    try { response = await fetch(API_ROOT + path, options); }
    catch (_) { throw new Error('Cannot reach PocketBase. Make sure the TF2GRAND server is running and the configured address is correct.'); }
    finally { window.TF2GRAND_PERFORMANCE?.invalidate(); }
    let payload = null;
    try { payload = await response.json(); } catch (_) {}
    if (!response.ok) {
      const error = new Error(apiError(payload, 'Request failed (' + response.status + ').'));
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    return payload || {};
  }

  function moneyFromCents(cents) {
    const value = Number(cents || 0) / 100;
    return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function money(value) {
    return Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function setStatus(message, kind = 'info') {
    const node = $('coinflip-status');
    if (node) {
      node.textContent = String(message || '');
      node.dataset.serverState = kind;
    }
    const live = $('cf-account-message');
    if (live) {
      live.textContent = String(message || '');
      live.dataset.kind = kind;
    }
  }

  function createEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function imageFor(item, className) {
    if (typeof window.itemImage === 'function') {
      try { return window.itemImage(item, className || ''); } catch (_) {}
    }
    const img = createEl('img', className || '');
    img.alt = String(item.name || 'Item');
    img.loading = 'eager';
    if (item.image) img.src = String(item.image);
    return img;
  }

  function quality(item) {
    const known = ['common', 'rare', 'top', 'voro', 'strange', 'unusual', 'legendary', 'mythical', 'genuine', 'vintage', 'collector', 'haunted'];
    const value = String(item.rarity || 'common').toLowerCase();
    return known.includes(value) ? value : 'common';
  }

  function isPure(item) {
    const name = String(item.name || '').trim().toLowerCase();
    return /^(max's severed head|earbuds|mann co\. supply crate key|refined metal)$/.test(name) || String(item.rarity || '').toLowerCase() === 'pure';
  }

  function eligible(item) {
    return Boolean(item && item.id && !item.favorite && !item.reserved && !isPure(item) && Number(item.price) > 0);
  }

  function availableItems() {
    const list = state.wallet && Array.isArray(state.wallet.inventory) ? state.wallet.inventory : [];
    return list.filter(eligible).sort((a, b) => Number(b.price) - Number(a.price));
  }

  function selectedIds() { return [...state.selectedIds]; }

  function selectedItems() {
    const byId = new Map(availableItems().map((item) => [item.id, item]));
    return selectedIds().map((id) => byId.get(id)).filter(Boolean);
  }

  function selectedValueCents() {
    return state.preview && Number.isFinite(Number(state.preview.wagerAmountCents))
      ? Number(state.preview.wagerAmountCents)
      : 0;
  }

  function playerJoinRangeCents(creatorWagerCents) {
    const wager = Math.max(0, Math.round(Number(creatorWagerCents) || 0));
    return {
      min: Math.ceil(wager * 95 / 100),
      max: Math.floor(wager * 105 / 100)
    };
  }

  function renderChallengeItemCard(item) {
    const card = createEl('div', 'cf-challenge-item-card');
    if (item && item.image) {
      card.appendChild(imageFor(item, 'cf-challenge-item-image'));
    } else {
      card.appendChild(createEl('div', 'cf-challenge-item-placeholder', '▧'));
    }
    const details = createEl('div', 'cf-challenge-item-details');
    details.append(
      createEl('strong', 'cf-challenge-item-name', item && (item.customName?'"'+item.customName+'"':item.name) || 'Unknown item'),
      createEl('span', 'cf-challenge-item-price', '⛃ ' + money(item && item.price || 0))
    );
    card.appendChild(details);
    return card;
  }

  function restoreKunaiCoin() {
    const coin = $('coin');
    if (!coin) return;
    const kunaiSvg = '<svg viewBox="0 0 100 112" class="kunai-emblem" aria-hidden="true"><path d="M50 7 L69 56 L50 65 L31 56 Z" fill="currentColor" stroke="rgba(255,255,255,.65)" stroke-width="2"/><path d="M50 7 L50 65 L31 56 Z" fill="rgba(255,255,255,.32)"/><rect x="46" y="62" width="8" height="29" rx="2" fill="currentColor"/><path d="M47 67 L53 72 M47 76 L53 81 M47 85 L53 90" stroke="#241622" stroke-width="3"/><circle cx="50" cy="99" r="9" fill="none" stroke="currentColor" stroke-width="5"/></svg>';
    [['.head', 'Heads'], ['.tail', 'Tails']].forEach(([selector, accessibleName]) => {
      const face = coin.querySelector(selector);
      if (!face) return;
      let icon = face.querySelector('.kunai-icon');
      if (!icon) {
        face.replaceChildren();
        icon = createEl('span', 'kunai-icon');
        icon.innerHTML = kunaiSvg;
        face.appendChild(icon);
      } else if (!icon.querySelector('svg')) {
        icon.innerHTML = kunaiSvg;
      }
      face.querySelectorAll('.kunai-face-label').forEach((label) => label.remove());
      face.setAttribute('aria-label', accessibleName);
    });
  }

  function modeMarkup() {
    const wrapper = createEl('div', 'cf-account-controls');
    wrapper.id = 'cf-account-controls';
    wrapper.innerHTML = `
      <div class="cf-account-mode-row">
        <div class="cf-account-mode-copy"><span class="cf-account-eyebrow">MATCH TYPE</span><strong>CHOOSE YOUR OPPONENT</strong><small>Server-resolved matches · Account-owned items</small></div>
        <div class="cf-account-mode-buttons" role="group" aria-label="Coinflip opponent type">
          <button type="button" data-cf-mode="bot" aria-pressed="true">BOT MATCH</button>
          <button type="button" data-cf-mode="player" aria-pressed="false">PLAYER MATCH</button>
        </div>
      </div>
      <div class="cf-account-settings">
        <label class="cf-account-bot-picker" id="cf-account-bot-picker">BOT OPPONENT<select id="cf-account-bot-select" class="site-input"><option>FishBot</option></select></label>
        <div class="cf-account-choice"><span>YOUR SIDE</span><div role="group" aria-label="Choose heads or tails"><button type="button" data-cf-choice="heads" aria-pressed="true">★ HEADS</button><button type="button" data-cf-choice="tails" aria-pressed="false">✕ TAILS</button></div></div>
        <div class="cf-account-rules" id="cf-account-rules">FishBot's reward is generated by the server and targets 75–125% of your item wager.</div>
      </div>
      <p class="cf-account-message" id="cf-account-message" role="status" aria-live="polite">Connect your account to load your server-owned backpack.</p>`;
    return wrapper;
  }

  function challengeBoardMarkup() {
    const board = createEl('section', 'cf-challenge-board');
    board.id = 'cf-challenge-board';
    board.innerHTML = `
      <div class="cf-challenge-head"><div><span class="cf-account-eyebrow">LIVE MATCHMAKING</span><h4>OPEN PLAYER CHALLENGES</h4><p>The joining player may wager 95–105% of the creator’s item value. Challenges expire after two minutes.</p></div><button type="button" class="theme-btn" id="cf-refresh-challenges">REFRESH</button></div>
      <div class="cf-challenge-list" id="cf-challenge-list"><div class="duel-empty">Loading open challenges…</div></div>
      <section class="cf-player-match-details" id="cf-last-player-match" aria-live="polite" hidden></section>`;
    return board;
  }

  function injectUI() {
    const section = $('coinflip-section');
    if (!section || $('cf-account-controls')) return Boolean(section);
    const header = section.querySelector('.game-mode-header');
    const inventoryPanel = section.querySelector('.coinflip-inventory-panel');
    if (!header || !inventoryPanel) return false;
    header.insertAdjacentElement('afterend', modeMarkup());
    inventoryPanel.insertAdjacentElement('afterend', challengeBoardMarkup());
    const botSelect = $('cf-account-bot-select');
    if (botSelect) botSelect.addEventListener('change', () => {
      state.botName = botSelect.value;
      updateRivalAppearance(state.botName);
      if (state.preview && selectedIds().length && state.mode === 'bot') refreshBotRewardPreview();
    });
    $('cf-account-controls').querySelectorAll('[data-cf-mode]').forEach((button) => {
      button.addEventListener('click', () => setMode(button.dataset.cfMode));
    });
    $('cf-account-controls').querySelectorAll('[data-cf-choice]').forEach((button) => {
      button.addEventListener('click', () => setChoice(button.dataset.cfChoice));
    });
    $('cf-refresh-challenges').addEventListener('click', () => refreshChallenges(true));
    const search = $('coinflip-search');
    if (search) search.addEventListener('input', renderServerUI);
    const manual = createEl('button', 'theme-btn', '↻ REFRESH BACKPACK');
    manual.type = 'button'; manual.id = 'cf-refresh-backpack';
    manual.addEventListener('click', () => refreshWallet(true).catch(() => {}));
    (search?.parentElement || inventoryPanel).appendChild(manual);
    const clear = $('coinflip-clear-btn');
    if (clear) {
      clear.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
        state.selectedIds.clear();
        state.preview = null;
        renderServerUI();
        refreshPreview();
      }, true);
    }
    const flipButton = $('coinflip-btn');
    if (flipButton) flipButton.onclick = startSelectedMatch;
    return true;
  }

  function setMode(mode) {
    if (state.busy) return;
    state.mode = mode === 'player' ? 'player' : 'bot';
    const controls = $('cf-account-controls');
    if (controls) controls.querySelectorAll('[data-cf-mode]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.cfMode === state.mode));
    });
    const botPicker = $('cf-account-bot-picker');
    if (botPicker) botPicker.hidden = state.mode !== 'bot';
    const rules = $('cf-account-rules');
    if (rules) rules.textContent = state.mode === 'bot'
      ? 'The bot builds an exact item-and-coin reward pool before the flip, targeting 75–125% of your item wager.'
      : 'Create a public match. The joining player may wager items worth 95–105% of your bet. No fee is charged.';
    updateRivalAppearance(state.botName);
    const board = $('cf-challenge-board');
    if (board) board.hidden = state.mode !== 'player';
    const headerText = document.querySelector('#coinflip-section .game-mode-header p');
    if (headerText) headerText.textContent = state.mode === 'bot'
      ? 'Wager backpack items against a bot. The exact item pool and coin remainder appear before you flip and are locked to that match.'
      : 'Create or accept a public player match. The joining player may wager 95–105% of the creator’s item value; the winner receives it all.';
    const rewardCaption = document.querySelector('#coinflip-section .bot-combatant .coinflip-stakes-caption');
    if (rewardCaption) rewardCaption.firstChild.textContent = state.mode === 'bot' ? 'BOT REWARD ' : 'OPPONENT WAGER ' ;
    restoreKunaiCoin();
    const fairness = document.querySelector('#coinflip-section .tiny-fairness');
    if (fairness) fairness.textContent = '50/50 result';
    const button = $('coinflip-btn');
    if (button) button.textContent = state.mode === 'bot' ? '◉ FLIP VS BOT' : '＋ CREATE PLAYER CHALLENGE';
    if (state.mode === 'player') clearBotRewardPreview();
    renderServerUI();
    if (state.mode === 'player') refreshChallenges(false);
    else if (state.preview && selectedIds().length) refreshBotRewardPreview();
  }

  function setChoice(choice) {
    state.choice = choice === 'tails' ? 'tails' : 'heads';
    const controls = $('cf-account-controls');
    if (controls) controls.querySelectorAll('[data-cf-choice]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.cfChoice === state.choice));
    });
  }

  function renderMiniCard(item) {
    const card = createEl('div', 'duel-stake-item ' + quality(item));
    card.appendChild(imageFor(item));
    card.append(createEl('div', 'duel-stake-name', (item.customName?'"'+item.customName+'"':item.name) || 'Unknown item'));
    card.append(createEl('strong', 'duel-stake-price', '⛃ ' + money(item.price)));
    return card;
  }

  function renderBotRewardPool() {
    const panel = $('coinflip-bot-items');
    if (!panel) return;
    if (state.mode !== 'bot') {
      panel.replaceChildren(createEl('div', 'duel-empty', 'A player’s wager will appear here after a challenge is accepted.'));
      if ($('coinflip-bot-value')) $('coinflip-bot-value').textContent = '95–105%';
      if ($('coinflip-bot-count')) $('coinflip-bot-count').textContent = 'PLAYER JOIN RANGE';
      return;
    }

    const offer = state.botRewardPreview;
    if (state.botPreviewLoading) {
      panel.replaceChildren(createEl('div', 'duel-empty', 'Bots deciding its pool…'));
      if ($('coinflip-bot-value')) $('coinflip-bot-value').textContent = 'CALCULATING…';
      if ($('coinflip-bot-count')) $('coinflip-bot-count').textContent = 'PREVIEW';
      return;
    }
    if (!offer) {
      panel.replaceChildren(createEl('div', 'duel-empty', 'Select your wager to reveal the bot’s items and coin reward before flipping.'));
      if ($('coinflip-bot-value')) $('coinflip-bot-value').textContent = '75–125%';
      if ($('coinflip-bot-count')) $('coinflip-bot-count').textContent = 'POTENTIAL REWARD';
      return;
    }

    const fragment = document.createDocumentFragment();
    const rewardItems = Array.isArray(offer.rewardItems) ? offer.rewardItems : [];
    rewardItems.forEach((item) => fragment.appendChild(renderMiniCard(item)));
    const rewardCoins = Number(offer.rewardCoinsCents || 0);
    if (rewardCoins > 0) {
      const coinCard = createEl('div', 'duel-stake-item duel-stake-coins');
      coinCard.append(createEl('div', 'duel-stake-name', 'COIN REWARD'), createEl('strong', 'duel-stake-price', '⛃ ' + moneyFromCents(rewardCoins)));
      fragment.appendChild(coinCard);
    }
    if (!rewardItems.length && rewardCoins <= 0) {
      fragment.appendChild(createEl('div', 'duel-empty', 'The server did not find a catalog item for this reward.'));
    }
    panel.replaceChildren(fragment);
    if ($('coinflip-bot-value')) $('coinflip-bot-value').textContent = '⛃ ' + moneyFromCents(offer.rewardAmountCents || 0);
    if ($('coinflip-bot-count')) {
      $('coinflip-bot-count').textContent = rewardItems.length + ' ITEM' + (rewardItems.length === 1 ? '' : 'S') + (rewardCoins > 0 ? ' + COINS' : '');
    }
  }

  function renderServerUI() {
    const list = $('coinflip-item-list');
    const selectedPanel = $('coinflip-selected-items');
    if (!list || !selectedPanel) return;
    const session = getSession();
    const migrated = Boolean(session && session.record && session.record.legacyMigrationComplete);
    const search = String(($('coinflip-search') && $('coinflip-search').value) || '').trim().toLowerCase();
    const items = availableItems();
    const visible = items.filter((item) => String(item.name || '').toLowerCase().includes(search));
    const fragment = document.createDocumentFragment();

    if (!session) {
      fragment.appendChild(createEl('div', 'empty-small', 'Sign in to use Coinflip.'));
    } else if (!migrated) {
      fragment.appendChild(createEl('div', 'empty-small', 'Import your profile save before using Coinflip.'));
    } else if (state.walletLoading && !state.wallet) {
      fragment.appendChild(createEl('div', 'empty-small', 'Loading your backpack…'));
    } else if (!visible.length) {
      fragment.appendChild(createEl('div', 'empty-small', items.length ? 'No matching items.' : 'No available, unreserved items. Favorites and Pure cannot be wagered.'));
    }

    if (session && migrated && (!state.walletLoading || state.wallet)) visible.forEach((item) => {
      const selected = state.selectedIds.has(item.id);
      const card = createEl('button', 'duel-inventory-item ' + quality(item) + (selected ? ' selected' : ''));
      card.type = 'button';
      card.disabled = state.busy || state.walletStale;
      card.setAttribute('aria-pressed', String(selected));
      card.appendChild(imageFor(item));
      card.append(createEl('span', 'duel-inventory-name', item.customName?'"'+item.customName+'"':item.name), createEl('strong', 'duel-inventory-price', '⛃ ' + money(item.price)));
      card.appendChild(createEl('span', 'duel-inventory-check', selected ? '✓' : '+'));
      card.addEventListener('click', () => toggleItem(item.id));
      fragment.appendChild(card);
    });
    list.replaceChildren(fragment);

    const picked = selectedItems();
    const selectedFragment = document.createDocumentFragment();
    if (picked.length) picked.forEach((item) => selectedFragment.appendChild(renderMiniCard(item)));
    else selectedFragment.appendChild(createEl('div', 'duel-empty', 'Select items from your account backpack below'));
    selectedPanel.replaceChildren(selectedFragment);

    const total = state.preview ? Number(state.preview.wagerAmountCents || 0) / 100 : 0;
    if ($('coinflip-wager-value')) $('coinflip-wager-value').textContent = '⛃ ' + money(total);
    if ($('coinflip-wager-count')) $('coinflip-wager-count').textContent = picked.length + ' ITEMS';
    if ($('coinflip-selection-label')) $('coinflip-selection-label').textContent = picked.length + ' SELECTED';
    if (!state.busy) renderBotRewardPool();
    updateRivalAppearance(state.botName);
    const board = $('cf-challenge-board');
    if (board) board.hidden = state.mode !== 'player';
    const headerText = document.querySelector('#coinflip-section .game-mode-header p');
    if (headerText) headerText.textContent = state.mode === 'bot'
      ? 'Wager backpack items against a bot. The exact bots item pool and coin remainder appear before you flip and are locked to that match.'
      : 'Create or accept a public player match. The joining player may wager 95–105% of the creator’s item value; the winner receives it all.';
    const rewardCaption = document.querySelector('#coinflip-section .bot-combatant .coinflip-stakes-caption');
    if (rewardCaption) rewardCaption.firstChild.textContent = state.mode === 'bot' ? 'BOT REWARD ' : 'OPPONENT WAGER ' ;
    restoreKunaiCoin();
    const fairness = document.querySelector('#coinflip-section .tiny-fairness');
    if (fairness) fairness.textContent = 'Server-generated 50/50 result';
    const button = $('coinflip-btn');
    const canUse = Boolean(session && migrated && state.wallet && !state.walletStale && state.preview && picked.length > 0 && !state.previewLoading && !state.busy && (state.mode !== 'bot' || (state.botQuoteId && state.botRewardPreview && !state.botPreviewLoading)));
    if (button) {
      button.disabled = !canUse;
      button.textContent = state.mode === 'bot' ? '◉ FLIP VS BOT' : '＋ CREATE PLAYER CHALLENGE';
    }
    if ($('coinflip-clear-btn')) $('coinflip-clear-btn').disabled = state.busy || picked.length === 0;
    const reservedCount = state.wallet && Array.isArray(state.wallet.reservedItems) ? state.wallet.reservedItems.length : 0;
    const message = $('cf-account-message');
    if (message && session && migrated && !state.busy) {
      message.textContent = 'Backpack: ' + items.length + ' available item(s), ' + reservedCount + ' reserved.';
    }
  }

  async function toggleItem(id) {
    if (state.busy) return;
    if (state.selectedIds.has(id)) state.selectedIds.delete(id);
    else {
      if (state.selectedIds.size >= Number(state.options && state.options.maxItemsPerWager || 20)) {
        setStatus('You can wager up to ' + Number(state.options.maxItemsPerWager || 20) + ' items.', 'error');
        return;
      }
      state.selectedIds.add(id);
    }
    state.preview = null;
    state.botRewardPreview = null;
    renderServerUI();
    await refreshPreview();
  }

  async function refreshPreview() {
    const serial = ++state.previewSerial;
    const ids = selectedIds();
    if (!ids.length) {
      state.preview = null;
      state.previewLoading = false;
      clearBotRewardPreview();
      renderServerUI();
      return;
    }
    state.previewLoading = true;
    renderServerUI();
    try {
      const result = await api('/api/tf2grand/coinflip/preview', 'POST', { itemIds: ids });
      if (serial !== state.previewSerial) return;
      state.preview = result;
      setStatus('Server preview: ' + result.itemCount + ' item(s), ⛃ ' + money(result.wagerAmount), 'success');
      if (state.mode === 'bot') await refreshBotRewardPreview();
      else clearBotRewardPreview();
    } catch (error) {
      if (serial !== state.previewSerial) return;
      state.preview = null;
      setStatus(error.message, 'error');
    } finally {
      if (serial === state.previewSerial) {
        state.previewLoading = false;
        renderServerUI();
        renderChallengeList();
      }
    }
  }

  async function cancelBotQuote(quoteId) {
    if (!quoteId) return;
    try {
      await api('/api/tf2grand/coinflip/bot/preview/cancel', 'POST', { quoteId: quoteId });
    } catch (_) {}
  }

  function clearBotRewardPreview() {
    const oldQuoteId = state.botQuoteId;
    state.botQuoteId = null;
    state.botRewardPreview = null;
    state.botPreviewLoading = false;
    state.botPreviewSerial++;
    if (oldQuoteId) cancelBotQuote(oldQuoteId);
  }

  async function refreshBotRewardPreview() {
    const serial = ++state.botPreviewSerial;
    const ids = selectedIds();
    if (state.mode !== 'bot' || !ids.length || !state.preview) {
      const oldQuoteId = state.botQuoteId;
      state.botQuoteId = null;
      state.botRewardPreview = null;
      state.botPreviewLoading = false;
      if (oldQuoteId) await cancelBotQuote(oldQuoteId);
      renderServerUI();
      return;
    }

    const previousQuoteId = state.botQuoteId;
    state.botPreviewLoading = true;
    state.botRewardPreview = null;
    renderServerUI();
    try {
      const response = await api('/api/tf2grand/coinflip/bot/preview', 'POST', {
        itemIds: ids,
        botName: state.botName,
        choice: state.choice,
        previousQuoteId: previousQuoteId || ''
      });
      if (serial !== state.botPreviewSerial) {
        await cancelBotQuote(response.quoteId);
        return;
      }
      state.botQuoteId = response.quoteId;
      state.botRewardPreview = response;
      setStatus('Bot reward pool ready: ' + (response.rewardItems || []).length + ' item(s), ⛃ ' + moneyFromCents(response.rewardAmountCents) + ' total.', 'success');
    } catch (error) {
      if (serial !== state.botPreviewSerial) return;
      state.botQuoteId = previousQuoteId || null;
      state.botRewardPreview = null;
      setStatus(error.message, 'error');
    } finally {
      if (serial === state.botPreviewSerial) {
        state.botPreviewLoading = false;
        renderServerUI();
      }
    }
  }

  function accountKey() {
    const s = getSession(); return s?.record?.id && s.token ? s.record.id + ':' + s.token : null;
  }
  function visibleCoinflip() {
    const panel = $('coinflip-section');
    return !document.hidden && !!panel && !panel.hidden && !panel.closest('.grand-page-off,[hidden]');
  }
  function inventorySignature(data) {
    return JSON.stringify((data?.inventory || []).map(i => [i.id,i.name,i.customName,i.price,i.rarity,i.image,i.favorite,i.reserved,i.paint,i.effect,i.spell,i.sheen,i.killstreak]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
  }
  function selectionSignature() {
    return JSON.stringify(selectedItems().map(i => [i.id,Number(i.price)]));
  }
  function applyWallet(data) {
    if (!data || !Array.isArray(data.inventory)) throw Error('Invalid account backpack response');
    const before = selectionSignature();
    const changed = !state.wallet || inventorySignature(state.wallet)!==inventorySignature(data) || state.walletStale;
    state.wallet = data; state.walletStale = false;
    const allowed = new Set(availableItems().map(i => i.id));
    state.selectedIds = new Set([...state.selectedIds].filter(id => allowed.has(id)));
    if (before !== selectionSignature()) {
      state.previewSerial++; state.preview = null; state.previewLoading = false;
      clearBotRewardPreview();
      if (state.selectedIds.size && !state.busy && visibleCoinflip()) refreshPreview();
    }
    if (changed) { renderServerUI(); renderChallengeList(); }
    return data;
  }
  async function refreshWallet(showStatus = false, settled = false) {
    const key = accountKey();
    if (!key || (window.TF2GRAND_REVEAL_UNTIL||0)>Date.now()) return state.wallet;
    if (!settled && state.walletFlight) return state.walletFlight;
    if (settled) window.TF2GRAND_PERFORMANCE?.invalidate();
    const serial = ++state.walletSerial;
    state.walletLoading = true;
    if (!state.wallet) renderServerUI();
    const task = (async () => {
      try {
        const data = await api('/api/tf2grand/wallet', 'GET');
        if (key !== accountKey() || serial !== state.walletSerial) return state.wallet;
        applyWallet(data);
        if (showStatus) setStatus('Account backpack refreshed from PocketBase.', 'success');
        return state.wallet;
      } catch (error) {
        if (key === accountKey() && serial === state.walletSerial) {
          state.walletStale = true;
          setStatus('Backpack refresh failed: '+error.message+' — use Refresh Backpack to retry.', 'error');
        }
        throw error;
      } finally {
        if (serial === state.walletSerial) {
          state.walletFlight = null; state.walletLoading = false; renderServerUI();
        }
      }
    })();
    state.walletFlight = task;
    return task;
  }
  async function refreshAfterMatch() {
    const key = accountKey();
    if (!key) return;
    const serial = ++state.walletSerial;
    state.walletFlight=null; state.walletLoading=false;
    try {
      const data=await window.TF2GRAND_ECONOMY?.refreshFresh?.();
      if(key!==accountKey()) return;
      if(data && serial===state.walletSerial) {applyWallet(data);return;}
      if(data && serial!==state.walletSerial && !state.walletStale) return;
    } catch (_) {}
    try { await refreshWallet(false, true); } catch (_) {}
  }
  function onSharedWallet() {
    if (!accountKey() || accountKey() !== state.accountKey || state.busy || (window.TF2GRAND_REVEAL_UNTIL||0)>Date.now()) return;
    const data = window.TF2GRAND_ECONOMY?.snapshot();
    if (!data || !Array.isArray(data.inventory)) return;
    // Ignore older in-flight Coinflip reads once the shared wallet has arrived.
    state.walletSerial++; state.walletFlight=null; state.walletLoading=false;
    applyWallet(data);
  }

  async function loadOptions() {
    const key = accountKey();
    const data = await api('/api/tf2grand/coinflip/options', 'GET');
    if (key !== accountKey()) return;
    state.options = data;
    const select = $('cf-account-bot-select');
    if (select) {
      select.replaceChildren();
      const readableNames = (state.options.botNames || []).filter((name) => typeof name === 'string' && name.trim() && !/[ÃÂ�]/.test(name));
      readableNames.forEach((name) => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = botEmoji(name) + '  ' + name;
        select.appendChild(option);
      });
      if (!readableNames.includes(state.botName)) state.botName = readableNames.includes('FishBot') ? 'FishBot' : (readableNames[0] || 'FishBot');
      select.value = state.botName;
    }
    updateRivalAppearance(state.botName);
  }

  function renderPlayerMatchDetails(match) {
    const panel = $('cf-last-player-match');
    if (!panel || !match || !match.creator) return;
    state.lastPlayerMatch = match;
    panel.hidden = false;
    panel.replaceChildren();

    const header = createEl('div', 'cf-player-match-head');
    const heading = createEl('div', 'cf-player-match-heading');
    heading.append(
      createEl('span', 'cf-account-eyebrow', 'PLAYER MATCH / SETTLEMENT'),
      createEl('strong', 'cf-player-match-title', 'MATCH DETAILS')
    );
    const outcome = createEl('div', 'cf-player-match-outcome');
    const result = String(match.result || '').toUpperCase();
    outcome.append(
      createEl('span', 'cf-player-match-result', result ? result + ' FLIPPED' : String(match.status || 'MATCH').toUpperCase()),
      createEl('strong', 'cf-player-match-winner', match.winnerUsername ? 'WINNER · ' + match.winnerUsername : 'MATCH IN PROGRESS')
    );
    header.append(heading, outcome);
    panel.appendChild(header);

    const participants = createEl('div', 'cf-player-match-participants');
    const addParticipant = (player, label) => {
      if (!player) return;
      const side = createEl('article', 'cf-player-match-side');
      const top = createEl('div', 'cf-player-match-side-head');
      const identity = createEl('div', 'cf-player-match-player');
      identity.append(
        createEl('span', 'cf-player-match-role', label),
        createEl('strong', 'cf-player-match-username', player.username || 'TF2GRAND PLAYER')
      );
      const value = createEl('div', 'cf-player-match-value');
      value.append(
        createEl('span', '', 'TOTAL WAGER'),
        createEl('strong', '', '⛃ ' + moneyFromCents(player.wagerAmountCents || 0))
      );
      top.append(identity, value);
      side.appendChild(top);
      const meta = createEl('div', 'cf-player-match-meta', String(player.choice || '').toUpperCase() + ' · ' + (Array.isArray(player.items) ? player.items.length : 0) + ' ITEMS');
      side.appendChild(meta);
      const grid = createEl('div', 'cf-player-match-items');
      const items = Array.isArray(player.items) ? player.items : [];
      if (items.length) items.forEach((item) => grid.appendChild(renderChallengeItemCard(item)));
      else grid.appendChild(createEl('div', 'cf-challenge-no-items', 'No wager items recorded.'));
      side.appendChild(grid);
      participants.appendChild(side);
    };
    addParticipant(match.creator, 'CHALLENGE CREATOR');
    addParticipant(match.opponent, 'JOINING PLAYER');
    panel.appendChild(participants);

    const footer = createEl('div', 'cf-player-match-footer');
    footer.append(
      createEl('span', '', 'COMBINED POT'),
      createEl('strong', '', '⛃ ' + moneyFromCents(match.totalWagerCents || 0))
    );
    if(match.status==='completed')footer.append(createEl('span','','ITEM FEE · ⛃ '+moneyFromCents(match.feeAmountCents||0)),createEl('strong','','NET · ⛃ '+moneyFromCents(match.payoutAmountCents??match.totalWagerCents??0)));
    panel.appendChild(footer);
  }

  async function refreshChallenges(showStatus = false) {
    if (state.mode !== 'player' && !showStatus) return;
    try {
      const response = await api('/api/tf2grand/coinflip/player-challenges', 'GET');
      state.challenges = Array.isArray(response.challenges) ? response.challenges : [];
      const ownIds = state.challenges.filter((challenge) => challenge.isMine).map((challenge) => challenge.id);
      state.trackedIds = [...new Set([...state.trackedIds, ...ownIds])];
      saveTrackedIds();
      renderChallengeList();
      await pollTrackedChallenges();
      if (showStatus && !state.busy) setStatus('Open player matches refreshed.', 'success');
    } catch (error) {
      renderChallengeError(error.message);
      if (showStatus) setStatus(error.message, 'error');
    }
  }

  function renderChallengeError(message) {
    const list = $('cf-challenge-list');
    if (list) list.replaceChildren(createEl('div', 'empty-small', message));
  }

  function renderChallengeList() {
    const list = $('cf-challenge-list');
    if (!list) return;
    const fragment = document.createDocumentFragment();
    if (!state.challenges.length) {
      fragment.appendChild(createEl('div', 'duel-empty', 'No open player matches right now. Create one or refresh.'));
      list.replaceChildren(fragment);
      return;
    }
    const session = getSession();
    const myId = session && session.record ? session.record.id : '';
    state.challenges.forEach((challenge) => {
      const row = createEl('article', 'cf-challenge-row');
      const copy = createEl('div', 'cf-challenge-row-copy');
      const identity = createEl('div', 'cf-challenge-identity');
      const username = String(challenge.creatorUsername || 'TF2GRAND PLAYER');
      identity.appendChild(createEl('strong', 'cf-challenge-username', username));
      if (challenge.isMine || challenge.creatorId === myId) {
        identity.appendChild(createEl('span', 'cf-challenge-own-tag', 'YOU'));
      }

      const wagerCents = Number(challenge.wagerAmountCents || 0);
      const fallbackRange = playerJoinRangeCents(wagerCents);
      const minJoinCents = Number.isFinite(Number(challenge.minJoinWagerCents))
        ? Number(challenge.minJoinWagerCents) : fallbackRange.min;
      const maxJoinCents = Number.isFinite(Number(challenge.maxJoinWagerCents))
        ? Number(challenge.maxJoinWagerCents) : fallbackRange.max;
      const summary = createEl('div', 'cf-challenge-summary');
      summary.append(
        createEl('strong', 'cf-challenge-total', 'TOTAL WAGER · ⛃ ' + moneyFromCents(wagerCents)),
        createEl('span', 'cf-challenge-range', 'JOIN RANGE · ⛃ ' + moneyFromCents(minJoinCents) + '–' + moneyFromCents(maxJoinCents)),
        createEl('span', 'cf-challenge-choice', String(challenge.creatorChoice || '').toUpperCase() + ' · EXPIRES ' + new Date(challenge.expiresAt).toLocaleTimeString())
      );

      const items = Array.isArray(challenge.items) ? challenge.items : [];
      const itemGrid = createEl('div', 'cf-challenge-items');
      if (items.length) {
        items.forEach((item) => itemGrid.appendChild(renderChallengeItemCard(item)));
      } else {
        itemGrid.appendChild(createEl('div', 'cf-challenge-no-items', 'Wager item details unavailable'));
      }

      copy.append(identity, summary, itemGrid);
      row.appendChild(copy);
      if (challenge.isMine || challenge.creatorId === myId) {
        const cancel = createEl('button', 'theme-btn danger cf-challenge-action', 'CANCEL');
        cancel.type = 'button';
        cancel.disabled = state.busy;
        cancel.addEventListener('click', () => cancelChallenge(challenge.id));
        row.appendChild(cancel);
      } else {
        const matchValue = selectedValueCents();
        const inRange = Boolean(state.preview && matchValue >= minJoinCents && matchValue <= maxJoinCents);
        const accept = createEl('button', 'cta-btn compact cf-challenge-action', inRange ? 'ACCEPT' : 'SELECT 95–105%');
        accept.type = 'button';
        accept.disabled = state.busy || state.walletStale || !inRange || !state.selectedIds.size;
        accept.title = inRange
          ? 'Accept with your selected items. Your total is within 95–105% of the creator’s wager.'
          : 'Select items worth between ⛃ ' + moneyFromCents(minJoinCents) + ' and ⛃ ' + moneyFromCents(maxJoinCents) + '.';
        accept.addEventListener('click', () => acceptChallenge(challenge.id));
        row.appendChild(accept);
      }
      fragment.appendChild(row);
    });
    list.replaceChildren(fragment);
  }

  async function pollTrackedChallenges() {
    if (state.busy || state.polling || state.mode !== 'player') return;
    state.polling = true;
    const owner = getSession()?.record?.id;
    try {
    for (const id of [...state.trackedIds]) {
      try {
        const response = await api('/api/tf2grand/coinflip/player-challenges/' + encodeURIComponent(id), 'GET');
        const match = response.match || {};
        if (state.busy || getSession()?.record?.id !== owner || state.mode !== 'player') return;
        if (match.status === 'open' || match.status === 'matched' || match.status === 'settling') {
          continue;
        } else if (match.status === 'completed') {
          state.busy = true;
          renderServerUI();
          try {
            await revealPlayerCoin(match.result);
            if (getSession()?.record?.id !== owner) return;
            renderPlayerMatchDetails(match);
            removeTrackedId(id);
          const session = getSession();
          const won = Boolean(session && (match.winnerId || match.winner) === session.record.id);
          setStatus('Your player match finished: ' + String(match.result || '').toUpperCase() + ' — ' + (won ? 'YOU WON' : 'YOU LOST') + '.', won ? 'success' : 'info');
          await refreshAfterMatch();
          } finally { state.busy = false; renderServerUI(); renderChallengeList(); }
        } else if (match.status === 'cancelled' || match.status === 'expired') {
          removeTrackedId(id);
          setStatus('Your Coinflip match was ' + match.status + '. Reserved items have been released.', 'info');
          await refreshAfterMatch();
        } else {
          continue;
        }
      } catch (error) {
        continue;
      }
    }
    } finally { state.polling = false; }
  }

  async function createPlayerChallenge() {
    const ids = selectedIds();
    if (!ids.length || !state.preview || state.previewLoading) throw new Error('Select at least one eligible item first.');
    state.busy = true;
    renderServerUI();
    setStatus('Creating your player match and reserving the selected items…');
    try {
      const response = await api('/api/tf2grand/coinflip/player-challenges', 'POST', {
        itemIds: ids,
        choice: state.choice,
        requestId: requestId()
      });
      const match = response.match || {};
      if (match.id) addTrackedId(match.id);
      state.selectedIds.clear();
      state.preview = null;
      await refreshAfterMatch();
      await refreshChallenges(false);
      setStatus('Challenge posted. Your selected items are reserved for 2 minutes while another player joins.', 'success');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      state.busy = false;
      renderServerUI();
      renderChallengeList();
    }
  }

  async function cancelChallenge(id) {
    state.busy = true;
    renderServerUI();
    try {
      await api('/api/tf2grand/coinflip/player-challenges/' + encodeURIComponent(id) + '/cancel', 'POST', {});
      removeTrackedId(id);
      await refreshAfterMatch();
      await refreshChallenges(false);
      setStatus('Challenge cancelled. Its reserved items are available again.', 'success');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      state.busy = false;
      renderServerUI();
      renderChallengeList();
    }
  }

  async function acceptChallenge(id) {
    const ids = selectedIds();
    if (!ids.length || !state.preview) {
      setStatus('Select items worth between 95% and 105% of the creator’s wager before accepting.', 'error');
      return;
    }
    state.busy = true;
    renderServerUI();
    setStatus('Submitting your 95–105% wager. The server is resolving the match…');
    try {
      const response = await api('/api/tf2grand/coinflip/player-challenges/' + encodeURIComponent(id) + '/accept', 'POST', { itemIds: ids });
      const match = response.match || {};
      if (id) addTrackedId(id);
      const owner = getSession()?.record?.id;
      await revealPlayerCoin(match.result || response.result);
      if (getSession()?.record?.id !== owner) return;
      removeTrackedId(id);
      let playerMatch = response.playerMatch || null;
      if (!playerMatch && id) {
        try {
          const detailResponse = await api('/api/tf2grand/coinflip/player-challenges/' + encodeURIComponent(id), 'GET');
          playerMatch = detailResponse.match || null;
        } catch (_) {}
      }
      if (playerMatch) renderPlayerMatchDetails(playerMatch);
      state.selectedIds.clear();
      state.preview = null;
      await refreshAfterMatch();
      await refreshChallenges(false);
      setStatus((response.playerWon ? 'YOU WON' : 'YOU LOST') + ' the player Coinflip. Result: ' + String(response.result || match.result || '').toUpperCase() + '.', response.playerWon ? 'success' : 'info');
    } catch (error) {
      setStatus(error.message, 'error');
      if (error.status === 410) await refreshAfterMatch();
    } finally {
      state.busy = false;
      renderServerUI();
      renderChallengeList();
    }
  }

  const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));
  async function revealPlayerCoin(result) {
    const panel = $('cf-last-player-match');
    if (panel) panel.hidden = true;
    setStatus('Both players ready. Flipping coin…');
    await wait(1000);
    await animateCoin(result, true);
  }

  function animateCoin(result, player = false) {
    return new Promise((resolve) => {
      const coin = $('coin');
      const station = $('coin-container');
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const finalResult = result === 'tails' ? 'tails' : 'heads';
      if (!coin || !station || reduced) {
        const finish = () => { if (coin) coin.style.transform = finalResult === 'tails' ? 'rotateY(180deg)' : 'rotateY(0deg)'; resolve(); };
        if (player) window.setTimeout(finish, 4500); else finish();
        return;
      }
      station.classList.remove('coin-airborne', 'coin-settled');
      coin.style.transition = 'none';
      coin.style.transform = 'rotateY(0deg)';
      void coin.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        station.classList.add('coin-airborne');
        const duration = player ? 4000 : 2950;
        station.style.animationDuration = player ? '4000ms' : '';
        coin.style.transition = 'transform ' + duration + 'ms cubic-bezier(.11,.32,.19,1)';
        const turns = 5;
        coin.style.transform = 'rotateY(' + (turns * 360 + (finalResult === 'tails' ? 180 : 0)) + 'deg)';
        window.setTimeout(() => {
          station.classList.remove('coin-airborne');
          station.classList.add('coin-settled');
          station.style.animationDuration = '';
          window.setTimeout(resolve, player ? 500 : 230);
        }, duration);
      }));
    });
  }

  async function playBotMatch() {
    const ids = selectedIds();
    if (!ids.length || !state.preview || state.previewLoading) throw new Error('Select at least one eligible item first.');
    state.busy = true;
    renderServerUI();
    setStatus('The server is resolving your match against ' + state.botName + '…');
    try {
      if (!state.botQuoteId || !state.botRewardPreview) throw new Error('Wait for the server to display the bot reward pool before flipping.');
      window.TF2GRAND_REVEAL_UNTIL=Date.now()+10000;const response = await api('/api/tf2grand/coinflip/bot/play', 'POST', {
        itemIds: ids,
        choice: state.choice,
        botName: state.botName,
        quoteId: state.botQuoteId,
        requestId: requestId()
      });
      const match = response.match || {};
      const result = response.result || match.result;
      const session = getSession();
      const playerWon = typeof response.playerWon === 'boolean'
        ? response.playerWon
        : Boolean(session && match.winner === session.record.id);
      await animateCoin(result);
      window.TF2GRAND_REVEAL_UNTIL=0;
      const rivalName = response.botName || match.botName || state.botName;
      state.botName = rivalName;
      updateRivalAppearance(rivalName);
      const prizeItems = Array.isArray(response.rewardItems) ? response.rewardItems : (Array.isArray(match.botRewardItems) ? match.botRewardItems : []);
      state.botRewardPreview = {
        rewardItems: prizeItems,
        rewardCoinsCents: Number(response.rewardCoinsCents || match.botRewardCoinsCents || 0),
        rewardAmountCents: Number(response.rewardAmountCents || match.opponentWagerAmountCents || 0)
      };
      state.botQuoteId = null;
      const prizePanel = $('coinflip-bot-items');
      if (prizePanel) {
        const fragment = document.createDocumentFragment();
        if (prizeItems.length) prizeItems.forEach((item) => fragment.appendChild(renderMiniCard(item)));
        else fragment.appendChild(createEl('div', 'duel-empty', playerWon ? 'No catalog items were needed for this reward.' : 'No reward items on this result.'));
        const rewardCoins = Number(response.rewardCoinsCents || match.botRewardCoinsCents || 0);
        if (playerWon && rewardCoins > 0) fragment.appendChild(createEl('div', 'duel-stake-item duel-stake-coins', '⛃ ' + moneyFromCents(rewardCoins) + ' coins'));
        prizePanel.replaceChildren(fragment);
      }
      if ($('coinflip-bot-value')) $('coinflip-bot-value').textContent = '⛃ ' + moneyFromCents(response.rewardAmountCents || match.opponentWagerAmountCents || 0);
      if ($('coinflip-bot-count')) $('coinflip-bot-count').textContent = prizeItems.length + ' ITEM' + (prizeItems.length === 1 ? '' : 'S') + (Number(response.rewardCoinsCents || match.botRewardCoinsCents || 0) > 0 ? ' + COINS' : '');
      state.selectedIds.clear();
      state.preview = null;
      await refreshAfterMatch();
      setStatus(String(result || '').toUpperCase() + ' — ' + (playerWon ? 'VICTORY! · Item fee ⛃ '+moneyFromCents(match.feeAmountCents||response.feeAmountCents||0) : 'DEFEAT.'), playerWon ? 'success' : 'info');
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      window.TF2GRAND_REVEAL_UNTIL=0;
      state.busy = false;
      renderServerUI();
    }
  }

  async function startSelectedMatch() {
    if (state.busy) return;
    const session = getSession();
    if (!session) {
      setStatus('Sign in to your TF2GRAND account before playing Coinflip.', 'error');
      return;
    }
    if (!session.record || !session.record.legacyMigrationComplete) {
      setStatus('Import your profile save before playing Coinflip.', 'error');
      return;
    }
    if (state.walletStale) {setStatus('Refresh your account backpack before playing.', 'error');return;}
    try {
      if (state.mode === 'bot') await playBotMatch();
      else await createPlayerChallenge();
    } catch (error) {
      setStatus(error.message, 'error');
    }
  }

  async function loadAccountData() {
    const session = getSession(), key = accountKey();
    if (key !== state.accountKey) {
      state.accountKey = key; state.walletSerial++; state.walletFlight=null; state.walletLoading=false;
      state.wallet=null; state.walletStale=true; state.options=null; state.optionsFlight=null;
      state.selectedIds.clear(); state.preview=null; state.previewLoading=false; state.previewSerial++;
      state.botQuoteId=null; state.botRewardPreview=null; state.botPreviewLoading=false; state.botPreviewSerial++;
      state.challenges=[]; renderServerUI();
    }
    if (state.busy) return;
    if (!session) { setStatus('Sign in to load your backpack.', 'info'); return; }
    if (!session.record?.legacyMigrationComplete) { setStatus('Import your previous profile save before using Coinflip.', 'info'); return; }
    try {
      if (!state.options) {
        if (!state.optionsFlight) state.optionsFlight=loadOptions().finally(()=>{if(key===accountKey())state.optionsFlight=null;});
        await state.optionsFlight;
      }
      if (key !== accountKey()) return;
      if (visibleCoinflip() || !state.wallet) await refreshWallet(false);
      if (key !== accountKey()) return;
      if (state.mode === 'player' && visibleCoinflip()) await refreshChallenges(false);
    } catch (error) { if(key===accountKey())setStatus(error.message, 'error'); }
  }
  function refreshOnVisit() {
    if (!getSession() || !visibleCoinflip() || state.busy) return;
    refreshWallet(false).then(()=>{
      if (state.selectedIds.size && !state.preview && !state.previewLoading && !state.walletStale) refreshPreview();
    }).catch(()=>{});
  }

  function init() {
    if (state.initialized) return;
    if (!injectUI()) return;
    state.initialized = true;
    window.coinflipItem = startSelectedMatch;
    window.renderCoinflipSelection = renderServerUI;
    if ($('coinflip-btn')) $('coinflip-btn').onclick = startSelectedMatch;
    if ($('coinflip-search')) $('coinflip-search').addEventListener('input', renderServerUI);
    setMode('bot');
    setChoice('heads');
    loadAccountData();
    window.addEventListener('tf2grand:accountchange', loadAccountData);
    window.addEventListener('tf2grand:walletchange', onSharedWallet);
    window.addEventListener('hashchange', () => requestAnimationFrame(refreshOnVisit));
    document.addEventListener('click', e=>{if(e.target.closest?.('[data-game-tab="coinflip"]')) requestAnimationFrame(refreshOnVisit);});
    window.addEventListener('focus', () => {
      if (state.mode === 'player' || state.trackedIds.length) refreshChallenges(false);
      refreshOnVisit();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && getSession()) {
        refreshOnVisit();
        refreshChallenges(false);
      }
    });
    state.pollTimer = window.setInterval(() => {
      if (!document.hidden && getSession() && (state.mode === 'player' || state.trackedIds.length)) refreshChallenges(false);
    }, 2000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
