/* Exclusão de conta (Apple 5.1.1(v)). Reusa o modal, os botões e as caixas de Ajustes.
   A frase de confirmação é a mesma de supabase/functions/compasso-cloud/account-delete.mjs. */
(function () {
  'use strict';

  const CONFIRM_WORD = 'EXCLUIR';

  function confirmationAccepted(typed, email) {
    const value = String(typed ?? '').trim();
    if (value === CONFIRM_WORD) return true;
    const mail = String(email ?? '').trim().toLowerCase();
    return mail.length > 3 && mail.includes('@') && value.toLowerCase() === mail;
  }

  function he(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch];
    });
  }

  function tokenOk(value) {
    return typeof value === 'string' && value.length >= 8 && value.length <= 4096 && !/[\s\u0000-\u001f]/.test(value);
  }

  function model() {
    const local = typeof window !== 'undefined' ? window.CompassoLocal : null;
    const mode = local && local.backend ? local.backend : 'local';
    const email = local && local.account && local.account.email ? local.account.email() : '';
    return {mode: mode, email: email || ''};
  }

  function warning(current) {
    if (current.mode === 'server') return 'Esta ação é irreversível. Apaga o banco e os backups deste computador, e também os dados deste navegador.';
    if (current.mode === 'local') return 'Esta ação é irreversível. Apaga os hábitos, as tarefas, as metas, os treinos e a agenda salvos neste navegador.';
    return 'Esta ação é irreversível. Apaga os hábitos, as tarefas, as metas, os treinos, a agenda e a sessão desta conta, na nuvem e neste aparelho.';
  }

  function settingsMarkup(current) {
    current = current || {mode: 'supabase', email: ''};
    return '<div class="lbl">Conta</div>'
      + '<div class="recbox" data-account-delete>'
      + '<p style="font-size:14px;font-weight:600;color:var(--ink);margin:0">Excluir conta</p>'
      + '<p class="muted small" style="margin:0">' + he(warning(current)) + '</p>'
      + '<div class="actions"><button type="button" class="btn small danger" data-act="account-delete-open" style="min-height:44px;min-width:44px">Excluir conta</button></div>'
      + '</div>';
  }

  function confirmMarkup(current) {
    current = current || {mode: 'supabase', email: ''};
    const asksEmail = current.mode === 'supabase';
    const label = asksEmail
      ? 'Digite EXCLUIR ou o e-mail da conta para confirmar'
      : 'Digite EXCLUIR para confirmar';
    const shown = asksEmail && current.email ? '<p class="muted small" style="margin:0">Conta: <b>' + he(current.email) + '</b></p>' : '';
    const wide = 'width:100%;min-height:52px;justify-content:center';
    return '<h2>Excluir conta?</h2>'
      + '<p id="account-delete-warn" style="margin:0;font-size:15px;line-height:1.4;color:var(--ink)">' + he(warning(current)) + '</p>'
      + shown
      + '<div class="field"><label for="f-account-delete">' + label + '</label>'
      + '<input id="f-account-delete" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="EXCLUIR" aria-describedby="account-delete-warn" style="font-size:17px"></div>'
      + '<div class="sheet-foot stack" style="flex-direction:column;align-items:stretch;gap:8px">'
      + '<button type="button" class="btn danger" data-act="account-delete-confirm" id="account-delete-go" style="' + wide + ';border-radius:26px">Excluir conta permanentemente</button>'
      + '<button type="button" class="btn ghost" data-act="settings" style="' + wide + ';font-weight:700">Cancelar</button>'
      + '</div>';
  }

  function doneMarkup(current) {
    current = current || {mode: 'local', email: ''};
    const text = current.mode === 'supabase'
      ? 'Sua conta e os dados deste aparelho foram apagados.'
      : 'Os dados deste aparelho foram apagados.';
    return '<section class="card stack" style="width:min(420px,100%);background:var(--bg);color:var(--ink);padding:24px"><h2>Conta excluída</h2>'
      + '<p style="margin:0;color:var(--ink-3)">' + text + '</p>'
      + '<button type="button" class="btn primary" id="account-deleted-close" style="width:100%;min-height:52px;border-radius:26px;justify-content:center">Fechar</button></section>';
  }

  async function revokeGoogleToken(token, fetchImpl, log) {
    const report = typeof log === 'function' ? log : function () {};
    if (!token) return null;
    if (!tokenOk(token)) { report('google_revoke_failed'); return 'google_revoke_failed'; }
    try {
      const response = await fetchImpl('https://oauth2.googleapis.com/revoke', {
        method: 'POST',
        headers: {'Content-Type': 'application/x-www-form-urlencoded'},
        body: new URLSearchParams({token: token}).toString(),
      });
      if (!response || !response.ok) { report('google_revoke_failed'); return 'google_revoke_failed'; }
    } catch (e) {
      report('google_revoke_failed');
      return 'google_revoke_failed';
    }
    return null;
  }

  async function clearDevice(env) {
    const errors = [];
    const log = env.log || function () {};
    async function step(name, fn) {
      try { await fn(); }
      catch (e) { errors.push(name); log(name); }
    }
    if (env.cancelPush) await step('push_unsubscribe_failed', env.cancelPush);
    if (env.releaseSession) await step('signout_failed', env.releaseSession);
    await step('localstorage_failed', function () { env.localStorage.clear(); });
    if (env.indexedDB) await step('indexeddb_failed', async function () {
      const listed = env.indexedDB.databases ? await env.indexedDB.databases() : [];
      const names = (listed || []).map(function (db) { return db && db.name; }).filter(Boolean);
      for (const name of names) {
        await new Promise(function (resolve) {
          let request;
          try { request = env.indexedDB.deleteDatabase(name); }
          catch (e) { resolve(); return; }
          if (!request) { resolve(); return; }
          request.onsuccess = request.onerror = request.onblocked = function () { resolve(); };
        });
      }
    });
    if (env.caches) await step('caches_failed', async function () {
      const keys = await env.caches.keys();
      for (const key of keys) await env.caches.delete(key);
    });
    if (env.clearCookie) await step('cookie_failed', env.clearCookie);
    return errors;
  }

  function inject() {
    const form = document.querySelector('#sheet form[data-form="settings"]');
    if (!form || form.querySelector('[data-account-delete]')) return;
    const foot = form.querySelector('.sheet-foot');
    const holder = document.createElement('div');
    holder.innerHTML = settingsMarkup(model());
    while (holder.firstChild) {
      if (foot) form.insertBefore(holder.firstChild, foot);
      else form.appendChild(holder.firstChild);
    }
  }

  function openConfirm() {
    if (typeof openModal !== 'function') return;
    openModal(confirmMarkup(model()));
  }

  let busy = false;
  async function runDelete() {
    if (busy) return;
    const current = model();
    const field = document.getElementById('f-account-delete');
    const typed = field ? field.value : '';
    if (!confirmationAccepted(typed, current.mode === 'supabase' ? current.email : '')) {
      if (typeof toast === 'function') toast(current.mode === 'supabase' ? 'Digite EXCLUIR ou o e-mail da conta.' : 'Digite EXCLUIR para confirmar.');
      return;
    }
    const local = window.CompassoLocal;
    if (!local || !local.account || !local.account.deleteRemote) {
      if (typeof toast === 'function') toast('Não foi possível excluir a conta.');
      return;
    }
    busy = true;
    const button = document.getElementById('account-delete-go');
    if (button) button.disabled = true;
    const googleAccessToken = local.account.googleAccessToken ? local.account.googleAccessToken() : '';
    try {
      const remote = await local.account.deleteRemote(String(typed).trim(), googleAccessToken);
      if (remote == null) await revokeGoogleToken(googleAccessToken, fetch, function (code) { console.error(JSON.stringify({accountDelete: code})); });
      await wipeThisDevice();
      showDone(current);
    } catch (e) {
      busy = false;
      if (button && button.isConnected) button.disabled = false;
      if (typeof toast === 'function') toast((e && e.message) || 'Não foi possível excluir a conta.');
    }
  }

  async function wipeThisDevice() {
    const local = window.CompassoLocal;
    await clearDevice({
      log: function (code) { console.error(JSON.stringify({accountDelete: code})); },
      cancelPush: cancelPush,
      releaseSession: function () { return local && local.account && local.account.releaseSession && local.account.releaseSession(); },
      localStorage: localStorage,
      indexedDB: typeof indexedDB !== 'undefined' ? indexedDB : null,
      caches: typeof caches !== 'undefined' ? caches : null,
      clearCookie: function () {
        document.cookie = '__Host-orbit-install=; Path=/; Max-Age=0; Secure; SameSite=Strict';
        document.cookie = '__Host-compasso-install=; Path=/; Max-Age=0; Secure; SameSite=Strict';
      },
    });
  }

  async function cancelPush() {
    if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistrations) return;
    const registrations = await navigator.serviceWorker.getRegistrations();
    for (const registration of registrations) {
      const subscription = registration.pushManager && await registration.pushManager.getSubscription();
      if (subscription) await subscription.unsubscribe();
    }
  }

  function showDone(current) {
    if (!document.body) return;
    const kept = Array.from(document.body.querySelectorAll('style, link[rel="stylesheet"]')).map(function (node) { return node.outerHTML; }).join('');
    document.body.innerHTML = kept + '<main style="display:grid;place-items:center;min-height:100vh;padding:24px">' + doneMarkup(current) + '</main>';
    const button = document.getElementById('account-deleted-close');
    if (!button) return;
    button.addEventListener('click', function () { location.reload(); });
    try { button.focus(); } catch (e) {}
  }

  function install() {
    if (typeof renderSettings === 'function' && !renderSettings.accountDelete) {
      const previous = renderSettings;
      const wrapped = function () {
        const result = previous.apply(this, arguments);
        try { inject(); } catch (e) {}
        return result;
      };
      wrapped.accountDelete = true;
      renderSettings = wrapped;
    }
    if (typeof A !== 'undefined') {
      A['account-delete-open'] = openConfirm;
      A['account-delete-confirm'] = function () { runDelete(); };
    }
    document.addEventListener('input', function (event) {
      if (!event.target || event.target.id !== 'f-account-delete') return;
      const button = document.getElementById('account-delete-go');
      if (!button) return;
      const current = model();
      button.classList.toggle('armed', confirmationAccepted(event.target.value, current.mode === 'supabase' ? current.email : ''));
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' || !event.target || event.target.id !== 'f-account-delete') return;
      event.preventDefault();
      const button = document.getElementById('account-delete-go');
      if (button) button.click();
    });
  }

  const api = {
    confirmationAccepted: confirmationAccepted,
    settingsMarkup: settingsMarkup,
    confirmMarkup: confirmMarkup,
    doneMarkup: doneMarkup,
    clearDevice: clearDevice,
    revokeGoogleToken: revokeGoogleToken,
  };
  if (typeof window !== 'undefined') window.COMPASSO_ACCOUNT_DELETE = api;
  if (typeof document !== 'undefined' && document.addEventListener) install();
})();
