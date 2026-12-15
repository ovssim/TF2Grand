(function () {
  'use strict';

  var API_ROOT = String(window.TF2GRAND_POCKETBASE_URL || 'http://127.0.0.1:8090').replace(/\/+$/, '');
  var state = {
    wallet: null,
    trades: [],
    selectedCreate: {},
    requested: {}, recipientItems: [], loadedUsername: "", recipientSerial: 0, recipientBusy: false, accountKey: null,
    selectedAccept: {},
    activeTrade: null,
    busy: false,
    initialized: false
  };

  function $(id) { return document.getElementById(id); }
  function session() {
    return window.TF2GRAND_ACCOUNT && typeof window.TF2GRAND_ACCOUNT.getSession === 'function'
      ? window.TF2GRAND_ACCOUNT.getSession() : null;
  }
  function requestId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return 'trade-v3-' + window.crypto.randomUUID();
    var bytes = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return 'trade-v3-' + Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function money(value) {
    return Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function moneyCents(value) { return money(Number(value || 0) / 100); }
  function isPure(item) {
    var name = String(item && item.name || '').trim().toLowerCase();
    return /^(max's severed head|earbuds|mann co\. supply crate key|refined metal)$/.test(name) ||
      String(item && item.rarity || '').toLowerCase() === 'pure';
  }
  function canTrade(item) {
    return Boolean(item && item.id && !item.favorite && !item.reserved && Number(item.price) > 0);
  }
  function availableItems() {
    var items = state.wallet && Array.isArray(state.wallet.inventory) ? state.wallet.inventory : [];
    return items.filter(canTrade).sort(function (a, b) { return Number(b.price) - Number(a.price); });
  }
  function totalForIds(ids) {
    var byId = {};
    availableItems().forEach(function (item) { byId[item.id] = item; });
    var total = 0;
    ids.forEach(function (id) { if (byId[id]) total += Math.round(Number(byId[id].price || 0) * 100); });
    return total;
  }
  function apiError(payload, fallback) {
    if (payload && payload.data && typeof payload.data === 'object') {
      var messages = Object.keys(payload.data).map(function (key) {
        var item = payload.data[key]; return item && (item.message || item.code);
      }).filter(Boolean);
      if (messages.length) return messages.join(' ');
    }
    return payload && payload.message ? String(payload.message) : fallback;
  }
  async function api(path, method, body) {
    var current = session();
    if (!current || !current.token) throw new Error('Sign in to your account to use player trading.');
    if (path === '/api/tf2grand/wallet' && (!method || method === 'GET') && body === undefined && window.TF2GRAND_PERFORMANCE) return window.TF2GRAND_ACCOUNT.api(path, {token:current.token});
    var headers = { Accept: 'application/json', Authorization: current.token };
    var options = { method: method || 'GET', headers: headers, cache: 'no-store' };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    var response;
    if (options.method !== "GET") window.TF2GRAND_PERFORMANCE?.invalidate();
    try { response = await fetch(API_ROOT + path, options); }
    catch (_) { throw new Error('Could not reach the account server. Try again.'); }
    finally { if (options.method !== "GET") window.TF2GRAND_PERFORMANCE?.invalidate(); }
    var payload = null;
    try { payload = await response.json(); } catch (_) {}
    if (!response.ok) {
      var error = new Error(apiError(payload, 'Request failed (' + response.status + ').'));
      error.status = response.status;
      throw error;
    }
    return payload || {};
  }
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }
  function setStatus(message, kind) {
    var node = $('trade-status');
    if (!node) return;
    node.textContent = String(message || '');
    node.dataset.kind = kind || 'info';
  }
  function setBusy(value) {
    state.busy = !!value;
    ['trade-send-btn', 'trade-refresh-btn', 'trade-inventory-refresh-btn', 'trade-accept-btn', 'trade-decline-btn', 'trade-cancel-detail-btn'].forEach(function (id) {
      var node = $(id); if (node) node.disabled = state.busy;
    });
  }
  function safeImageUrl(value) {
    var raw = String(value || '').trim();
    if (/^https?:\/\//i.test(raw)) return raw;
    if (/^(?:\.\/|\/)?images\//i.test(raw)) return new URL(raw.replace(/^\//,''), document.baseURI).href;
    return '';
  }
  function itemCard(item, selected, onClick, compact) {
    var button = el('button', 'trade-item' + (selected ? ' is-selected' : '') + (compact ? ' is-compact' : ''));
    button.type = 'button';
    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    var imageWrap = el('span', 'trade-item-art');
    var source = safeImageUrl(item.image);
    var palette={common:'#aab0aa',rare:'#79baf1',vintage:'#79baf1',legendary:'#f2cf6c',strange:'#ffa64d',mythical:'#ef55df',unusual:'#ef55df',genuine:'#74d386',haunted:'#58d9b3',collector:'#ff555f',top:'#62e7d9',voro:'#f079b7'};
    button.style.borderColor=palette[String(item.rarity||'').toLowerCase()]||palette.common;
    if (source) {
      var image = el('img', ''); image.src = source; image.alt = ''; image.loading = 'eager'; image.onerror=function(){image.replaceWith(el('span','trade-item-fallback','▧'));}; imageWrap.appendChild(image);
    } else imageWrap.appendChild(el('span', 'trade-item-fallback', '▧'));
    var details = el('span', 'trade-item-details');
    details.appendChild(el('strong', 'trade-item-name', (item.customName?'"'+item.customName+'"':item.name) || 'Unknown item'));
    details.appendChild(el('span', 'trade-item-value', '⛃ ' + money(item.price)));
    button.appendChild(imageWrap); button.appendChild(details);
    if (selected) button.appendChild(el('span', 'trade-item-check', '✓'));
    button.addEventListener('click', function () { if (typeof onClick === 'function') onClick(item); });
    return button;
  }
  function injectInterface() {
    if ($('trading-section')) return;
    var nav = document.querySelector('.nav-links');
    if (nav && !nav.querySelector('a[href="#trading-section"]')) {
      var link = el('a', '', 'Trading'); link.href = '#trading-section';
      var backpackLink = nav.querySelector('a[href="#inventory-section"]');
      if (backpackLink && backpackLink.nextSibling) nav.insertBefore(link, backpackLink.nextSibling);
      else nav.appendChild(link);
    }

    var section = el('section', 'feature-section panel trading-section');
    section.id = 'trading-section';
    section.setAttribute('aria-labelledby', 'trading-title');
    section.innerHTML = [
      '<div class="section-heading"><div><div class="eyebrow">PLAYER EXCHANGE</div><h2 id="trading-title">PLAYER <span class="title-spark">TRADING</span></h2><p>Send item offers, review incoming trades, and exchange items securely.</p></div><span class="section-counter">SERVER-LOCKED ITEMS</span></div>',
      '<div class="trade-top-note">Items committed to a pending trade are locked in your TF2GRAND inventory. They cannot be reused in Coinflip or another activity that checks the shared reservation system. The Marketplace and future game modes will use this same lock.</div>',
      '<div class="trade-columns">',
      ' <div class="trade-panel-card"><div class="trade-panel-title"><div><div class="label-caps">NEW OFFER</div><h3>CREATE A TRADE</h3></div></div>',
      '  <label class="trade-label" for="trade-recipient">RECIPIENT USERNAME</label><input class="site-input" id="trade-recipient" maxlength="32" autocomplete="off" placeholder="Enter their exact username">',
      '  <div class="trade-picker-heading"><div><strong>YOUR AVAILABLE ITEMS</strong><small>Select the items you want to offer.</small></div><div class="trade-picker-actions"><span id="trade-create-count">0 SELECTED</span><button class="theme-btn" id="trade-inventory-refresh-btn" type="button">↻ REFRESH INVENTORY</button></div></div>',
      '  <div class="trade-item-grid" id="trade-create-inventory"><div class="trade-empty">Sign in to load your PocketBase backpack.</div></div>',
      '  <button class="theme-btn" id="trade-load-recipient" type="button">LOAD RECIPIENT BACKPACK</button><p id="trade-recipient-status" class="trade-status" role="status" aria-live="polite">Enter a username and load their backpack.</p><div class="trade-picker-heading">ITEMS YOU REQUEST (optional)</div><div class="trade-item-grid" id="trade-request-inventory"></div>',
      '  <div class="trade-create-footer"><div><span>YOUR OFFER</span><strong id="trade-create-total">⛃ 0.00</strong></div><button class="cta-btn" id="trade-send-btn" type="button">SEND TRADE OFFER</button></div>',
      ' </div>',
      ' <div class="trade-panel-card"><div class="trade-panel-title"><div><div class="label-caps">INBOX / OUTBOX</div><h3>TRADE OFFERS</h3></div><button class="theme-btn" id="trade-refresh-btn" type="button">↻ REFRESH</button></div>',
      '  <div class="trade-list" id="trade-list"><div class="trade-empty">Sign in to load your trade offers.</div></div>',
      ' </div>',
      '</div>',
      '<div class="trade-detail-panel" id="trade-detail" hidden></div>',
      '<p class="trade-status" id="trade-status" role="status" aria-live="polite">Sign in to use player-to-player trading.</p>'
    ].join('');

    var inventory = $('inventory-section');
    var pure = $('pure-currency-section');
    if (pure && pure.parentNode) pure.parentNode.insertBefore(section, pure);
    else if (inventory && inventory.parentNode) inventory.parentNode.insertBefore(section, inventory.nextSibling);
    else {
      var main = document.querySelector('main');
      if (main) main.appendChild(section);
    }
  }
  function renderCreateInventory() {
    var root = $('trade-create-inventory');
    if (!root) return;
    root.replaceChildren();
    var items = availableItems();
    if (!state.wallet) {
      root.appendChild(el('div', 'trade-empty', 'Sign in to a account to load its backpack.'));
      updateCreateSummary(); return;
    }
    if (!Array.isArray(state.wallet.inventory) || state.wallet.inventory.length === 0) {
      root.appendChild(el('div', 'trade-empty', 'This account has no imported backpack items yet. Your older profile save is separate until it is imported.'));
      updateCreateSummary(); return;
    }
    if (!items.length) {
      root.appendChild(el('div', 'trade-empty', 'No available tradeable items. Reserved, favorited, and zero-value items cannot be offered.'));
      updateCreateSummary(); return;
    }
    items.forEach(function (item) {
      var selected = !!state.selectedCreate[item.id];
      root.appendChild(itemCard(item, selected, function (chosen) {
        if (state.selectedCreate[chosen.id]) delete state.selectedCreate[chosen.id];
        else state.selectedCreate[chosen.id] = true;
        renderCreateInventory();
      }, false));
    });
    updateCreateSummary();
  }
  function updateCreateSummary() {
    var ids = Object.keys(state.selectedCreate);
    var count = $('trade-create-count');
    var total = $('trade-create-total');
    if (count) count.textContent = ids.length + ' SELECTED';
    if (total) total.textContent = '⛃ ' + moneyCents(totalForIds(ids));
    var button = $('trade-send-btn');
    if (button) button.disabled = state.busy || (ids.length < 1 && !Object.keys(state.requested).length);
  }
  function itemSummaryList(items) {
    var wrap = el('div', 'trade-summary-items');
    (Array.isArray(items) ? items : []).slice(0, 8).forEach(function (item) {
      var row = el('div', 'trade-summary-item');
      row.appendChild(el('span', 'trade-summary-name', (item.customName?'"'+item.customName+'"':item.name) || 'Unknown item'));
      row.appendChild(el('span', 'trade-summary-price', '⛃ ' + money(item.price)));
      wrap.appendChild(row);
    });
    if (!items || !items.length) wrap.appendChild(el('div', 'trade-summary-empty', 'No items added yet.'));
    if (items && items.length > 8) wrap.appendChild(el('div', 'trade-summary-empty', '+ ' + (items.length - 8) + ' more items'));
    return wrap;
  }
  function renderTradeList() {
    var root = $('trade-list');
    if (!root) return;
    root.replaceChildren();
    if (!state.trades.length) {
      root.appendChild(el('div', 'trade-empty', 'You do not have any trade offers yet.'));
      return;
    }
    state.trades.forEach(function (trade) {
      var incoming = trade.viewerRole === 'recipient';
      var other = incoming ? trade.creator : trade.recipient;
      var card = el('article', 'trade-offer-card status-' + String(trade.status || 'pending'));
      var header = el('div', 'trade-offer-header');
      var heading = el('div', '');
      heading.appendChild(el('strong', 'trade-offer-player', (incoming ? 'FROM ' : 'TO ') + (other && other.username || 'Unknown player')));
      heading.appendChild(el('span', 'trade-offer-direction', incoming ? 'INCOMING OFFER' : 'OUTGOING OFFER'));
      header.appendChild(heading); header.appendChild(el('span', 'trade-status-pill', String(trade.status || 'unknown').toUpperCase()));
      card.appendChild(header);
      var offered = incoming ? trade.creator.items : trade.creator.items;
      var displayedTotal = incoming ? trade.creator.totalCents : trade.creator.totalCents;
      card.appendChild(itemSummaryList(offered));
      card.appendChild(el('div', 'trade-offer-total', 'Offered value: ⛃ ' + moneyCents(displayedTotal)));
      if (trade.status === 'completed') {
        card.appendChild(el('div', 'trade-completed-note', 'Both players traded their items successfully.'));
      }
      var actions = el('div', 'trade-offer-actions');
      if (trade.status === 'pending' && incoming) {
        var review = el('button', 'theme-btn trade-review-btn', 'REVIEW OFFER'); review.type = 'button';
        review.addEventListener('click', function () { openTrade(trade.id); }); actions.appendChild(review);
      } else if (trade.status === 'pending' && !incoming) {
        var cancel = el('button', 'theme-btn danger', 'CANCEL OFFER'); cancel.type = 'button';
        cancel.addEventListener('click', function () { cancelTrade(trade.id); }); actions.appendChild(cancel);
      } else {
        var view = el('button', 'theme-btn', 'VIEW DETAILS'); view.type = 'button';
        view.addEventListener('click', function () { openTrade(trade.id); }); actions.appendChild(view);
      }
      card.appendChild(actions);
      root.appendChild(card);
    });
  }
  function partyPanel(title, player, items, totalCents) {
    var panel = el('div', 'trade-party-panel');
    panel.appendChild(el('div', 'trade-party-heading', title + ' — ' + (player && player.username || 'Unknown player')));
    panel.appendChild(itemSummaryList(items));
    panel.appendChild(el('div', 'trade-offer-total', 'Item value: ⛃ ' + moneyCents(totalCents)));
    return panel;
  }
  function renderDetail() {
    var root = $('trade-detail');
    if (!root) return;
    root.replaceChildren();
    if (!state.activeTrade) { root.hidden = true; return; }
    root.hidden = false;
    var trade = state.activeTrade;
    var isRecipient = trade.viewerRole === 'recipient';
    var pending = trade.status === 'pending';
    var title = el('div', 'trade-detail-heading');
    title.appendChild(el('div', 'label-caps', 'TRADE #' + trade.id));
    title.appendChild(el('h3', '', pending ? (isRecipient ? 'REVIEW INCOMING OFFER' : 'OFFER SENT') : 'TRADE DETAILS'));
    title.appendChild(el('p', '', 'Status: ' + String(trade.status || '').toUpperCase()));
    root.appendChild(title);
    var parties = el('div', 'trade-detail-parties');
    parties.appendChild(partyPanel('OFFER FROM', trade.creator, trade.creator.items, trade.creator.totalCents));
    parties.appendChild(partyPanel('OFFER TO', trade.recipient, trade.recipient.items, trade.recipient.totalCents));
    root.appendChild(parties);

    if (pending && isRecipient) {
      root.appendChild(el('p','trade-detail-hint','Review the exact items above. Requested items must still be available when you accept.'));
    } else if (pending) {
      root.appendChild(el('p', 'trade-detail-hint', 'Your offered items are locked while you wait for the recipient. You can cancel the offer to unlock them.'));
    }

    var actions = el('div', 'trade-detail-actions');
    if (pending && isRecipient) {
      var accept = el('button', 'cta-btn', 'ACCEPT & EXCHANGE ITEMS'); accept.id = 'trade-accept-btn'; accept.type = 'button';
      accept.disabled = state.busy;
      accept.addEventListener('click', acceptTrade);
      var decline = el('button', 'theme-btn danger', 'DECLINE OFFER'); decline.id = 'trade-decline-btn'; decline.type = 'button';
      decline.disabled = state.busy; decline.addEventListener('click', declineTrade);
      actions.appendChild(accept); actions.appendChild(decline);
    } else if (pending && !isRecipient) {
      var cancel = el('button', 'theme-btn danger', 'CANCEL OFFER'); cancel.id = 'trade-cancel-detail-btn'; cancel.type = 'button';
      cancel.disabled = state.busy; cancel.addEventListener('click', function () { cancelTrade(trade.id); }); actions.appendChild(cancel);
    }
    var close = el('button', 'theme-btn secondary', 'CLOSE DETAILS'); close.type = 'button';
    close.addEventListener('click', function () { state.activeTrade = null; state.selectedAccept = {}; renderDetail(); });
    actions.appendChild(close); root.appendChild(actions);
  }
  var refreshSerial = 0;
  async function refreshAll() {
    var serial = ++refreshSerial;
    var current = session();
    function stillCurrent() { var now = session(); return serial === refreshSerial && !!now && now.token === current.token; }
    if (!current || !current.token) {
      state.wallet = null;
      state.trades = [];
      state.activeTrade = null;
      state.selectedCreate = {};
      state.selectedAccept = {};
      renderCreateInventory(); renderTradeList(); renderDetail();
      setStatus('Sign in to your account to use player trading.', 'warning');
      return;
    }
    if (state.busy) return;
    setStatus('Loading your backpack…', 'info');
    try {
      var walletResult = await api('/api/tf2grand/wallet');
      if (!stillCurrent()) return;
      state.wallet = walletResult;
    } catch (error) {
      if (!stillCurrent()) return;
      state.wallet = null;
      renderCreateInventory();
      setStatus('Balance request failed: ' + (error.message || 'Unknown error') +
        (error.status ? ' (HTTP ' + error.status + ')' : ''), 'error');
      return;
    }

    setStatus('Loading your trade offers…', 'info');
    try {
      var offerResult = await api('/api/tf2grand/trades');
      if (!stillCurrent()) return;
      state.trades = Array.isArray(offerResult.trades) ? offerResult.trades : [];
    } catch (error) {
      if (!stillCurrent()) return;
      state.trades = [];
      renderCreateInventory(); renderTradeList(); renderDetail();
      setStatus('Trading request failed: ' + (error.message || 'Unknown error') +
        (error.status ? ' (HTTP ' + error.status + ')' : ''), 'error');
      return;
    }

    var valid = {};
    availableItems().forEach(function (item) { valid[item.id] = true; });
    Object.keys(state.selectedCreate).forEach(function (id) { if (!valid[id]) delete state.selectedCreate[id]; });
    Object.keys(state.selectedAccept).forEach(function (id) { if (!valid[id]) delete state.selectedAccept[id]; });
    renderCreateInventory(); renderTradeList(); renderDetail();

    var inventoryCount = state.wallet && Array.isArray(state.wallet.inventory) ? state.wallet.inventory.length : 0;
    if (inventoryCount === 0) {
      setStatus('This account has no imported items yet. Import the profile save before trying to trade.', 'warning');
    } else {
      setStatus('Trading connected. Loaded ' + inventoryCount + ' items and ' + state.trades.length + ' trade offers.', 'success');
    }
  }
  async function createTrade() {
    if (state.busy) return;
    var recipient = $('trade-recipient');
    var username = recipient ? recipient.value.trim() : '';
    var itemIds = Object.keys(state.selectedCreate);
    if (username !== state.loadedUsername) { setStatus("Load the recipient backpack first.", "error"); return; }
    if (!username) { setStatus('Enter the recipient’s exact TF2GRAND username.', 'error'); return; }
    if (itemIds.length > 20) { setStatus('Select no more than 20 items.', 'error'); return; }
    if (!itemIds.length && !Object.keys(state.requested).length) { setStatus('Select at least one item on either side.', 'error'); return; }
    if (!window.confirm('Send a trade offer to ' + username + '? Your selected items will be locked until the offer is completed, cancelled, declined, or expires.')) return;
    setBusy(true); setStatus('Creating your trade offer…', 'info');
    try {
      var result = await api('/api/tf2grand/trades', 'POST', { recipientUsername: username, itemIds: itemIds, requestedIds: Object.keys(state.requested), requestId: requestId() });
      state.selectedCreate = {}; clearRequested();
      if (recipient) recipient.value = '';
      state.activeTrade = result.trade || null;
      setStatus(result.duplicate ? 'This trade request was already processed.' : 'Trade offer sent. Your offered items are now locked.', 'success');
      await loadAfterAction();
    } catch (error) { setStatus(error.message || 'Could not create the trade offer.', 'error'); }
    finally { setBusy(false); updateCreateSummary(); }
  }
  async function openTrade(id) {
    if (state.busy) return;
    try {
      var result = await api('/api/tf2grand/trades/' + encodeURIComponent(id));
      state.activeTrade = result.trade || null;
      state.selectedAccept = {};
      renderDetail();
      if ($('trade-detail')) $('trade-detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setStatus('Trade details loaded.', 'success');
    } catch (error) { setStatus(error.message || 'Could not load that trade.', 'error'); }
  }
  async function acceptTrade() {
    if (state.busy || !state.activeTrade) return;
    var ids = Object.keys(state.selectedAccept);

    if (!window.confirm('Accept this trade? The items on both sides will transfer immediately. This cannot be undone.')) return;
    setBusy(true); setStatus('Completing the exchange…', 'info');
    try {
      var result = await api('/api/tf2grand/trades/' + encodeURIComponent(state.activeTrade.id) + '/accept', 'POST', { itemIds: ids });
      state.activeTrade = result.trade || null; state.selectedAccept = {};
      setStatus('Trade completed. Both players’ items have been transferred.', 'success');
      await loadAfterAction();
    } catch (error) { setStatus(error.message || 'Could not accept the trade.', 'error'); }
    finally { setBusy(false); }
  }
  async function declineTrade() {
    if (state.busy || !state.activeTrade) return;
    if (!window.confirm('Decline this trade? The sender’s offered items will be unlocked.')) return;
    setBusy(true);
    try {
      await api('/api/tf2grand/trades/' + encodeURIComponent(state.activeTrade.id) + '/decline', 'POST', {});
      state.activeTrade = null; state.selectedAccept = {};
      setStatus('Trade declined. The sender’s items have been unlocked.', 'success');
      await loadAfterAction();
    } catch (error) { setStatus(error.message || 'Could not decline the trade.', 'error'); }
    finally { setBusy(false); }
  }
  async function cancelTrade(id) {
    if (state.busy) return;
    if (!window.confirm('Cancel this trade offer? Your offered items will be unlocked.')) return;
    setBusy(true);
    try {
      await api('/api/tf2grand/trades/' + encodeURIComponent(id) + '/cancel', 'POST', {});
      state.activeTrade = null;
      setStatus('Trade offer cancelled. Your items have been unlocked.', 'success');
      await loadAfterAction();
    } catch (error) { setStatus(error.message || 'Could not cancel the trade.', 'error'); }
    finally { setBusy(false); }
  }
  async function loadAfterAction() {
    var results = await Promise.all([api('/api/tf2grand/wallet'), api('/api/tf2grand/trades')]);
    state.wallet = results[0];
    state.trades = Array.isArray(results[1].trades) ? results[1].trades : [];
    renderCreateInventory(); renderTradeList(); renderDetail();
  }
  function accountKey(){ var s=session(); return s && s.record && s.record.id ? String(s.record.id) : null; }
  function recipientStatus(message,kind){ var n=$("trade-recipient-status"); if(n){n.textContent=message;n.dataset.kind=kind||"info";} }
  function clearRequested(){ state.recipientSerial++;state.recipientBusy=false;state.requested={}; state.recipientItems=[]; state.loadedUsername=""; var r=$("trade-request-inventory"); if(r)r.replaceChildren(); var b=$("trade-load-recipient");if(b)b.disabled=false;recipientStatus("Enter a username and load their backpack.");updateCreateSummary(); }
  function renderRequested(){ var r=$("trade-request-inventory"); r.replaceChildren(); state.recipientItems.forEach(function(item){r.appendChild(itemCard(item,!!state.requested[item.id],function(){if(state.requested[item.id])delete state.requested[item.id];else if(Object.keys(state.requested).length<20)state.requested[item.id]=true;renderRequested();},false));}); updateCreateSummary(); }
  async function loadRecipient(){
    if(state.recipientBusy)return;
    clearRequested(); var name=$("trade-recipient").value.trim(), owner=accountKey();
    if(!owner){recipientStatus("Sign in to load another backpack.","error");return;}
    if(!name){recipientStatus("Enter the recipient's exact username.","error");return;}
    var serial=state.recipientSerial;state.recipientBusy=true;$("trade-load-recipient").disabled=true;recipientStatus("Loading recipient backpack…");
    function current(){return serial===state.recipientSerial&&accountKey()===owner&&$("trade-recipient").value.trim()===name;}
    try {var result=await api("/api/tf2grand/trade-backpack/"+encodeURIComponent(name));if(!current())return;
      if(!Array.isArray(result.items))throw new Error("Invalid backpack response.");
      state.loadedUsername=name;state.recipientItems=result.items.filter(canTrade);renderRequested();
      recipientStatus(state.recipientItems.length ? "Loaded "+state.recipientItems.length+" available items." : "No available items. You can still send a gift.","success");
    } catch(e){if(current())recipientStatus(e.message+(e.status?" (HTTP "+e.status+")":""),"error");}
    finally {if(current()){state.recipientBusy=false;$("trade-load-recipient").disabled=false;}}
  }
  function bind() {
    $("trade-load-recipient").addEventListener("click",loadRecipient);
    $("trade-recipient").addEventListener("input",clearRequested);
    var send = $('trade-send-btn'); if (send) send.addEventListener('click', createTrade);
    var refresh = $('trade-refresh-btn'); if (refresh) refresh.addEventListener('click', refreshAll);
    var refreshInventory = $('trade-inventory-refresh-btn');
    if (refreshInventory) refreshInventory.addEventListener('click', refreshAll);

    window.addEventListener('tf2grand:walletchange',function(){
      var w=window.TF2GRAND_ECONOMY?.snapshot();if(!accountKey()||!w||!Array.isArray(w.inventory))return;
      state.wallet=w;var valid=new Set(availableItems().map(function(i){return i.id;}));
      Object.keys(state.selectedCreate).forEach(function(id){if(!valid.has(id))delete state.selectedCreate[id];});
      renderCreateInventory();
    });
    window.addEventListener('tf2grand:accountchange', function () {
      var key=accountKey();
      if(key===state.accountKey)return;
      state.accountKey=key;
      clearRequested();
      state.wallet = null;
      state.trades = [];
      state.activeTrade = null;
      state.selectedCreate = {};
      state.selectedAccept = {};
      refreshAll();
    });
  }
  function init() {
    if (state.initialized) return;
    state.initialized = true;
    injectInterface();
    state.accountKey=accountKey();
    bind();
    refreshAll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
