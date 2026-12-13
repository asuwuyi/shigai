/* Optional Supabase adapter. Sessions and unsaved practice results stay in this page only. */
(() => {
  'use strict';
  const config = window.ShiGaiMemberConfig || {};
  const listeners = new Set(), serviceListeners = new Set();
  const REQUEST_TIMEOUT_MS = 6000, RETRY_DELAY_MS = 30000;
  let session = null, timer = null, pending = null, epoch = 0, healthRequest = null;
  let service = { state: 'unknown', retryAt: 0 };
  const scriptUrl = document.currentScript.src;
  const changed = () => listeners.forEach(fn => fn(Boolean(session)));
  function validKey(key) {
    if (typeof key !== 'string') return false;
    if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
    try { return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon'; } catch { return false; }
  }
  function configured() {
    try {
      const url = new URL(config.projectUrl);
      return config.enabled === true && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url.origin) && url.href === url.origin + '/' && validKey(config.publicKey);
    } catch { return false; }
  }
  function setService(state, retryAt = 0) {
    service = { state, retryAt };
    serviceListeners.forEach(fn => fn({ ...service }));
  }
  function failure(code, message) { const error = new Error(message); error.code = code; return error; }
  function unavailable() { return failure('unavailable', '會員服務暫時無法連線，仍可直接遊玩；本次未保存的結果保留於本頁，請稍後按「重新連線」。'); }
  async function request(path, body, method = 'POST', auth = false, force = false) {
    if (!configured()) throw failure('disabled', '會員功能尚未開放；仍可直接遊玩。');
    if (auth && !session) throw failure('signin', '請先登入；本次結果仍保留於本頁。');
    if (!force && service.retryAt > Date.now()) {
      if (service.state === 'limited') throw failure('limited', '操作太頻繁，請稍後重試；本次結果仍保留於本頁。');
      throw unavailable();
    }
    const headers = { apikey: config.publicKey, 'Content-Type': 'application/json' };
    if (session) headers.Authorization = 'Bearer ' + session.access_token;
    const controller = new AbortController();
    let deadline, finished = false;
    const work = (async () => {
      const response = await fetch(config.projectUrl.replace(/\/$/, '') + path, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal, cache: 'no-store', credentials: 'omit'
      });
      if (finished || controller.signal.aborted) throw unavailable();
      if (!response.ok) {
        if (response.status === 429) {
          setService('limited', Date.now() + RETRY_DELAY_MS);
          throw failure('limited', '操作太頻繁，請稍後再試；不會自動重寄驗證碼。');
        }
        if (response.status >= 500 || response.status === 0 || response.status === 408) throw unavailable();
        // A rejected credential is different from a paused/offline service.
        setService('online');
        if (response.status === 401 && auth) { session = null; clearTimeout(timer); changed(); }
        throw failure('rejected', response.status === 401 && auth ? '登入已過期，請重新登入；本次結果仍保留於本頁。' : '操作未完成，請檢查輸入或登入設定後重試。');
      }
      const result = response.status === 204 ? null : await response.json();
      if (finished || controller.signal.aborted) throw unavailable();
      setService('online');
      return result;
    })();
    try {
      return await Promise.race([work, new Promise((_, reject) => {
        deadline = setTimeout(() => { controller.abort(); reject(unavailable()); }, REQUEST_TIMEOUT_MS);
      })]);
    } catch (error) {
      if (['limited', 'rejected'].includes(error?.code)) throw error;
      setService('unavailable', Date.now() + RETRY_DELAY_MS);
      throw unavailable();
    } finally { finished = true; clearTimeout(deadline); }
  }
  function checkService({ force = false } = {}) {
    if (healthRequest) return healthRequest;
    // Explicit user action only: no heartbeat, polling, or unsolicited OTP.
    healthRequest = request('/auth/v1/settings', undefined, 'GET', false, force).then(() => true).finally(() => { healthRequest = null; });
    return healthRequest;
  }
  function setSession(data) {
    if (!data?.access_token || !data?.refresh_token) throw Error('登入回應不完整。');
    session = data; clearTimeout(timer);
    const currentEpoch = epoch;
    timer = setTimeout(async () => {
      if (!session || currentEpoch !== epoch) return;
      try {
        const data = await request('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token });
        if (currentEpoch === epoch && session) setSession(data);
      } catch { if (currentEpoch === epoch) { session = null; changed(); } }
    }, Math.max(1000, (Number(data.expires_in) || 3600) * 1000 - 60000));
    changed();
  }
  const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function google() {
    await checkService();
    const verifier = b64(crypto.getRandomValues(new Uint8Array(32))), nonce = crypto.randomUUID();
    const challenge = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    const callback = new URL('member.html', new URL('../../', scriptUrl));
    callback.searchParams.set('login_nonce', nonce);
    sessionStorage.setItem('shigai:pkce', JSON.stringify({ verifier, nonce, expires: Date.now() + 600000 }));
    const target = new URL(config.projectUrl.replace(/\/$/, '') + '/auth/v1/authorize');
    target.search = new URLSearchParams({ provider: 'google', redirect_to: callback.href, code_challenge: challenge, code_challenge_method: 's256' });
    location.assign(target.href);
  }
  async function callback() {
    const url = new URL(location.href);
    if (!url.searchParams.has('code') && !url.searchParams.has('error')) return false;
    let stored;
    try { stored = JSON.parse(sessionStorage.getItem('shigai:pkce') || 'null'); } catch {}
    sessionStorage.removeItem('shigai:pkce');
    const code = url.searchParams.get('code'), nonce = url.searchParams.get('login_nonce');
    history.replaceState(null, '', url.pathname);
    if (!stored || stored.expires < Date.now() || nonce !== stored.nonce || !code) throw Error('登入已取消或逾時，請重新登入。');
    const currentEpoch = epoch;
    const result = await request('/auth/v1/token?grant_type=pkce', { auth_code: code, code_verifier: stored.verifier });
    if (currentEpoch !== epoch) throw Error('登入操作已取消。');
    setSession(result); return true;
  }
  window.ShiGaiMembers = Object.freeze({
    configured, isSignedIn: () => Boolean(session),
    onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    service: () => configured() ? { ...service } : { state: 'disabled', retryAt: 0 },
    onServiceChange: fn => { serviceListeners.add(fn); return () => serviceListeners.delete(fn); },
    checkService, google, callback,
    sendOtp: email => request('/auth/v1/otp', { email, create_user: true }),
    verifyOtp: async (email, token) => {
      const currentEpoch = epoch, result = await request('/auth/v1/verify', { email, token, type: 'email' });
      if (currentEpoch !== epoch) throw Error('登入操作已取消。');
      setSession(result);
    },
    logout: async () => {
      epoch++;
      try { if (session) await request('/auth/v1/logout', {}, 'POST', true); }
      finally { session = null; clearTimeout(timer); changed(); }
    },
    profile: () => request('/rest/v1/player_profiles?select=nickname,public_id,leaderboard_visible', undefined, 'GET', true),
    updateProfile: (nickname, leaderboard_visible) => request('/rest/v1/player_profiles', { nickname, leaderboard_visible }, 'PATCH', true),
    history: () => request('/rest/v1/practice_scores?select=game_id,rules_version,level_id,value,submitted_at&order=submitted_at.desc&limit=30', undefined, 'GET', true),
    leaderboard: (game, version, level) => request('/rest/v1/rpc/game_leaderboard', { p_game_id: game, p_rules_version: version, p_level_id: level }),
    capture: record => { pending = { ...record, requestId: crypto.randomUUID() }; window.dispatchEvent(new Event('shigai:practice-ready')); },
    pending: () => pending ? { ...pending } : null,
    savePractice: async () => {
      if (!pending) throw Error('本頁尚無已完成的挑戰。');
      const result = pending;
      await request('/rest/v1/rpc/submit_practice', { p_request_id: result.requestId, p_game_id: result.gameId, p_rules_version: 'practice-v1', p_level_id: String(result.levelId), p_value: result.value }, 'POST', true);
      if (pending === result) pending = null;
    }
  });
})();
