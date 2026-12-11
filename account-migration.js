/* =====================================================================
   TF2GRAND — one-time legacy browser-save import
   Imports coins, backpack items, and Pure from this browser into the
   signed-in PocketBase player account. Original localStorage is preserved.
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
    const storedCoins = localStorage.getItem('coins');
    const coins = storedCoins === null ? 20 : Number(storedCoins);
    if (!Number.isFinite(coins) || coins < 0 || coins > 10000000000) {
      throw new Error('The saved wallet value is invalid or too large to import.');
    }

    const rawInventory = readJSON('inventory', []);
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
      coinBalanceCents: Math.round(coins * 100),
      pures: pureCounts,
      items
    };
  }

  function localPreview() {
    try {
      const snapshot = readSnapshot();
      return 'This browser has ⛃ ' + (snapshot.coinBalanceCents / 100).toFixed(2) +
        ', ' + snapshot.items.length + ' backpack items, and ' +
        snapshot.pures.maxhead + ' Maxheads / ' + snapshot.pures.earbuds +
        ' Earbuds / ' + snapshot.pures.key + ' Keys / ' +
        snapshot.pures.refined + ' Refined.';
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
      <div class="grand-migration-warning">Important: browser saves can be edited and cannot be independently verified. Only import your own device's save. This is a one-time snapshot; your games will continue using browser storage until the shared-economy upgrade is installed. Do not use trading or the marketplace yet.</div>
      <button type="button" class="cta-btn grand-migration-button" id="grand-migration-import">IMPORT THIS DEVICE'S SAVE</button>
      <p class="grand-migration-status" id="grand-migration-status" role="status" aria-live="polite"></p>`;
    sessionPanel.append(panel);
    statusNode = $('grand-migration-status');
    importButton = $('grand-migration-import');
    previewNode = $('grand-migration-preview');
    importButton.addEventListener('click', runImport);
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
      if (previewNode) previewNode.textContent = 'A legacy save has already been imported into this account.';
      if (importButton) importButton.hidden = true;
      setStatus('Import already completed. Your original browser save has not been deleted.', 'success');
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

  async function runImport() {
    if (busy || !ACCOUNT || typeof ACCOUNT.getSession !== 'function' || typeof ACCOUNT.api !== 'function') return;
    const session = ACCOUNT.getSession();
    if (!session || !session.token || !session.record || !session.record.id) {
      setStatus('Sign in before importing a save.', 'error');
      return;
    }

    let snapshot;
    try {
      snapshot = readSnapshot();
    } catch (error) {
      setStatus(error.message, 'error');
      return;
    }

    const confirmed = window.confirm(
      'Import this browser\'s saved TF2GRAND data into ' + session.record.username + '?\n\n' +
      'Wallet: ' + (snapshot.coinBalanceCents / 100).toFixed(2) + ' coins\n' +
      'Backpack: ' + snapshot.items.length + ' items\n' +
      'Pure: ' + snapshot.pures.maxhead + ' Maxheads, ' + snapshot.pures.earbuds + ' Earbuds, ' +
      snapshot.pures.key + ' Keys, ' + snapshot.pures.refined + ' Refined\n\n' +
      'This is a one-time import. Browser saves can be edited and are not independently verified. ' +
      'Your original localStorage data will NOT be deleted.'
    );
    if (!confirmed) return;

    busy = true;
    render();
    setStatus('Importing your saved coins, items, and Pure…', 'info');
    try {
      const result = await ACCOUNT.api('/api/tf2grand/migrate-legacy', {
        method: 'POST',
        token: session.token,
        body: snapshot
      });

      const refreshed = await ACCOUNT.api('/api/collections/players/records/' + encodeURIComponent(session.record.id), {
        token: session.token
      });
      ACCOUNT.updateRecord(refreshed);
      setStatus('Import complete: ' + Number(result.importedItems || 0) + ' backpack items imported. Your original browser save remains untouched.', 'success');
    } catch (error) {
      // A request can succeed on the server even if the browser loses its response.
      // Refresh the account record to detect that case without repeating the import.
      try {
        const refreshed = await ACCOUNT.api('/api/collections/players/records/' + encodeURIComponent(session.record.id), {
          token: session.token
        });
        if (refreshed.legacyMigrationComplete === true) {
          ACCOUNT.updateRecord(refreshed);
          setStatus('The server reports this import was completed. Your original browser save remains untouched.', 'success');
          return;
        }
      } catch (_) {}
      const detail = error && error.message ? error.message : 'Unknown server error.';
      setStatus('Import failed: ' + detail, 'error');
    } finally {
      busy = false;
      render();
    }
  }

  window.addEventListener('tf2grand:accountchange', render);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render, { once: true });
  } else {
    render();
  }
})();
