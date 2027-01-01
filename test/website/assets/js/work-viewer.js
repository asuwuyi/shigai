/* Near view promotes the existing stage into the top layer; media is never reparented. */
(function (root) {
  'use strict';
  let options, state = null, preparing = null, tap = null, apiPromise;
  const players = new WeakMap();
  const words = {
    fit: ['符合畫面', 'Fit'], original: ['原圖尺寸', 'Original size'],
    less: ['縮小', 'Zoom out'], more: ['放大', 'Zoom in'],
    play: ['播放', 'Play'], pause: ['暫停', 'Pause'],
    mute: ['靜音', 'Mute'], sound: ['開啟聲音', 'Sound on'], seek: ['播放進度', 'Seek'],
    imageLoading: ['圖片載入中…', 'Loading image…'], imageRetry: ['圖片未載入，點圖重試', 'Image unavailable. Tap to retry'],
    loading: ['載入清晰圖片…', 'Loading full image…'], failed: ['清晰圖片未載入，暫用預覽圖。', 'Using preview. Full image unavailable.'],
    videoLoading: ['影片載入中…', 'Loading video…'], videoFailed: ['影片無法播放，請稍後重試。', 'Video unavailable. Try again later.'],
    playerLoading: ['連接播放器…', 'Connecting player…'], playerFailed: ['播放器未連接，可在 YouTube 觀看。', 'Player unavailable. Open on YouTube.'],
    youtube: ['在 YouTube 開啟', 'Open on YouTube'], dialog: ['作品近看', 'Artwork view']
  };
  const english = () => root.ShiGaiLanguage?.get() === 'en';
  function text(key) { return words[key][english() ? 1 : 0]; }
  function copy(key) {
    const config = options?.config?.() || {};
    const defaults = { viewerLabel: ['放大觀看', 'View larger'], viewerInfoLabel: ['作品說明', 'Info'], viewerCloseLabel: ['返回長廊', 'Back'] };
    return english() ? config[key + 'En'] || defaults[key][1] : config[key] || defaults[key][0];
  }
  function node(tag, className, value) {
    const element = document.createElement(tag); element.className = className;
    if (value !== undefined) element.textContent = value;
    return element;
  }
  function button(label, action, className = '') {
    const element = node('button', 'work-near-button ' + className, label);
    element.type = 'button'; element.addEventListener('click', action); return element;
  }
  function infoIcon(collapsed) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', '2'); svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
    if (collapsed) { const circle = document.createElementNS(ns, 'circle'); circle.setAttribute('cx', '12'); circle.setAttribute('cy', '12'); circle.setAttribute('r', '9'); svg.append(circle); }
    const path = document.createElementNS(ns, 'path'); path.setAttribute('d', collapsed ? 'M12 11v6 M12 7h.01' : 'M6 9l6 6 6-6'); svg.append(path); return svg;
  }
  function decodedImage(image, signal, timeout = 12000, retrySource = '') {
    return new Promise((resolve, reject) => {
      let done = false, decoding = false;
      const finish = error => { if (done) return; done = true; clearTimeout(timer); image.removeEventListener('load', ready); image.removeEventListener('error', failed); signal?.removeEventListener('abort', aborted); error ? reject(error) : resolve(); };
      const failed = () => finish(new Error('Image unavailable'));
      const aborted = () => finish(new Error('Image preparation cancelled'));
      const ready = async () => {
        if (done || decoding) return; decoding = true;
        try { if (!image.naturalWidth || !image.naturalHeight) throw new Error('Empty image'); await image.decode?.(); if (signal?.aborted) throw new Error('Cancelled'); finish(); } catch (error) { finish(error); }
      };
      const timer = setTimeout(failed, timeout);
      image.addEventListener('load', ready); image.addEventListener('error', failed); signal?.addEventListener('abort', aborted, { once: true });
      if (signal?.aborted) aborted(); else if (retrySource) image.src = retrySource; else if (image.complete) image.naturalWidth ? ready() : failed();
    });
  }
  function preparationStatus(panel, message) {
    const wrap = panel.querySelector('.work-detail-media-wrap'); if (!wrap) return;
    let status = wrap.querySelector('.work-near-preparation-status');
    if (!message) { status?.remove(); wrap.classList.remove('has-near-status'); return; }
    if (!status) { status = node('p', 'work-near-preparation-status'); status.setAttribute('role', 'status'); wrap.append(status); }
    status.textContent = message; wrap.classList.add('has-near-status');
  }
  function finishPreparation(request, failed = false) {
    if (preparing !== request) return;
    preparing = null; request.controller.abort();
    for (const [name, value] of request.attributes) value === null ? request.target.removeAttribute(name) : request.target.setAttribute(name, value);
    request.loading === null ? request.image.removeAttribute('loading') : request.image.setAttribute('loading', request.loading);
    preparationStatus(request.panel, failed ? text('imageRetry') : '');
  }
  function cancelPreparation() { if (preparing) finishPreparation(preparing); }
  function refresh() {
    if (!options) return;
    for (const panel of options.track.querySelectorAll('[data-work-id]')) {
      const media = panel.querySelector('.work-detail-media'); if (!media) continue;
      media.dataset.nearViewEntry = ''; media.tabIndex = 0; media.setAttribute('role', 'button'); media.setAttribute('aria-haspopup', 'dialog');
      const work = options.work(panel.dataset.workId); media.setAttribute('aria-label', copy('viewerLabel') + ' · ' + (work?.title || panel.dataset.workId));
      for (const image of media.querySelectorAll('.work-frame-opening > img')) { image.tabIndex = -1; image.removeAttribute('role'); image.removeAttribute('aria-haspopup'); image.removeAttribute('aria-label'); }
    }
  }
  function lockOutside(stage) {
    const saved = [];
    for (let current = stage; current && current !== document.body; current = current.parentElement) {
      for (const sibling of current.parentElement?.children || []) {
        if (sibling === current || /^(SCRIPT|STYLE|LINK)$/.test(sibling.tagName)) continue;
        saved.push([sibling, sibling.inert]); sibling.inert = true;
      }
    }
    return saved;
  }
  function announce(s, key) { s.status.textContent = key ? text(key) : ''; }
  function originalZoom(s) {
    return Math.max(.001, (s.image?.naturalWidth || s.openWidth) / s.openWidth / s.fit);
  }
  function paint(s) {
    if (s !== state) return;
    const bounds = s.viewport.getBoundingClientRect();
    if (s.video && s.infoDock && s.playback) s.infoDock.style.bottom = (s.playback.offsetHeight + 32) + 'px';
    if (s.youtube) {
      // Keep the entire rectangular player visible, including its 200px minimum height.
      const infoHeight = s.infoDock.offsetHeight + 24;
      const availableHeight = Math.max(200, s.stage.clientHeight - s.toolbar.offsetHeight - (s.playback?.offsetHeight || 0) - infoHeight - s.borderY - 24);
      const width = Math.max(200, Math.min(bounds.width - s.borderX - 24, availableHeight * 16 / 9));
      const height = Math.max(200, width * 9 / 16);
      s.media.style.setProperty('--near-media-w', width + 'px');
      s.media.style.setProperty('--near-media-h', height + 'px');
      s.media.style.setProperty('--near-open-w', width + 'px');
      s.media.style.setProperty('--near-open-h', height + 'px');
      s.viewport.style.minHeight = (height + s.borderY + 24) + 'px';
      s.fit = 1;
    } else {
      s.fit = Math.max(.01, Math.min((bounds.width - 24) / s.outerWidth, (bounds.height - 24) / s.outerHeight));
    }
    const scale = s.youtube ? 1 : s.fit * s.zoom;
    const maxX = Math.max(0, (s.outerWidth * scale - bounds.width) / 2 + 12);
    const maxY = Math.max(0, (s.outerHeight * scale - bounds.height) / 2 + 12);
    s.x = Math.max(-maxX, Math.min(maxX, s.x)); s.y = Math.max(-maxY, Math.min(maxY, s.y));
    s.media.style.setProperty('--near-transform', `translate(-50%, -50%) translate(${s.x}px, ${s.y}px) scale(${scale})`);
    s.stage.classList.toggle('is-zoomed', s.zoom > 1.01 && Boolean(s.image));
    s.percent.textContent = Math.round((s.image ? scale * s.openWidth / (s.image.naturalWidth || s.openWidth) : s.zoom) * 100) + '%';
    s.less.disabled = s.zoom <= Math.min(1, originalZoom(s));
    s.more.disabled = s.zoom >= Math.max(8, originalZoom(s));
  }
  function zoom(s, next, point) {
    const prior = s.zoom;
    s.zoom = Math.max(Math.min(1, originalZoom(s)), Math.min(Math.max(8, originalZoom(s)), next));
    if (point) {
      const rect = s.viewport.getBoundingClientRect();
      const x = point.x - rect.left - rect.width / 2, y = point.y - rect.top - rect.height / 2;
      s.x = x - (x - s.x) * s.zoom / prior;
      s.y = y - (y - s.y) * s.zoom / prior;
    }
    paint(s);
  }
  function info(s) {
    const panel = node('section', 'work-near-info'); panel.id = 'workNearInfo';
    panel.setAttribute('aria-label', copy('viewerInfoLabel')); panel.tabIndex = 0;
    const heading = node('h1', '', s.work.title || s.work.id);
    const description = node('p', 'work-near-description', s.work.description || '');
    description.hidden = !s.work.description;
    const meta = node('p', 'work-near-meta', [s.work.id, s.work.category].filter(Boolean).join(' · '));
    panel.append(heading, description, meta); return panel;
  }
  function syncInfo(s) {
    s.infoDock.classList.toggle('is-collapsed', s.info.hidden);
    s.infoToggle.replaceChildren(infoIcon(s.info.hidden));
    s.infoToggle.setAttribute('aria-expanded', String(!s.info.hidden));
    const label = copy('viewerInfoLabel') + ' · ' + (s.info.hidden ? (english() ? 'Show' : '展開') : (english() ? 'Hide' : '收合'));
    s.infoToggle.setAttribute('aria-label', label); s.infoToggle.title = label;
  }
  function toggleInfo(s) {
    s.info.hidden = !s.info.hidden;
    syncInfo(s);
    paint(s);
  }
  function loadImage(s) {
    const source = s.work.file;
    if (!source || !s.previewImage) return;
    const url = new URL('../' + source, document.baseURI);
    // Only the public same-origin file is eligible; preview remains until decoded pixels are ready.
    if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol) || url.href === s.previewImage.src) return;
    announce(s, 'loading'); s.original.disabled = true;
    const image = new Image(); s.preload = image; image.decoding = 'async'; image.draggable = false;
    image.className = 'work-near-full-image'; image.alt = s.previewImage.alt; image.tabIndex = -1; image.setAttribute('aria-hidden', 'true');
    s.fullController = new AbortController(); image.src = url.href;
    decodedImage(image, s.fullController.signal).then(() => {
      if (state !== s || !s.previewImage.isConnected) return;
      s.opening.append(image); s.image = image; s.original.disabled = false; announce(s, ''); paint(s);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (state !== s) return;
        s.previewImage.style.visibility = 'hidden'; s.previewImage.setAttribute('aria-hidden', 'true'); image.removeAttribute('aria-hidden');
      }));
    }).catch(() => { if (state === s) { s.original.disabled = false; announce(s, 'failed'); } });
  }
  function youtubeApi() {
    if (root.YT?.Player) return Promise.resolve(root.YT);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const prior = root.onYouTubeIframeAPIReady;
      const script = document.createElement('script'); script.src = 'https://www.youtube.com/iframe_api'; script.async = true;
      const timer = setTimeout(fail, 12000);
      function fail() { clearTimeout(timer); script.remove(); apiPromise = null; reject(new Error('YouTube API unavailable')); }
      root.onYouTubeIframeAPIReady = () => { clearTimeout(timer); try { prior?.(); } finally { resolve(root.YT); } };
      script.onerror = fail; document.head.append(script);
    });
    return apiPromise;
  }
  function clock(value) { const seconds = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0; return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'); }
  async function playback(s) {
    const bar = node('div', 'work-near-playback');
    const play = button('▶', () => {}), mute = button('🔇', () => {});
    play.setAttribute('aria-label', text('play')); mute.setAttribute('aria-label', text('sound'));
    const seek = node('input', 'work-near-seek'); seek.type = 'range'; seek.min = '0'; seek.max = '1'; seek.step = '.1'; seek.value = '0'; seek.setAttribute('aria-label', text('seek'));
    const time = node('span', 'work-near-time', '0:00 / 0:00');
    bar.append(play, mute, seek, time); s.exhibit.append(bar); s.playback = bar;
    let adapter;
    const sync = () => {
      if (state !== s || !adapter) return;
      const rawDuration = adapter.duration(), duration = Number.isFinite(rawDuration) ? Math.max(0, rawDuration) : 0, current = adapter.time();
      play.textContent = adapter.paused() ? '▶' : '❚❚'; play.title = text(adapter.paused() ? 'play' : 'pause'); play.setAttribute('aria-label', play.title);
      mute.textContent = adapter.muted() ? '🔇' : '🔊'; mute.title = text(adapter.muted() ? 'sound' : 'mute'); mute.setAttribute('aria-label', mute.title);
      seek.disabled = Boolean(s.video?.error) || !(duration > 0); seek.max = String(duration || 1);
      if (document.activeElement !== seek) seek.value = String(Math.min(current, duration || current));
      time.textContent = clock(current) + ' / ' + clock(duration);
    };
    play.addEventListener('click', () => { if (adapter) { adapter.paused() ? adapter.play() : adapter.pause(); sync(); } });
    mute.addEventListener('click', () => { adapter?.mute(); sync(); });
    seek.addEventListener('input', () => { adapter?.seek(Number(seek.value)); sync(); });
    if (s.video) {
      const video = s.video;
      const failed = () => { if (state === s) { announce(s, 'videoFailed'); play.disabled = mute.disabled = seek.disabled = true; } };
      const ready = () => { if (state === s) announce(s, ''); };
      if (video.error) failed(); else if (video.readyState < 2) announce(s, 'videoLoading');
      video.addEventListener('error', failed); video.addEventListener('loadeddata', ready);
      s.videoListeners = () => { video.removeEventListener('error', failed); video.removeEventListener('loadeddata', ready); };
      adapter = { duration: () => video.duration, time: () => video.currentTime, paused: () => video.paused, muted: () => video.muted, play: () => video.play().catch(() => {}), pause: () => video.pause(), mute: () => { video.muted = !video.muted; }, seek: value => { video.currentTime = value; } };
    } else {
      for (const item of [play, mute, seek]) item.disabled = true;
      announce(s, 'playerLoading');
      try {
        const YT = await youtubeApi(); if (state !== s) return;
        let ready = players.get(s.iframe);
        if (!ready) {
          ready = new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Player not ready')), 10000);
            new YT.Player(s.iframe, { events: { onReady: event => { clearTimeout(timer); resolve(event.target); }, onError: () => { clearTimeout(timer); reject(new Error('Player unavailable')); } } });
          });
          players.set(s.iframe, ready);
          ready.catch(() => players.delete(s.iframe));
        }
        const player = await ready; if (state !== s) return;
        adapter = { duration: () => player.getDuration(), time: () => player.getCurrentTime(), paused: () => player.getPlayerState() !== 1, muted: () => player.isMuted(), play: () => player.playVideo(), pause: () => player.pauseVideo(), mute: () => player.isMuted() ? player.unMute() : player.mute(), seek: value => player.seekTo(value, true) };
        play.disabled = mute.disabled = false; announce(s, '');
      } catch { if (state === s) announce(s, 'playerFailed'); return; }
    }
    sync(); s.timer = setInterval(sync, 400);
  }
  async function open(requested) {
    if (state || !requested?.isConnected) return;
    cancelPreparation();
    const panel = options.prepare(requested) || requested;
    const work = options.work(panel.dataset.workId);
    const opening = panel.querySelector('.work-frame-opening');
    const image = opening && !opening.querySelector('video, iframe') ? opening.querySelector('img') : null;
    if (!work || !opening) return;
    if (!image) { openReady(panel, work); return; }
    const target = panel.querySelector('[data-near-view-entry]');
    const request = preparing = { panel, image, target, controller: new AbortController(), loading: image.getAttribute('loading'), attributes: ['aria-busy'].map(name => [name, target.getAttribute(name)]) };
    image.loading = 'eager'; target.setAttribute('aria-busy', 'true'); preparationStatus(panel, text('imageLoading'));
    try {
      const retrySource = image.complete && !image.naturalWidth ? image.currentSrc || image.src : '';
      await decodedImage(image, request.controller.signal, 12000, retrySource);
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (preparing !== request) return;
      if (!panel.isConnected || !image.isConnected) { finishPreparation(request); return; }
      const bounds = opening.getBoundingClientRect();
      if (!(bounds.width > 0 && bounds.height > 0)) throw new Error('Image layout not ready');
      finishPreparation(request);
      openReady(panel, work);
    } catch { if (preparing === request) finishPreparation(request, true); }
  }
  function openReady(panel, work) {
    const stage = panel.querySelector('.work-detail-stage'), media = panel.querySelector('.work-detail-media');
    if (!work || !stage || !media) return;
    const opening = media.querySelector('.work-frame-opening');
    const bounds = media.getBoundingClientRect(), openBounds = opening.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const style = getComputedStyle(media), video = opening.querySelector('video'), iframe = opening.querySelector('iframe');
    const image = video || iframe ? null : opening.querySelector('img');
    const spacer = node('div', 'work-near-spacer'); spacer.style.height = stage.getBoundingClientRect().height + 'px'; spacer.setAttribute('aria-hidden', 'true'); stage.before(spacer);
    const s = state = { work, panel, stage, media, opening, spacer, video, iframe, image, previewImage: image, previewVisibility: image?.style.visibility || '', youtube: Boolean(iframe), outerWidth: bounds.width, outerHeight: bounds.height, openWidth: openBounds.width, zoom: 1, x: 0, y: 0, fit: 1, points: new Map(), focus: document.activeElement, scroll: [options.viewport.scrollLeft, options.viewport.scrollTop], overflow: document.body.style.overflow, stageAttributes: ['role', 'aria-modal', 'aria-label', 'tabindex', 'popover'].map(name => [name, stage.getAttribute(name)]), mediaStyle: media.getAttribute('style'), imageSource: image?.getAttribute('src') };
    s.borderX = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    s.borderY = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    for (const [name, value] of Object.entries({ 'media-w': style.width, 'media-h': style.height, 'open-w': getComputedStyle(opening).width, 'open-h': getComputedStyle(opening).height })) media.style.setProperty('--near-' + name, value);
    s.exhibit = stage.querySelector('.work-detail-exhibit'); s.viewport = media.parentElement;
    s.viewportClass = s.viewport.className; s.viewport.classList.add('work-near-viewport');
    s.mediaAttributes = ['role','tabindex','aria-label','aria-haspopup','data-near-view-entry'].map(name => [name,media.getAttribute(name)]);
    for (const [name] of s.mediaAttributes) media.removeAttribute(name); media.tabIndex = -1;
    s.toolbar = node('div', 'work-near-toolbar');
    s.closeButton = button('←', close); s.closeButton.setAttribute('aria-label', copy('viewerCloseLabel')); s.closeButton.title = copy('viewerCloseLabel');
    s.infoToggle = button('', () => toggleInfo(s), 'work-near-info-toggle'); s.infoToggle.setAttribute('aria-controls', 'workNearInfo');
    s.fitButton = button(text('fit'), () => { s.zoom = 1; s.x = s.y = 0; paint(s); });
    s.original = button('1:1', () => zoom(s, originalZoom(s))); s.original.setAttribute('aria-label', text('original')); s.original.title = text('original');
    s.fitButton.textContent = '⤢'; s.fitButton.setAttribute('aria-label', text('fit')); s.fitButton.title = text('fit');
    s.less = button('−', () => zoom(s, s.zoom / 1.4)); s.less.setAttribute('aria-label', text('less'));
    s.more = button('＋', () => zoom(s, s.zoom * 1.4)); s.more.setAttribute('aria-label', text('more'));
    s.percent = node('output', 'work-near-percent', '100%');
    s.toolbar.append(s.closeButton);
    if (image) { const group = node('div', 'work-near-zoom'); group.append(s.fitButton, s.original, s.less, s.percent, s.more); s.toolbar.append(group); }
    if (image) { s.imageAttributes = ['role','tabindex','aria-label','aria-haspopup','aria-hidden'].map(name => [name,image.getAttribute(name)]); image.removeAttribute('role'); image.removeAttribute('aria-haspopup'); image.removeAttribute('aria-label'); image.tabIndex = -1; }
    s.status = node('p', 'work-near-status'); s.status.setAttribute('role', 'status');
    s.info = info(s); s.info.hidden = !image;
    s.infoDock = node('div', 'work-near-info-dock'); s.infoDock.append(s.info, s.infoToggle); syncInfo(s);
    stage.prepend(s.toolbar); stage.append(s.status);
    stage.classList.add('work-near-stage'); stage.classList.toggle('is-youtube', s.youtube); stage.classList.toggle('is-video', Boolean(video || iframe));
    if (s.youtube) { const after = getComputedStyle(media); s.borderX = parseFloat(after.borderLeftWidth) + parseFloat(after.borderRightWidth); s.borderY = parseFloat(after.borderTopWidth) + parseFloat(after.borderBottomWidth); }
    stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-modal', 'true'); stage.setAttribute('aria-label', text('dialog')); stage.tabIndex = -1;
    document.body.style.overflow = 'hidden'; document.body.classList.add('work-near-open');
    s.inert = lockOutside(stage);
    if (stage.showPopover) { stage.setAttribute('popover', 'manual'); stage.showPopover(); }
    if (video || iframe) playback(s);
    s.exhibit.append(s.infoDock);
    if (iframe) {
      const link = node('a', 'work-near-youtube-link', text('youtube'));
      link.href = 'https://www.youtube.com/watch?v=' + new URL(iframe.src).pathname.split('/').pop(); link.target = '_blank'; link.rel = 'noopener noreferrer';
      s.toolbar.append(link);
    }
    paint(s); s.resize = new ResizeObserver(() => paint(s)); s.resize.observe(s.viewport);
    s.closeButton.focus({ preventScroll: true });
    if (image) loadImage(s);
  }
  function close() {
    cancelPreparation();
    const s = state; if (!s) return;
    state = null; clearInterval(s.timer); s.resize?.disconnect(); s.videoListeners?.();
    s.fullController?.abort(); if (s.preload) { s.preload.remove(); s.preload.removeAttribute('src'); }
    if (s.stage.hidePopover && s.stage.matches(':popover-open')) s.stage.hidePopover();
    s.stage.classList.remove('work-near-stage', 'is-youtube', 'is-video', 'is-zoomed');
    for (const [name, value] of s.stageAttributes) value === null ? s.stage.removeAttribute(name) : s.stage.setAttribute(name, value);
    s.mediaStyle === null ? s.media.removeAttribute('style') : s.media.setAttribute('style', s.mediaStyle);
    for (const [name,value] of s.mediaAttributes) value === null ? s.media.removeAttribute(name) : s.media.setAttribute(name,value);
    if (s.previewImage) s.previewImage.style.visibility = s.previewVisibility;
    for (const [name,value] of s.imageAttributes || []) value === null ? s.previewImage.removeAttribute(name) : s.previewImage.setAttribute(name,value);
    s.viewport.className = s.viewportClass; s.viewport.style.removeProperty('min-height');
    for (const element of [s.toolbar, s.infoDock, s.status, s.playback, s.spacer]) element?.remove();
    for (const [element, value] of s.inert) element.inert = value;
    document.body.style.overflow = s.overflow; document.body.classList.remove('work-near-open');
    options.viewport.scrollTo({ left: s.scroll[0], top: s.scroll[1], behavior: 'instant' });
    if (s.focus?.isConnected && s.focus !== document.body) s.focus.focus({ preventScroll: true });
    else s.panel.querySelector('[data-near-view-entry]')?.focus({ preventScroll: true });
    options.layout?.();
  }
  function pointerDown(event) {
    const s = state;
    if (!s) {
      cancelPreparation();
      const media = event.target.closest?.('[data-near-view-entry]');
      const control = event.target.closest?.('a, button, input, video[controls], iframe');
      if (event.isPrimary && event.button === 0 && media && !control) tap = { media, id: event.pointerId, x: event.clientX, y: event.clientY };
      else tap = null;
      return;
    }
    if (!s.image || !s.viewport.contains(event.target) || event.button > 0) return;
    event.preventDefault();
    s.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    s.viewport.setPointerCapture?.(event.pointerId);
  }
  function pointerMove(event) {
    const s = state; if (!s?.points.has(event.pointerId)) return;
    event.preventDefault();
    const before = [...s.points.values()];
    const prior = s.points.get(event.pointerId), current = { x: event.clientX, y: event.clientY };
    s.points.set(event.pointerId, current);
    if (s.points.size === 2) {
      const after = [...s.points.values()], distance = points => Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const center = points => ({ x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 });
      const b = center(before), a = center(after);
      if (distance(before) > 0) zoom(s, s.zoom * distance(after) / distance(before), b);
      s.x += a.x - b.x; s.y += a.y - b.y;
    } else if (s.points.size === 1) { s.x += current.x - prior.x; s.y += current.y - prior.y; }
    paint(s);
  }
  function pointerUp(event) {
    if (state) { state.points.delete(event.pointerId); return; }
    const prior = tap; tap = null;
    if (event.type === 'pointercancel' || !prior || prior.id !== event.pointerId || Math.hypot(event.clientX - prior.x, event.clientY - prior.y) > 7) return;
    open(prior.media.closest('[data-work-id]'));
  }
  function keydown(event) {
    if (preparing && !state) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); cancelPreparation(); return; }
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) cancelPreparation();
    }
    if (!state) {
      if (['Enter', ' '].includes(event.key) && event.target.matches?.('[data-near-view-entry]')) { event.preventDefault(); open(event.target.closest('[data-work-id]')); }
      return;
    }
    const s = state;
    // Consume modal keys before the corridor's Escape / arrow navigation.
    if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); close(); return; }
    if (s.info.contains(event.target) && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key)) { event.stopImmediatePropagation(); return; }
    if (event.key === 'Tab') {
      const controls = [...s.stage.querySelectorAll('button, a[href], input, [tabindex="0"]')].filter(n => !n.disabled && !n.closest('[hidden], [aria-hidden="true"]') && getComputedStyle(n).visibility !== 'hidden' && n.getClientRects().length);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === s.stage)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '-', '0'].includes(event.key) && !event.target.matches('input')) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (s.image) {
        if (event.key === '+') zoom(s, s.zoom * 1.4);
        else if (event.key === '-') zoom(s, s.zoom / 1.4);
        else if (event.key === '0') { s.zoom = 1; s.x = s.y = 0; paint(s); }
        else { s.x += event.key === 'ArrowLeft' ? 40 : event.key === 'ArrowRight' ? -40 : 0; s.y += event.key === 'ArrowUp' ? 40 : event.key === 'ArrowDown' ? -40 : 0; paint(s); }
      }
    }
  }
  function init(value) {
    options = value;
    document.addEventListener('pointerdown', pointerDown, true);
    document.addEventListener('click', event => {
      if (state || event.detail !== 0 || event.target.closest?.('a, button, input, video[controls], iframe')) return;
      const media = event.target.closest?.('[data-near-view-entry]'); if (media) open(media.closest('[data-work-id]'));
    });
    document.addEventListener('pointermove', pointerMove, { passive: false });
    document.addEventListener('pointerup', pointerUp);
    document.addEventListener('pointercancel', pointerUp);
    document.addEventListener('keydown', keydown, true);
    document.addEventListener('wheel', event => {
      if (!state) cancelPreparation();
      if (!state?.image || !state.viewport.contains(event.target)) return;
      event.preventDefault(); event.stopImmediatePropagation();
      zoom(state, state.zoom * Math.exp(-event.deltaY * .002), { x: event.clientX, y: event.clientY });
    }, { passive: false, capture: true });
    root.addEventListener('popstate', close);
    root.addEventListener('shigai:notice-language', () => { close(); refresh(); });
    refresh();
  }
  root.ShiGaiWorkViewer = Object.freeze({ init, refresh, close, get isOpen() { return Boolean(state); }, get isPreparing() { return Boolean(preparing); } });
})(window);
