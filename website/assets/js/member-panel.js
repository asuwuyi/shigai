(() => {
  'use strict';
  const M = window.ShiGaiMembers;
  if (!M) return; // A missing optional member script must not stop the game.
  // Frozen members: no login/leaderboard controls and no service checks in games.
  if (!M.configured()) {
    const target = document.querySelector('[data-members]');
    if (target) {
      const notice = document.createElement('p'); notice.className = 'member-status'; notice.setAttribute('role', 'status');
      notice.textContent = '會員與排行榜暫停開放；訪客仍可直接遊玩。'; target.append(notice);
    }
    return;
  }
  const host = document.createElement('section'); host.className = 'member-panel';
  host.innerHTML = `<details><summary>會員與排行榜</summary>
<p>訪客可直接遊玩。練習紀錄不列入正式排行。登入與尚未保存的結果只保留於本頁；離開或重新整理不會保留。</p>
<div class="member-connection" data-connection hidden><p data-connection-text role="status" aria-live="polite"></p><button type="button" data-retry>重新連線</button><button type="button" data-continue>繼續遊玩</button></div>
<p class="member-status" role="status" aria-live="polite"></p><p data-pending-status hidden></p>
<div data-guest><button type="button" data-google>Google 登入</button><form data-email><label>Email <input name="email" type="email" required autocomplete="email"></label><button>寄送驗證碼</button></form><form data-otp hidden><label>驗證碼 <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" required></label><button>登入</button></form></div>
<div data-account hidden><form data-profile><label>公開暱稱 <input name="nickname" minlength="2" maxlength="24" required></label><label><input type="checkbox" name="visible"> 願意在正式排行榜公開暱稱</label><button>儲存暱稱</button></form><button type="button" data-save>保存本次練習紀錄</button><button type="button" data-history>查看我的練習紀錄</button><button type="button" data-logout>登出</button><ul data-history-list></ul></div>
<form data-board><label>遊戲 <select name="game"></select></label><label>關卡編號 <input name="level" value="1" required maxlength="80"></label><button>查看正式排行榜</button></form><ol data-board-list></ol></details>`;
  (document.querySelector('[data-members]') || document.querySelector('main') || document.body).append(host);
  const $ = selector => host.querySelector(selector), status = message => $('.member-status').textContent = message;
  let email = '', busy = false, gamesRequest = null;
  function placeInGameOptions() {
    const content = document.querySelector('#gameOptions .game-info-content');
    if (!document.body.hasAttribute('data-standalone-game') || !content) return;
    content.append(host);
    const button = document.getElementById('gameOptionsButton'); if (button) button.hidden = false;
  }
  placeInGameOptions(); window.addEventListener('shigai:game-options-ready', placeInGameOptions, { once: true });
  function pendingStatus() {
    const result = M.pending(), node = $('[data-pending-status]'); node.hidden = !result;
    if (result) node.textContent = '本次挑戰結果尚未確認保存，已保留於本頁；連線恢復並登入後可再按保存。請先不要重新整理。';
    $('[data-save]').disabled = busy || !M.configured() || !result;
  }
  function controls() {
    host.querySelectorAll('button').forEach(button => {
      button.disabled = button.matches('[data-continue]') ? false : busy || !M.configured();
    });
    host.setAttribute('aria-busy', String(busy)); pendingStatus();
  }
  function connection() {
    const state = M.service().state, unavailable = state === 'unavailable' || state === 'limited';
    $('[data-connection]').hidden = !unavailable;
    $('[data-connection-text]').textContent = state === 'limited'
      ? '會員操作暫時達到頻率限制；遊戲仍可繼續，不會自動重寄驗證碼。'
      : '會員服務暫時無法連線。登入、雲端紀錄與排行榜暫時不可用，遊戲仍可繼續。';
  }
  async function action(fn) {
    if (busy) return; busy = true; controls();
    try { await fn(); } catch (error) { status(error.message); }
    finally { busy = false; controls(); connection(); }
  }
  async function account() {
    const signed = M.isSignedIn(); $('[data-guest]').hidden = signed; $('[data-account]').hidden = !signed;
    if (!signed) { $('[data-history-list]').replaceChildren(); return; }
    const [profile] = await M.profile();
    if (M.isSignedIn() && profile) { $('[name=nickname]').value = profile.nickname; $('[name=visible]').checked = profile.leaderboard_visible; }
  }
  const script = document.querySelector('script[src*="member-panel.js"]'), root = new URL('../../', script.src);
  function loadGames() {
    if (!M.configured()) return Promise.resolve();
    if (gamesRequest) return gamesRequest;
    gamesRequest = fetch(new URL('../database/website/games.json', root), { signal: AbortSignal.timeout(6000) })
      .then(response => { if (!response.ok) throw Error(); return response.json(); })
      .then(games => {
        $('[name=game]').replaceChildren();
        for (const game of games.filter(g => g.status === 'published' && (g.kind || 'game') === 'game' && g.id !== 'goddess')) {
          const option = document.createElement('option'); option.value = game.id; option.textContent = game.name; $('[name=game]').append(option);
        }
      }).catch(() => { gamesRequest = null; status('排行榜遊戲清單無法載入；仍可遊玩，可按重新連線再試。'); });
    return gamesRequest;
  }
  M.onChange(() => { account().catch(error => status(error.message)); controls(); });
  M.onServiceChange(connection);
  $('details').addEventListener('toggle', () => {
    if (!$('details').open) return;
    window.dispatchEvent(new Event('shigai:navigation-open'));
    if (!M.configured()) return;
    loadGames();
    if (M.service().state === 'unknown') action(async () => { await M.checkService(); status('會員服務已連線，可選擇登入或查看排行榜。'); });
  });
  $('[data-google]').onclick = () => action(() => M.google());
  $('[data-email]').onsubmit = event => {
    event.preventDefault(); action(async () => {
      email = new FormData(event.target).get('email').trim();
      await M.sendOtp(email); $('[data-otp]').hidden = false; status('若信箱可接收登入信，驗證碼將寄出；請稍候。');
    });
  };
  $('[data-otp]').onsubmit = event => {
    event.preventDefault(); action(async () => { await M.verifyOtp(email, new FormData(event.target).get('code').trim()); event.target.reset(); status('已登入。'); });
  };
  $('[data-profile]').onsubmit = event => {
    event.preventDefault(); action(async () => { await M.updateProfile($('[name=nickname]').value.trim(), $('[name=visible]').checked); status('暱稱已儲存。請勿使用真名或聯絡資訊。'); });
  };
  $('[data-save]').onclick = () => action(async () => { await M.savePractice(); status('練習紀錄已保存，不列入正式排行榜。'); });
  $('[data-history]').onclick = () => action(async () => {
    const rows = await M.history();
    $('[data-history-list]').replaceChildren(...rows.map(row => {
      const li = document.createElement('li'); li.textContent = `${row.game_id} / ${row.level_id}：${row.value}（未驗證）`; return li;
    })); status(rows.length ? '已讀取個人練習紀錄。' : '尚無練習紀錄。');
  });
  $('[data-logout]').onclick = () => action(async () => {
    try { await M.logout(); status('已登出。'); }
    catch { status('已清除本頁登入狀態；伺服器登出未確認。本次未保存結果仍留於本頁。'); }
  });
  $('[data-board]').onsubmit = event => {
    event.preventDefault(); action(async () => {
      $('[data-board-list]').replaceChildren();
      const rows = await M.leaderboard($('[name=game]').value, 'practice-v1', $('[name=level]').value);
      $('[data-board-list]').replaceChildren(...rows.map(row => { const li = document.createElement('li'); li.textContent = `${row.nickname}：${row.value}`; return li; }));
      status(rows.length ? '僅顯示伺服器驗證的成績。' : '目前尚無正式驗證成績，練習紀錄不會列入。');
    });
  };
  $('[data-retry]').onclick = () => action(async () => {
    await M.checkService({ force: true }); await loadGames(); await account();
    status('會員服務已恢復連線；可重新操作。驗證碼與成績不會自動重送。');
  });
  $('[data-continue]').onclick = () => { $('details').open = false; document.getElementById('gameOptions')?.close(); document.getElementById('gameOptionsButton')?.focus(); };
  window.addEventListener('shigai:practice-ready', () => { pendingStatus(); status(M.configured() ? '挑戰完成，可自行選擇登入保存本次結果。' : '挑戰完成；會員尚未開放，仍可繼續遊玩。'); });
  controls(); connection();
  if (!M.configured()) status('會員功能尚未開放；仍可直接遊玩。');
  else action(async () => { await M.callback(); await account(); status(M.isSignedIn() ? '已登入。' : '可使用 Google 或 Email 驗證碼登入，或直接遊玩。'); });
})();
