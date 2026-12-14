// Local notice translations only. Authored works, Scene dialogue and URLs stay unchanged.
(function noticeLanguage(root) {
  'use strict';
  const notices = [
  [
    "訊號接收完成",
    "載入完成",
    "Ready"
  ],
  [
    "正在連接 Shi-Gai 世界…",
    "載入中…",
    "Loading…"
  ],
  [
    "Shi-Gai 場景載入中",
    "場景載入中",
    "Loading scene"
  ],
  [
    "正在讀取世界設定…",
    "讀取設定…",
    "Loading settings…"
  ],
  [
    "正在建立場景…",
    "建立場景…",
    "Preparing scene…"
  ],
  [
    "正在接收場景素材…",
    "載入素材…",
    "Loading artwork…"
  ],
  [
    "正在接收場景 {completed} / {total}",
    "載入素材 {completed} / {total}",
    "Loading {completed} / {total}"
  ],
  [
    "連線較慢，仍在載入場景…",
    "載入較慢，請稍候。",
    "Still loading. Please wait."
  ],
  [
    "部分場景素材載入失敗，請重試",
    "載入失敗，請重試。",
    "Couldn't load. Try again."
  ],
  [
    "重試載入",
    "重試",
    "Retry"
  ],
  [
    "重新載入",
    "重新載入",
    "Reload"
  ],
  [
    "正在重試場景素材…",
    "重新載入中…",
    "Reloading…"
  ],
  [
    "這個時段，場景正在休息",
    "場景暫未開放",
    "No scene available"
  ],
  [
    "目前沒有符合時段的場景，可以從右上角選單繼續逛逛。",
    "請從右上角選單繼續探索。",
    "Explore from the top-right menu."
  ],
  [
    "本機預覽：請在 Studio 啟用適用目前時段的首頁場景，或設定一個備用場景。",
    "請在 Studio 啟用場景。",
    "Enable a scene in Studio."
  ],
  [
    "看看作品",
    "看看作品",
    "View artwork"
  ],
  [
    "玩個遊戲",
    "玩個遊戲",
    "Play a game"
  ],
  [
    "重新查看",
    "重新查看",
    "Check again"
  ],
  [
    "點居民聊聊，也可以從右上角探索。",
    "點居民聊天，或開啟右上角選單。",
    "Tap a resident or open the top-right menu."
  ],
  [
    "往下探索 ↓",
    "往下探索 ↓",
    "Explore below ↓"
  ],
  [
    "知道了",
    "知道了",
    "Got it"
  ],
  [
    "略過開場",
    "略過開場",
    "Skip intro"
  ],
  [
    "探索 Shi-Gai",
    "探索 Shi-Gai",
    "Explore Shi-Gai"
  ],
  [
    "作品正在創作中。",
    "尚無作品。",
    "No artwork yet."
  ],
  [
    "很快就會有新的故事來這裡報到。",
    "稍後再來看看。",
    "Check back soon."
  ],
  [
    "沒有符合條件的作品。",
    "找不到作品。",
    "No matching artwork."
  ],
  [
    "試試看不同的搜尋或篩選條件。",
    "試試其他關鍵字或篩選。",
    "Try another search or filter."
  ],
  [
    "作品資料暫時無法載入。",
    "作品載入失敗。",
    "Couldn't load artwork."
  ],
  [
    "請確認網站是透過本機或網站伺服器開啟。",
    "請重新整理後再試。",
    "Reload and try again."
  ],
  [
    "日誌正在整理中。",
    "尚無日誌。",
    "No journal entries yet."
  ],
  [
    "下一篇故事很快就會來到這裡。",
    "稍後再來看看。",
    "Check back soon."
  ],
  [
    "暫時無法載入日誌。",
    "日誌載入失敗。",
    "Couldn't load the journal."
  ],
  [
    "請稍後再試一次。",
    "請稍後再試。",
    "Try again later."
  ],
  [
    "角色很快就會來這裡報到。",
    "尚無角色。",
    "No characters yet."
  ],
  [
    "找不到符合的角色。",
    "找不到角色。",
    "No matching characters."
  ],
  [
    "試試看其他角色名稱。",
    "換個名稱試試。",
    "Try another name."
  ],
  [
    "角色資料暫時無法載入。",
    "角色載入失敗。",
    "Couldn't load characters."
  ]
];
  const chinese=Object.freeze(Object.fromEntries(notices.map(([old,zh])=>[old,zh])));
  const english=Object.freeze(Object.fromEntries(notices.map(([,zh,en])=>[zh,en])));
  const shorten=value=>chinese[value]||value;
  function resolve(preference, languages) {
    if (preference === 'en' || preference === 'zh-Hant') return preference;
    return /^zh(?:-|$)/i.test(languages?.[0] || 'zh-Hant') ? 'zh-Hant' : 'en';
  }
  function translate(value, language, values = {}) {
    const brief=shorten(value);
    let text = language === 'en' ? english[brief] || brief : brief;
    return String(text ?? '').replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);
  }
  const core = { english, resolve, translate, shorten };
  if (typeof module === 'object' && module.exports) { module.exports = Object.freeze(core); return; }
  if (!root?.document || root.ShiGaiLanguage) return;
  const script = new URL(document.currentScript.src), website = new URL('../../', script);
  const production = website.href === 'https://shi-gai.com/website/';
  const name = production ? 'shigai_notice_language_prod' : 'shigai_notice_language_' + website.pathname.replace(/[^a-z0-9]/gi, '_');
  const path = production ? '/' : website.pathname === '/test/production/website/' ? '/test/production/' : website.pathname;
  let preference = 'auto';
  try { const entry = document.cookie.split(';').map(v => v.trim()).find(v => v.startsWith(name + '=')); const saved = entry?.slice(name.length + 1); if (['en', 'zh-Hant'].includes(saved)) preference = saved; } catch {}
  let language = resolve(preference, navigator.languages || [navigator.language]);
  const bindings = new Map(), selectors = new Set();
  function render(node, record) {
    const original = typeof record.value === 'function' ? record.value() : record.value;
    const translated = translate(original, language, record.values);
    if (record.attribute) node.setAttribute(record.attribute, translated);
    else { node.textContent = translated; node.lang = /[\u3400-\u9fff]/.test(translated) ? 'zh-Hant' : 'en'; }
  }
  function bind(node, value, values = {}, attribute = '') {
    if (!node) return;
    const key = attribute || 'textContent', record = {value, values, attribute};
    let records = bindings.get(node); if (!records) { records = new Map(); bindings.set(node, records); }
    records.set(key, record); render(node, record);
  }
  function refresh() {
    document.documentElement.dataset.noticeLanguage = language;
    for (const [node, records] of bindings) { if (!node.isConnected) { bindings.delete(node); continue; } for (const record of records.values()) render(node, record); }
    for (const select of selectors) { if (!select.isConnected) { selectors.delete(select); continue; } select.value = preference; }
    root.dispatchEvent(new CustomEvent('shigai:notice-language', {detail: {language}}));
  }
  function choose(value) {
    if (!['auto', 'en', 'zh-Hant'].includes(value)) return;
    preference = value; language = resolve(value, navigator.languages || [navigator.language]);
    try { document.cookie = `${name}=${value}; Max-Age=${value === 'auto' ? 0 : 180 * 24 * 60 * 60}; Path=${path}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; } catch {}
    refresh();
  }
  function control() {
    const label = document.createElement('label'); label.className = 'notice-language-control';
    const caption = document.createElement('span'); caption.textContent = '提示語言 / Notices'; caption.lang = 'zh-Hant';
    const select = document.createElement('select'); select.setAttribute('aria-label', '提示語言 / Notice language');
    for (const [value, text] of [['auto','自動 / Auto'], ['zh-Hant','繁體中文'], ['en','English']]) { const option = document.createElement('option'); option.value = value; option.textContent = text; select.append(option); }
    select.value = preference; select.addEventListener('change', () => choose(select.value)); selectors.add(select); label.append(caption, select); return label;
  }
  root.ShiGaiLanguage = Object.freeze({...core, get: () => language, bind, choose, control, text: (value, values) => translate(value, language, values)});
  function mount() {
    document.querySelectorAll('[data-notice-copy]').forEach(node => bind(node, node.dataset.noticeCopy));
    document.querySelectorAll('[data-notice-label]').forEach(node => bind(node, node.dataset.noticeLabel, {}, 'aria-label'));
    if (root.parent !== root && new URLSearchParams(location.search).get('embed') === 'home') return;
    let footer = document.querySelector('[data-privacy-footer]');
    if (!footer) { footer = document.createElement('footer'); footer.dataset.privacyFooter = ''; footer.className = 'site-privacy-footer'; document.body.append(footer); }
    if (!footer.querySelector('.notice-language-control')) footer.append(control());
  }
  document.documentElement.dataset.noticeLanguage = language;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once: true}); else mount();
})(typeof window === 'object' ? window : globalThis);
