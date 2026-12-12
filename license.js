'use strict';

(() => {
  const endpoint = 'https://skyeye-license.xieboss1942.workers.dev';
  const retryDelay = 30000;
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
    ACTIVATION_REQUIRED: '目前公開 IP 尚未綁定。請輸入序號，開通此網路。',
    IP_LIMIT: '此序號已達公開 IP 綁定上限。請回到已綁定的網路，或聯絡管理員重置。',
    IP_UNAVAILABLE: '無法確認目前的公開 IP，請重新連線。',
    REVOKED: '此序號已停權，請聯絡管理員。',
    EXPIRED: '此序號已到期，請續期或輸入新的序號。',
    NETWORK: '目前無法連線驗證授權。網路恢復後會自動重試。',
    SERVICE_ERROR: '授權服務暫時無法驗證，請稍後再試。'
  };
  let code = '';
  try { code = String(localStorage.getItem(savedKey) || '').trim().toUpperCase(); } catch {}
  if (!serialPattern.test(code)) code = '';

  let expires = 0;
  let monotonicExpiry = 0;
  let nextVerify = 0;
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

  const isCurrent = () => expires > Date.now() && monotonicExpiry > performance.now();

  async function validate(path, serial) {
    if (pending || !serialPattern.test(serial)) return;
    if (path === '/activate') lock('正在驗證序號與目前網路…');
    const controller = new AbortController();
    pending = controller;
    submit.disabled = true;
    const started = Date.now();
    const monotonicStart = performance.now();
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
      const validFor = (result.expiresAt - result.serverTime) * 1000;
      expires = started + validFor;
      monotonicExpiry = monotonicStart + validFor;
      if (!isCurrent()) {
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
        nextVerify = performance.now() + retryDelay;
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
    void validate('/activate', serial);
  });

  function checkLicense() {
    if (isCurrent()) return;
    if (expires) {
      expires = 0;
      nextVerify = 0;
      lock(errors.EXPIRED);
    }
    if (!code || pending || document.hidden || navigator.onLine === false ||
        performance.now() < nextVerify) return;
    void validate('/verify', code);
  }

  function resume() {
    if (document.hidden) return;
    checkLicense();
  }
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  window.addEventListener('online', () => {
    if (!isCurrent()) nextVerify = 0;
    checkLicense();
  });
  navigator.connection?.addEventListener('change', resume);
  window.addEventListener('offline', () => {
    if (!expires && code) lock(errors.NETWORK);
    checkLicense();
  });
  setInterval(checkLicense, 1000);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(error => console.error('頁面快取未啟用', error));
  }
  if (code && navigator.onLine === false) lock(errors.NETWORK);
  checkLicense();
})();
