/* =====================================================================
   TF2GRAND — one-time legacy browser-save import
   Imports coins, backpack items, and Pure from this browser into the
   signed-in PocketBase player account. Guest storage is cleared only after a verified transfer.
   ===================================================================== */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const ACCOUNT = window.TF2GRAND_ACCOUNT;
  const API_ROOT = String(window.TF2GRAND_POCKETBASE_URL || 'http://127.0.0.1:8090').replace(/\/+$/, '');
  const PANEL_ID = 'grand-legacy-migration';
  let panel;
  let statusNode;
  let importButton;
  let previewNode;
  let busy = false;
  let statusMessage = '';
  let statusKind = 'info';
  let activeAccountId = '';

  function readJSON(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value == null ? fallback : value;
    } catch (_) {
      return fallback;
    }
  }

  function readSnapshot() {
    let guestId=localStorage.getItem('tf2grand_guest_transfer_id');
    if (!guestId) { guestId=crypto.randomUUID(); localStorage.setItem('tf2grand_guest_transfer_id',guestId); }
    const storedCoins = localStorage.getItem('coins');
    const coins = storedCoins === null ? 20 : Number(storedCoins);
    if (!Number.isFinite(coins) || coins < 0 || coins > 10000000000) {
      throw new Error('The saved wallet value is invalid or too large to import.');
    }

    const rawInventory = readJSON('inventory', []);
    if (Number(readJSON('tf2grand_rakeback_v1', {}).pendingUnits || 0)>0) throw new Error('Claim pending rakeback before importing.');
    if (readJSON('tf2grand_vault_v1', []).length) throw new Error('Withdraw all vault items into your backpack before importing.');
    if (!Array.isArray(rawInventory)) throw new Error('The saved backpack is not a valid item list.');
    if (rawInventory.length > 2500) throw new Error('This backpack contains more than 2,500 items. Please contact the site administrator before importing it.');

    const rawPure = readJSON('pures', {});
    const pures = rawPure && typeof rawPure === 'object' && !Array.isArray(rawPure) ? rawPure : {};
    const pureCounts = {};
    ['maxhead', 'earbuds', 'key', 'refined'].forEach((id) => {
      const amount = Number(pures[id] || 0);
      if (!Number.isFinite(amount) || amount < 0 || Math.floor(amount) !== amount || amount > 100000000) {
        throw new Error('The saved Pure balance for ' + id + ' is invalid.');
      }
      pureCounts[id] = amount;
    });

    const items = rawInventory.map((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error('Backpack item #' + (index + 1) + ' is not valid.');
      }
      return item;
    });

    return {
      guestId,
      coinBalanceCents: Math.round(coins * 100),
      pures: pureCounts,
      items,
      progress: readJSON("tf2grand_reward_path_v1", {level:1,xp:0,totalSpent:0,claimed:[]})
    };
  }

  function localPreview() {
    try {
      const snapshot = readSnapshot();
      return 'This browser has ⛃ ' + (snapshot.coinBalanceCents / 100).toFixed(2) +
        ', ' + snapshot.items.length + ' backpack items, and ' +
        snapshot.pures.maxhead + ' Maxheads / ' + snapshot.pures.earbuds +
        ' Earbuds / ' + snapshot.pures.key + ' Keys / ' +
        snapshot.pures.refined + ' Refined. Level ' + snapshot.progress.level + ' / ' + snapshot.progress.xp + ' XP.';
    } catch (error) {
      return error.message;
    }
  }

  function setStatus(message, kind) {
    statusMessage = String(message || '');
    statusKind = kind || 'info';
    if (!statusNode) return;
    statusNode.textContent = statusMessage;
    statusNode.dataset.kind = statusKind;
  }

  function ensurePanel() {
    if (panel && panel.isConnected) return;
    const sessionPanel = $('grand-account-session');
    if (!sessionPanel) return;

    panel = document.createElement('section');
    panel.id = PANEL_ID;
    panel.className = 'grand-migration-panel';
    panel.innerHTML = `
      <div class="grand-migration-heading">LEGACY SAVE / ONE-TIME IMPORT</div>
      <p class="grand-migration-copy">Import the coins, backpack, and Pure saved in this browser into this signed-in account.</p>
      <p class="grand-migration-preview" id="grand-migration-preview"></p>
      <div class="grand-migration-warning">Important: browser saves can be edited and cannot be independently verified. Only import your own device's save. This is a one-time transfer; your games will continue using browser storage until the shared-economy upgrade is installed. Do not use trading or the marketplace yet.</div>
      <button type="button" class="cta-btn grand-migration-button" id="grand-migration-import">IMPORT THIS DEVICE'S SAVE</button>
      <p class="grand-migration-status" id="grand-migration-status" role="status" aria-live="polite"></p>`;
    sessionPanel.append(panel);
    statusNode = $('grand-migration-status');
    importButton = $('grand-migration-import');
    previewNode = $('grand-migration-preview');
    importButton.addEventListener('click', () => runImport(false).catch(error => setStatus(error.message,'error')));
  }

  function render() {
    ensurePanel();
    if (!panel || !ACCOUNT || typeof ACCOUNT.getSession !== 'function') return;
    const session = ACCOUNT.getSession();
    const signedIn = Boolean(session && session.record && session.record.id);
    panel.hidden = !signedIn;
    if (!signedIn) {
      activeAccountId = '';
      statusMessage = '';
      statusKind = 'info';
      return;
    }

    if (activeAccountId !== session.record.id) {
      activeAccountId = session.record.id;
      statusMessage = '';
      statusKind = 'info';
    }

    if (session.record.legacyMigrationComplete === true) {
      if (previewNode) previewNode.textContent = 'A legacy save has already been imported into this account.' + (session.record.rewardProgress ? ' Account level: '+session.record.rewardProgress.level+' / '+session.record.rewardProgress.xp+' XP.' : '');
      if (importButton) importButton.hidden = true;
      setStatus('Import already completed. No further import is available for this account.', 'success');
      return;
    }

    if (previewNode) previewNode.textContent = localPreview();
    if (importButton) {
      importButton.hidden = false;
      importButton.disabled = busy;
      importButton.textContent = busy ? 'IMPORTING…' : 'IMPORT THIS DEVICE\'S SAVE';
    }
    if (!statusMessage) setStatus('This account has not imported a legacy save yet.', 'info');
    else setStatus(statusMessage, statusKind);
  }

  async function runImport(automatic = false) {
    if (busy || !ACCOUNT || typeof ACCOUNT.getSession !== 'function' || typeof ACCOUNT.api !== 'function') return;
    const session = ACCOUNT.getSession();
    if (!session || !session.token || !session.record || !session.record.id) {
      setStatus('Sign in before importing a save.', 'error');
      return;
    }

    const prior=readJSON('tf2grand_transfer_pending',null);
    if(prior && prior.account!==session.record.id) {setStatus('Resolve the previous transfer using its original account first.','error');return;}
    let snapshot;
    try {
      snapshot = readSnapshot();
    } catch (error) {
      setStatus(error.message, 'error');
      if (automatic) throw error;
      return;
    }

    if ((typeof isSpinning !== 'undefined' && isSpinning) || (typeof isFlipping !== 'undefined' && isFlipping) || (typeof Upgrader !== 'undefined' && Upgrader.upgrading) || (typeof Champion !== 'undefined' && Champion.battleRunning) || (typeof Blackjack !== 'undefined' && Blackjack.running) || (typeof CaseBattle !== 'undefined' && CaseBattle.running) || (typeof rewardReelBusy !== 'undefined' && rewardReelBusy) || (typeof FreeCoinsCase !== 'undefined' && FreeCoinsCase.opening) || window.TF2GRAND_EXTRA_BUSY?.() || window.TF2GRAND_WHEEL_BUSY?.() || ['tf2grand_blackjack_escrow_v1','tf2grand_casebattle_escrow_v1','tf2grand_champion_escrow','tf2grand_jackpot_pending_v2','tf2grand_vault_transfer_v1'].some(k=>localStorage.getItem(k))) { throw new Error('Finish all guest games and vault transfers first.'); }
    const confirmed = automatic || window.confirm(
      'Import this browser\'s saved TF2GRAND data into ' + session.record.username + '?\n\n' +
      'Wallet: ' + (snapshot.coinBalanceCents / 100).toFixed(2) + ' coins\n' +
      'Backpack: ' + snapshot.items.length + ' items\n' +
      'Pure: ' + snapshot.pures.maxhead + ' Maxheads, ' + snapshot.pures.earbuds + ' Earbuds, ' +
      snapshot.pures.key + ' Keys, ' + snapshot.pures.refined + ' Refined\n\n' +
      'This is a one-time import. Browser saves can be edited and are not independently verified. ' +
      'Your transferred guest progress will reset after server confirmation.'
    );
    if (!confirmed) return;

    busy = true;
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#111e;color:white;display:grid;place-items:center;font:20px sans-serif';
    overlay.textContent = 'Transferring guest save. Do not close this page.';
    document.body.append(overlay);
    try {
      const serialized = JSON.stringify(snapshot);
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serialized));
      const receipt = Array.from(new Uint8Array(digest), n=>n.toString(16).padStart(2,'0')).join('');
      const pending = {account:session.record.id,receipt};
      if(prior && prior.receipt!==receipt) throw new Error('Previous transfer unresolved and guest save changed. Contact administrator.');
      localStorage.setItem('tf2grand_transfer_pending',JSON.stringify(pending));
      let transferError; try { await ACCOUNT.api('/api/tf2grand/migrate-legacy',{method:'POST',token:session.token,body:{...snapshot,receipt}}); } catch (error) { transferError=error; }
      const refreshed = await ACCOUNT.api('/api/collections/players/records/'+encodeURIComponent(session.record.id),{token:session.token});
      if (!refreshed.legacyMigrationComplete || refreshed.legacyImportReceipt !== receipt) throw new Error((transferError ? transferError.message + ' — ' : '') + 'Transfer not confirmed. Guest data retained.');
      if (JSON.stringify(readSnapshot()) !== serialized) throw new Error('Guest save changed during transfer. Guest data retained; contact administrator.');
      resetGuest();
    } catch(error) { setStatus(error.message,'error'); if (automatic) throw error; }
    finally { overlay.remove(); busy=false; }
  }
  function resetGuest() {
    for (const key of ['coins','inventory','pures','recentDrops','tf2grand_recent_wins_v1','tf2grand_reward_path_v1','tf2grand_player_profile_v1','tf2grand_bot_wins_v1','tf2grand_vault_v1','tf2grand_guest_transfer_id']) localStorage.removeItem(key);
    localStorage.setItem('coins','20');
    localStorage.removeItem('tf2grand_transfer_pending');
    location.reload();
  }
  async function recoverTransfer() {
    const pending=readJSON('tf2grand_transfer_pending',null), session=ACCOUNT.getSession();
    if (!pending || !session || pending.account!==session.record.id || busy) return;
    try {
      const r=await ACCOUNT.api('/api/collections/players/records/'+encodeURIComponent(pending.account),{token:session.token});
      if (!r.legacyMigrationComplete || r.legacyImportReceipt!==pending.receipt) return;
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(readSnapshot())));
      if(Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')===pending.receipt) resetGuest();
      else setStatus('Previous transfer confirmed, but guest save changed. Contact administrator before clearing it.','error');
    } catch (_) { /* preserve guest data */ }
  }

  window.TF2GRAND_TRANSFER = {run: () => runImport(true), preview: readSnapshot};
  window.addEventListener('tf2grand:accountchange', () => {render(); recoverTransfer();});
  recoverTransfer();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render, { once: true });
  } else {
    render();
  }
})();
