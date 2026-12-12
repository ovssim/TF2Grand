/* =====================================================================
   TF2GRAND — username/password account connection
   Stage 1: registration, login, logout, and persisted PocketBase session.
   The existing game wallet and inventory remain local until the secure
   server-side economy/migration stage is installed.
   ===================================================================== */
(() => {
  'use strict';

  const COLLECTION = 'players';
  const STORAGE_KEY = 'tf2grand_pb_auth_v1';
  const API_ROOT = String(window.TF2GRAND_POCKETBASE_URL || 'http://127.0.0.1:8090').replace(/\/+$/, '');
  const $ = (id) => document.getElementById(id);

  let session = loadSession();
  let activeTab = 'login';
  let modal;
  let accountButton;
  let statusNode;
  let loginForm;
  let registerForm;
  let sessionPanel;
  let tabs;

  function loadSession() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!saved || typeof saved.token !== 'string' || !saved.token) return null;
      return { token: saved.token, record: safeRecord(saved.record || {}) };
    } catch (_) {
      return null;
    }
  }

  function safeRecord(record) {
    return {
      id: String(record.id || ''),
      username: String(record.username || ''),
      role: String(record.role || 'player'),
      coinBalance: Number(record.coinBalance || 0),
      banned: record.banned === true,
      legacyMigrationComplete: record.legacyMigrationComplete === true,
      rewardProgress: record.rewardProgress || null,
      legacyImportReceipt: record.legacyImportReceipt || "",
      pureMaxhead: Number(record.pureMaxhead || 0),
      pureEarbuds: Number(record.pureEarbuds || 0),
      pureKey: Number(record.pureKey || 0),
      pureRefined: Number(record.pureRefined || 0)
    };
  }

  function saveSession(authData) {
    if (!session && ((typeof Blackjack !== "undefined" && Blackjack.running)||(typeof CaseBattle!=="undefined"&&CaseBattle.running)||(typeof Upgrader!=="undefined"&&Upgrader.upgrading)||(typeof Champion!=="undefined"&&Champion.battleRunning)||(typeof isSpinning!=="undefined"&&isSpinning)||(typeof isFlipping!=="undefined"&&isFlipping)||window.TF2GRAND_EXTRA_BUSY?.()||window.TF2GRAND_WHEEL_BUSY?.())) throw new Error("Finish your active guest games before signing in.");
    if (!authData || typeof authData.token !== 'string' || !authData.record) {
      throw new Error('PocketBase returned an incomplete login response.');
    }
    session = { token: authData.token, record: safeRecord(authData.record) };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch (_) {
      session = null;
      throw new Error('Your browser could not save the login session. Check browser storage settings.');
    }
    renderAccountButton();
    window.dispatchEvent(new Event('tf2grand:accountchange'));
  }

  function clearSession() {
    session = null;
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    renderAccountButton();
    window.dispatchEvent(new Event('tf2grand:accountchange'));
  }

  function updateSessionRecord(record) {
    if (!session || !record) return;
    session.record = safeRecord(record);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(session)); } catch (_) {}
    renderSignedInPanel();
    window.dispatchEvent(new Event('tf2grand:accountchange'));
  }

  function formatApiError(payload, fallback) {
    if (payload && payload.data && typeof payload.data === 'object') {
      const messages = Object.values(payload.data)
        .map((entry) => entry && (entry.message || entry.code))
        .filter(Boolean);
      if (messages.length) return messages.join(' ');
    }
    return payload && payload.message ? String(payload.message) : fallback;
  }

  async function api(path, options) {
    const opts = options || {};
    const headers = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    if (opts.token) headers.Authorization = opts.token;

    let response;
    try {
      response = await fetch(API_ROOT + path, {
        method: opts.method || 'GET',
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        cache: 'no-store'
      });
    } catch (_) {
      throw new Error('Cannot reach the TF2GRAND account server. Make sure PocketBase is running and the configured address is correct.');
    }

    let payload = null;
    try { payload = await response.json(); } catch (_) {}
    if (!response.ok) {
      const error = new Error(formatApiError(payload, 'Request failed (' + response.status + ').'));
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    return payload;
  }

  function setStatus(message, kind) {
    if (!statusNode) return;
    statusNode.textContent = String(message || '');
    statusNode.dataset.kind = kind || 'info';
  }

  function renderAccountButton() {
    if (!accountButton) return;
    if (session && session.record && session.record.username) {
      accountButton.textContent = session.record.username;
      accountButton.setAttribute('aria-label', 'Account: ' + session.record.username);
      accountButton.dataset.signedIn = 'true';
    } else {
      accountButton.textContent = 'SIGN IN';
      accountButton.setAttribute('aria-label', 'Sign in or create an account');
      accountButton.dataset.signedIn = 'false';
    }
  }

  function showTab(tab) {
    activeTab = tab === 'register' ? 'register' : 'login';
    if (loginForm) loginForm.hidden = activeTab !== 'login';
    if (registerForm) registerForm.hidden = activeTab !== 'register';
    if (tabs) {
      tabs.querySelectorAll('[data-account-tab]').forEach((button) => {
        const active = button.dataset.accountTab === activeTab;
        button.classList.toggle('active', active);
        button.setAttribute('aria-selected', String(active));
      });
    }
    setStatus(activeTab === 'register' ? 'Create an account with a username and password.' : 'Sign in with your TF2GRAND username and password.', 'info');
  }

  function renderSignedInPanel() {
    const signedIn = Boolean(session && session.record && session.record.id);
    if (sessionPanel) sessionPanel.hidden = !signedIn;
    if (tabs) tabs.hidden = signedIn;
    if (loginForm) loginForm.hidden = signedIn || activeTab !== 'login';
    if (registerForm) registerForm.hidden = signedIn || activeTab !== 'register';
    if (signedIn) {
      const name = $('grand-account-username');
      const role = $('grand-account-role');
      if (name) name.textContent = session.record.username;
      if (role) role.textContent = session.record.role;
      setStatus(
        session.record.legacyMigrationComplete
          ? 'Your account is connected. A legacy save has been imported; the games still use browser storage until the shared-economy upgrade is installed. \n To put it simpy, do not use this for now.'
          : "Your account is connected. You can import this browser\'s previous TF2GRAND save below.",
        'info'
      );
    }
    renderAccountButton();
  }

  function openModal() {
    if (!modal) return;
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    renderSignedInPanel();
    if (!session) showTab(activeTab);
    const focusTarget = session ? $('grand-account-logout') : (activeTab === 'register' ? $('grand-register-username') : $('grand-login-username'));
    if (focusTarget) focusTarget.focus();
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    if (accountButton) accountButton.focus();
  }

  async function handleLogin(event) {
    event.preventDefault();
    if (!session && typeof Blackjack !== 'undefined' && Blackjack.running) return setStatus('Finish your guest Blackjack hand before signing in.', 'error');
    const username = $('grand-login-username').value.trim();
    const password = $('grand-login-password').value;
    const button = loginForm.querySelector('button[type="submit"]');
    button.disabled = true;
    setStatus('Signing in…', 'info');
    try {
      const result = await api('/api/collections/' + COLLECTION + '/auth-with-password', {
        method: 'POST',
        body: { identity: username, password, identityField: 'username' }
      });
      saveSession(result);
      loginForm.reset();
      renderSignedInPanel();
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  }

  async function handleRegister(event) {
    event.preventDefault();
    const username = $('grand-register-username').value.trim();
    const password = $('grand-register-password').value;
    const confirm = $('grand-register-confirm').value;
    const button = registerForm.querySelector('button[type="submit"]');

    if (!/^[A-Za-z0-9_.-]{3,20}$/.test(username)) {
      setStatus('Use 3–20 characters: letters, numbers, periods, underscores, or hyphens.', 'error');
      return;
    }
    if (password.length < 8) {
      setStatus('Use a password with at least 8 characters.', 'error');
      return;
    }
    if (password !== confirm) {
      setStatus('The passwords do not match.', 'error');
      return;
    }

    button.disabled = true;
    setStatus('Creating your account…', 'info');
    try {
      if (!window.TF2GRAND_TRANSFER) throw new Error('Guest transfer script is missing. Refresh the site.');
      window.TF2GRAND_TRANSFER.preview();
      // Do not send an email field. This matches the username-only Create rule.
      await api('/api/collections/' + COLLECTION + '/records', {
        method: 'POST',
        body: {
          username,
          password,
          passwordConfirm: confirm,
          coinBalance: 0,
          banned: false,
          banReason: '',
          role: 'player'
        }
      });

      const result = await api('/api/collections/' + COLLECTION + '/auth-with-password', {
        method: 'POST',
        body: { identity: username, password, identityField: 'username' }
      });
      saveSession(result);
      registerForm.reset();
      renderSignedInPanel();
      setStatus("Account created. Transferring guest progress…", "info");
      await window.TF2GRAND_TRANSFER.run();
    } catch (error) {
      setStatus(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  }

  async function restoreSession() {
    if (!session || !session.token) {
      renderAccountButton();
      return;
    }
    try {
      const result = await api('/api/collections/' + COLLECTION + '/auth-refresh', {
        method: 'POST',
        token: session.token
      });
      saveSession(result);
      renderSignedInPanel();
    } catch (error) {
      // Keep the cached token if PocketBase is temporarily offline. Clear only
      // when the server explicitly rejects the token or the account is banned.
      if (error.status === 401 || error.status === 403) clearSession();
      else if (statusNode) setStatus(error.message, 'error');
    }
  }

  function buildUI() {
    const header = document.querySelector('.header-inner');
    const wallet = document.querySelector('.header-wallet');
    if (!header || !wallet) return false;

    accountButton = document.createElement('button');
    accountButton.type = 'button';
    accountButton.id = 'grand-account-open';
    accountButton.className = 'grand-account-open';
    accountButton.textContent = 'SIGN IN';
    accountButton.addEventListener('click', openModal);

    // Keep the wallet and account control together as the right-hand header group.
    // The account button is deliberately the final control, at the far right.
    const accountTools = document.createElement('div');
    accountTools.className = 'header-account-tools';
    accountTools.setAttribute('aria-label', 'Wallet and player account');
    const nav = header.querySelector('.nav-links');
    if (nav && nav.parentNode === header) {
      nav.insertAdjacentElement('afterend', accountTools);
    } else {
      header.append(accountTools);
    }
    accountTools.append(wallet, accountButton);

    modal = document.createElement('div');
    modal.className = 'grand-auth-backdrop';
    modal.id = 'grand-auth-backdrop';
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
      <section class="grand-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="grand-auth-title">
        <button class="grand-auth-close" id="grand-auth-close" type="button" aria-label="Close account window">×</button>
        <div class="grand-auth-eyebrow">TF2GRAND / PLAYER ACCOUNT</div>
        <h2 id="grand-auth-title">PLAYER ACCESS</h2>
        <p class="grand-auth-intro">Use a username and password.</p>
        <div class="grand-auth-warning" role="note">
          Sign in to use your account wallet, backpack, games, vault and profile across devices. Guest saves remain separate. All currency and rewards are virtual; no cash-out.
        </div>
        <div class="grand-auth-tabs" id="grand-auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" data-account-tab="login" role="tab" aria-selected="true">SIGN IN</button>
          <button type="button" data-account-tab="register" role="tab" aria-selected="false">CREATE ACCOUNT</button>
        </div>
        <form id="grand-login-form" class="grand-auth-form" autocomplete="on">
          <label>USERNAME<input class="site-input" id="grand-login-username" name="username" type="text" minlength="3" maxlength="20" autocomplete="username" required></label>
          <label>PASSWORD<input class="site-input" id="grand-login-password" name="password" type="password" autocomplete="current-password" required></label>
          <button class="cta-btn" type="submit">SIGN IN</button>
        </form>
        <form id="grand-register-form" class="grand-auth-form" autocomplete="on" hidden>
          <label>USERNAME<input class="site-input" id="grand-register-username" name="username" type="text" minlength="3" maxlength="20" pattern="[A-Za-z0-9_.-]{3,20}" autocomplete="username" required></label>
          <label>PASSWORD<input class="site-input" id="grand-register-password" name="new-password" type="password" minlength="8" autocomplete="new-password" required></label>
          <label>CONFIRM PASSWORD<input class="site-input" id="grand-register-confirm" name="confirm-password" type="password" minlength="8" autocomplete="new-password" required></label>
          <button class="cta-btn" type="submit">CREATE ACCOUNT</button>
        </form>
        <div id="grand-account-session" class="grand-account-session" hidden>
          <div class="grand-account-avatar">✦</div>
          <div class="grand-account-session-copy"><span>SIGNED IN AS</span><strong id="grand-account-username"></strong><small>ROLE: <b id="grand-account-role">player</b></small></div>
          <button class="theme-btn danger" id="grand-account-logout" type="button">LOG OUT</button>
        </div>
        <p class="grand-auth-status" id="grand-auth-status" role="status" aria-live="polite">Connect to the TF2GRAND account server to continue.</p>
      </section>`;
    document.body.append(modal);

    statusNode = $('grand-auth-status');
    loginForm = $('grand-login-form');
    registerForm = $('grand-register-form');
    sessionPanel = $('grand-account-session');
    tabs = $('grand-auth-tabs');

    $('grand-auth-close').addEventListener('click', closeModal);
    modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && modal && !modal.hidden) closeModal();
    });
    tabs.querySelectorAll('[data-account-tab]').forEach((button) => {
      button.addEventListener('click', () => showTab(button.dataset.accountTab));
    });
    loginForm.addEventListener('submit', handleLogin);
    registerForm.addEventListener('submit', handleRegister);
    $('grand-account-logout').addEventListener('click', () => {
      clearSession();
      sessionPanel.hidden = true;
      tabs.hidden = false;
      showTab('login');
      setStatus('You have been logged out.', 'info');
    });

    renderAccountButton();
    return true;
  }

  if (!buildUI()) {
    console.error('TF2GRAND account UI could not initialize: .header-inner or .header-wallet is missing.');
    return;
  }

  // Expose only the authenticated request helper and minimal session access
  // needed by the one-time legacy-save import module.
  window.TF2GRAND_ACCOUNT = {
    getSession: function () {
      if (!session) return null;
      return { token: session.token, record: Object.assign({}, session.record) };
    },
    api: api,
    updateRecord: updateSessionRecord
  };

  restoreSession();
})();
