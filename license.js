'use strict';

(() => {
  const endpoint = 'https://skyeye-license.xieboss1942.workers.dev';
  const savedKey = 'skyeye.p8.preview.license';
  const serialPattern = /^(?:[A-HJ-NP-Z2-9]{12}|SEH-(?:[A-F0-9]{8}-){3}[A-F0-9]{8})$/;
  const byId = id => document.getElementById(id);
  const gate = byId('homeLicense');
  const app = byId('licensedApp');
  const input = byId('homeLicenseCode');
  const submit = byId('homeLicenseSubmit');
  const message = byId('homeLicenseMessage');
  const errors = {
    INVALID_CODE: '序號無效，請確認輸入內容。',
    NOT_ACTIVATED: '此序號尚未開通。請輸入序號並按「開通此網路」。',
    ACTIVATION_REQUIRED: '目前公開 IP 尚未綁定。請輸入序號，手動開通第二個 IP。',
    IP_LIMIT: '此序號已達公開 IP 綁定上限。請回到已綁定的網路，或聯絡管理員重置。',
    IP_UNAVAILABLE: '無法確認目前的公開 IP，請重新連線。',
    REVOKED: '此序號已停權，請聯絡管理員。',
    EXPIRED: '此序號已到期，請續期或輸入新的序號。',
    NETWORK: '目前無法連線驗證授權，請確認網路連線。',
    SERVICE_ERROR: '授權服務暫時無法驗證，請稍後再試。'
  };
  let code = '';
  try { code = String(localStorage.getItem(savedKey) || '').trim().toUpperCase(); } catch {}
  if (!serialPattern.test(code)) code = '';

  let expires = 0;
  let pending;
  let startApp;
  window.skyeyeLicenseReady = new Promise(resolve => { startApp = resolve; });

  function lock(text) {
    for(const id of ['roadImportDialog','settingsSnapshotDialog']){
      if(byId(id)?.open)byId(id).close();
    }
    app.hidden = app.inert = true;
    gate.hidden = false;
    message.textContent = text;
  }

  async function validate(path, serial, blocking) {
    if (pending || !serialPattern.test(serial)) return;
    if (blocking) lock('正在驗證序號與目前網路…');
    const controller = new AbortController();
    pending = controller;
    submit.disabled = true;
    const started = Date.now();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(endpoint + path, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({code: serial}),
        cache: 'no-store',
        credentials: 'omit',
        signal: controller.signal
      });
      const result = await response.json().catch(() => null);
      if (pending !== controller) return;
      if (!response.ok || result?.ok !== true) {
        expires = 0;
        lock(errors[result?.error] || errors.SERVICE_ERROR);
        return;
      }
      if (!Number.isSafeInteger(result.expiresAt) ||
          !Number.isSafeInteger(result.serverTime) ||
          ![2, 3].includes(result.ipLimit) || !Number.isInteger(result.ipUsed) || result.ipUsed < 1 || result.ipUsed > result.ipLimit) {
        expires = 0;
        lock(errors.SERVICE_ERROR);
        return;
      }
      expires = started + (result.expiresAt - result.serverTime) * 1000;
      if (expires <= Date.now()) {
        expires = 0;
        lock(errors.EXPIRED);
        return;
      }
      code = serial;
      if (path === '/activate') {
        try { localStorage.setItem(savedKey, code); } catch {}
      }
      input.value = '';
      gate.hidden = true;
      app.hidden = app.inert = false;
      startApp();
    } catch {
      if (pending === controller) {
        expires = 0;
        lock(errors.NETWORK);
      }
    } finally {
      clearTimeout(timeout);
      if (pending === controller) {
        pending = undefined;
        submit.disabled = false;
      }
    }
  }

  byId('homeLicenseForm').addEventListener('submit', event => {
    event.preventDefault();
    const serial = input.value.trim().toUpperCase();
    if (!serialPattern.test(serial)) {
      message.textContent = errors.INVALID_CODE;
      return;
    }
    void validate('/activate', serial, true);
  });

  const verify = blocking => {
    if (code) void validate('/verify', code, blocking);
  };
  const resume = () => {
    if (!document.hidden) verify(true);
  };
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', event => { if (event.persisted) resume(); });
  window.addEventListener('online', () => verify(true));
  navigator.connection?.addEventListener('change', resume);
  window.addEventListener('offline', () => {
    pending?.abort();
    pending = undefined;
    submit.disabled = false;
    expires = 0;
    lock(errors.NETWORK);
  });
  setInterval(() => {
    if (expires && expires <= Date.now()) {
      expires = 0;
      pending?.abort();
      pending = undefined;
      submit.disabled = false;
      lock(errors.EXPIRED);
    }
  }, 1000);
  setInterval(() => {
    if (expires && !document.hidden) verify(false);
  }, 30000);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(error => console.error('頁面快取未啟用', error));
  }
  verify(true);
})();
