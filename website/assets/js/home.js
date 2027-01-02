const bindHomeNotice = (node, value, values) => { if(window.ShiGaiLanguage) window.ShiGaiLanguage.bind(node, value, values); else if(node) node.textContent = String(value).replace(/\{(\w+)\}/g, (m,k)=>values?.[k] ?? m); };
// Shi-Gai Home v1. This page only reads Website export JSON.
const homeElements = {
  worldSceneRender: document.querySelector("[data-world-scene-render]"),
  hero: document.querySelector("[data-home-hero]"),
  scene: document.querySelector("[data-home-scene]"),
  sceneBackground: document.querySelector("[data-home-background]"),
  sceneEnvironment: document.querySelector("[data-home-environment]"),
  loading: document.querySelector("[data-home-loading]"),
  loadingStatus: document.querySelector("[data-home-loading-status]"),
  loadingBar: document.querySelector("[data-home-loading-bar]"),
  loadingPercent: document.querySelector("[data-home-loading-percent]"),
  loadingRetry: document.querySelector("[data-home-loading-retry]")
};

const isReviewMode = new URLSearchParams(window.location.search).get("review") === "1";
let reviewPreviewDate = null;
const sceneEnvironment = window.ShiGaiSceneEnvironment;
const sceneCamera = window.ShiGaiSceneCamera;
let environmentWeather = Object.create(null);
let environmentTime = null;
let environmentRevision = 0;
let environmentRefreshTimer = null;
let environmentRefreshPending = false;
let environmentBlend = null;
function sceneEnvironmentContext(scene) { return sceneEnvironment.visitContext(environmentWeather,scene,environmentTime?{now:environmentTime}:{}); }
function environmentDraw(scene) { return sceneEnvironment.visitDraw(scene,environmentTime||undefined); }
function environmentScene(scene,weather=environmentWeather,time=environmentTime) { return {...scene,background:sceneEnvironment.resolveBackground(scene.background,sceneEnvironment.visitContext(weather,scene,time?{now:time}:{}),sceneEnvironment.visitDraw(scene,time||undefined),{stableOrder:true})}; }
function cancelEnvironmentBlend() { environmentBlend?.animation?.cancel();environmentBlend?.node?.remove();environmentBlend=null; }
function blendWorldBackground(scene) {
  cancelEnvironmentBlend();
  const surface=homeElements.sceneBackground,style=surface&&getComputedStyle(surface);
  if(!surface||window.matchMedia('(prefers-reduced-motion: reduce)').matches){updateWorldBackground(scene);return;}
  const node=document.createElement('div');node.dataset.weatherTransition='';node.setAttribute('aria-hidden','true');
  Object.assign(node.style,{position:'absolute',inset:'0',pointerEvents:'none',backgroundImage:style.backgroundImage,backgroundColor:style.backgroundColor,backgroundSize:style.backgroundSize,backgroundPosition:style.backgroundPosition});
  surface.append(node);updateWorldBackground(scene);
  const animation=node.animate([{opacity:1},{opacity:0}],{duration:900,easing:'ease-in-out',fill:'forwards'});
  const blend={node,animation};environmentBlend=blend;
  animation.finished.catch(()=>{}).finally(()=>{node.remove();if(environmentBlend===blend)environmentBlend=null;});
}
async function refreshHomeEnvironment() {
  if(environmentRefreshPending||document.hidden||document.body.classList.contains('is-home-loading'))return false;
  const scene=activeWorldEntranceScenes.find(s=>s.id===activeWorldEntranceSceneId);
  if(!scene||(!scene.background?.automatic&&!scene.background?.effects?.length&&!scene.background?.lighting?.enabled))return false;
  const revision=environmentRevision,id=scene.id,now=new Date();environmentRefreshPending=true;
  try{
    const config=sceneEnvironment.normalizeWeather(scene.background?.weather);
    const value=config.provider==='none'?'style-random':await sceneEnvironment.readWeather(config);
    if(revision!==environmentRevision||id!==activeWorldEntranceSceneId||document.hidden)return false;
    // A failed refresh retains the last known condition; it never becomes fictional clear weather.
    const weather={...environmentWeather};if(value!==null)weather[id]=value;
    const previous=environmentScene(scene),next=environmentScene(scene,weather,now);
    const changed=previous.background.asset!==next.background.asset||previous.background.color!==next.background.color;
    if(changed){let timeout;try{await Promise.race([sceneEnvironment.prepareBackgroundAsset(next.background.asset,sceneMediaUrl),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('Weather image preparation timed out')),8000);})]);}finally{clearTimeout(timeout);}}
    if(revision!==environmentRevision||id!==activeWorldEntranceSceneId||document.hidden)return false;
    environmentWeather=weather;environmentTime=now;
    if(changed)blendWorldBackground(next);else updateWorldBackground(next);
    return true;
  }catch{return false;}finally{environmentRefreshPending=false;}
}
function startHomeEnvironmentRefresh() { if(environmentRefreshTimer===null)environmentRefreshTimer=window.setInterval(refreshHomeEnvironment,60000); }
function stopHomeEnvironmentRefresh() { if(environmentRefreshTimer!==null)clearInterval(environmentRefreshTimer);environmentRefreshTimer=null;environmentRevision++;cancelEnvironmentBlend(); }
function waitForHomeBackground() {
  const scene=activeWorldEntranceScenes.find(item=>item.id===activeWorldEntranceSceneId);
  return sceneEnvironment.prepareBackgroundAsset(scene?environmentScene(scene).background.asset:'',sceneMediaUrl);
}
function showWeatherAttribution(scene) { window.ShiGaiWeatherAttribution.set('home-scene',sceneEnvironment.normalizeWeather(scene.background?.weather)); }

let activeWorldEntranceScenes = [];
let activeWorldEntranceSceneId = "";
let suppressSceneInteractionUntil = 0;
let activeMobileViewport = null;
let activeMobileCoverage = Promise.resolve();
let activeBackdropRole = 'weather';
let welcomeShownForVisit = false;
let removeWelcomeOverlay = null;
const homeLoadingStartedAt = performance.now();
function setHomeLoadingProgress(value, message = "", values) {
  const progress = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  homeElements.loading?.style.setProperty("--home-loading-progress", `${progress}%`);
  if (homeElements.loadingBar) homeElements.loadingBar.style.width = `${progress}%`;
  if (homeElements.loadingPercent) homeElements.loadingPercent.textContent = `${progress}%`;
  if (message && homeElements.loadingStatus) bindHomeNotice(homeElements.loadingStatus, message, values);
}
function finishHomeLoading() {
  setHomeLoadingProgress(100, "訊號接收完成");
  const remaining = Math.max(0, 360 - (performance.now() - homeLoadingStartedAt));
  window.setTimeout(() => {
    homeElements.loading?.classList.add("is-leaving");
    document.body.classList.remove("is-home-loading");
    window.dispatchEvent(new CustomEvent("shi-gai:home-scene-ready"));
    window.ShiGaiSceneRenderer?.refreshLivingEvents?.(homeElements.worldSceneRender);
    window.setTimeout(() => homeElements.loading?.remove(), 380);
  }, remaining);
}
function showNoMatchingHomeScene(settings) {
  // No eligible Scene is a valid content state, not a failed media download.
  const container=homeElements.worldSceneRender;
  window.ShiGaiSceneRenderer?.stopLivingEvent?.(container);
  container.replaceChildren();container.removeAttribute('data-scene-id');
  activeWorldEntranceSceneId='';activeMobileViewport=null;activeMobileCoverage=Promise.resolve();
  const panel=document.createElement('div');panel.className='home-scene-unavailable';panel.setAttribute('role','status');
  const title=document.createElement('h1');bindHomeNotice(title, "這個時段，場景正在休息");
  const text=document.createElement('p');bindHomeNotice(text, "目前沒有符合時段的場景，可以從右上角選單繼續逛逛。");panel.append(title,text);
  if(['127.0.0.1','localhost','[::1]'].includes(location.hostname)){
    const hint=document.createElement('p');hint.className='home-scene-unavailable-hint';bindHomeNotice(hint, "本機預覽：請在 Studio 啟用適用目前時段的首頁場景，或設定一個備用場景。");panel.append(hint);
  }
  const links=document.createElement('div');links.className='home-scene-unavailable-links';
  for(const [id,label,path]of [['works','看看作品','works.html'],['games','玩個遊戲','games.html']]){
    const brand=settings?.websiteBrand;if(brand?.pages?.[id]===false||brand?.controls?.[id+'Navigation']===false)continue;
    const link=document.createElement('a');link.href=path;bindHomeNotice(link,label);links.append(link);
  }
  const retry=document.createElement('a');retry.href=location.href;bindHomeNotice(retry, "重新查看");links.append(retry);panel.append(links);container.append(panel);
}
const failedHomeSceneMedia = new Set();
function failHomeLoading() {
  if (homeElements.loadingStatus) bindHomeNotice(homeElements.loadingStatus, "部分場景素材載入失敗，請重試");
  homeElements.loading?.classList.add("has-error");
  if (homeElements.loadingRetry) { homeElements.loadingRetry.hidden = false; bindHomeNotice(homeElements.loadingRetry, "重試載入"); }
}
function waitForCriticalSceneMedia() {
  const critical = [...(homeElements.worldSceneRender?.querySelectorAll(".scene-render-object img, .scene-render-object video") || [])];
  for (const media of critical) if (media.tagName === 'IMG') media.fetchPriority = 'high';
  if (!homeElements.worldSceneRender?.querySelector(".scene-render-object")) return Promise.reject(new Error("Scene has no rendered objects."));
  let completed = 0;
  const update = () => {
    completed += 1;
    setHomeLoadingProgress(55 + (completed / critical.length) * 40, "正在接收場景 {completed} / {total}", { completed, total: critical.length });
  };
  return new Promise((resolve, reject) => {
    const cleanups = [];
    const timeout = window.setTimeout(() => {
      if (!settled && homeElements.loadingStatus) bindHomeNotice(homeElements.loadingStatus, "連線較慢，仍在載入場景…");
    }, 8000);
    let settled = false;
    function finish(error) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      cleanups.forEach(cleanup => cleanup());
      if (error) reject(error); else resolve();
    }
    Promise.all(critical.map(media => new Promise((ready, failed) => {
      const event = media.tagName === "VIDEO" ? "loadeddata" : "load";
      let checking = false;
      const fail = () => { failedHomeSceneMedia.add(media); failed(new Error("Scene media could not be displayed.")); };
      const check = async () => {
        if (checking || settled) return;
        checking = true;
        try {
          if (media.tagName === "IMG") {
            if (!media.naturalWidth) throw new Error("Scene image is empty.");
            if (typeof media.decode === "function") await media.decode();
          }
          if (!settled) { failedHomeSceneMedia.delete(media); update(); ready(); }
        } catch (error) { failedHomeSceneMedia.add(media); failed(error); }
      };
      media.addEventListener(event, check, { once: true });
      media.addEventListener("error", fail, { once: true });
      cleanups.push(() => { media.removeEventListener(event, check); media.removeEventListener("error", fail); });
      if (media.tagName === "VIDEO") {
        // Safari needs frame data, not just metadata, before revealing the Scene.
        media.preload = "auto";
        if (media.error) fail(); else if (media.readyState >= 2) check();
      } else {
        media.loading = "eager";
        if (media.complete) check();
      }
    }))).then(() => finish(), finish);
  });
}
function currentSceneLayout() { return window.matchMedia("(orientation: portrait)").matches ? "portrait" : "landscape"; }
function mobileViewportSettings(scene) {
  const source = scene?.metadata?.mobileViewport || {};
  const bounded = (value, min, max, fallback) => { const number = Number(value); return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback; };
  return { enabled: source.enabled !== false, width: bounded(source.width, 1, 3, 1.8), initialX: bounded(source.initialX, 0, 1, .5), autoPan: source.autoPan !== false, speed: bounded(source.speed, 4, 30, 9), weatherParallax:source.weatherParallax!==false };
}
function reviewUrl(path, parameters = {}) {
  const query = new URLSearchParams(parameters);
  if (isReviewMode) query.set("review", "1");
  const suffix = query.toString();
  return `${path}${suffix ? `?${suffix}` : ""}`;
}

function retainReviewLinks() {
  if (!isReviewMode) return;
  document.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute("href");
    if (!href || href.startsWith("#") || /^(?:[a-z]+:)?\/\//i.test(href)) return;
    const url = new URL(href, document.baseURI);
    if (!/\.(?:html)$/i.test(url.pathname)) return;
    url.searchParams.set("review", "1");
    link.href = `${url.pathname.split("/").pop()}?${url.searchParams.toString()}`;
  });
}

function applySceneState(element, dynamic) {
  if (!element) return;
  element.dataset.period = dynamic.period;
  element.dataset.characterState = dynamic.characterState;
  element.dataset.backgroundState = dynamic.backgroundState;
}

function applyHomeDynamicContent(date = new Date()) {
  const dynamic = window.ShiGaiHomeDynamic?.getCurrentHomeContent?.(date);
  if (!dynamic) return;
  const heroClasses = window.ShiGaiHomeDynamic.periods.map((item) => item.heroClass);
  if (homeElements.hero) {
    homeElements.hero.classList.remove(...heroClasses);
    homeElements.hero.classList.add(dynamic.heroClass);
  }
  [homeElements.scene, homeElements.sceneBackground, homeElements.sceneEnvironment].forEach((element) => applySceneState(element, dynamic));
}

const homeHeroComponent = { renderDynamicContent: applyHomeDynamicContent };

function sceneMediaUrl(source) {
  return source ? new URL("../" + source, document.baseURI).href : "";
}
function sceneBleedSource(scene) { return scene.background?.asset || ""; }
const sceneInteraction = window.ShiGaiSceneInteraction;
const sceneRender = window.ShiGaiSceneRender;

function selectWorldEntranceScene(scenes, preferredId = "", randomValue = Math.random()) {
  const published = (Array.isArray(scenes) ? scenes : [])
    .filter((scene) => scene?.status === "published")
    .sort((first, second) => Number(first.order || 0) - Number(second.order || 0));
  // A direct Scene interaction may select any published Scene; initial load remains World Entrance only.
  if (preferredId) { const preferred = published.find(scene => scene.id === preferredId); return preferred ? environmentScene(preferred) : null; }
  const selected = sceneEnvironment.selectScene(published,sceneEnvironmentContext(),randomValue);
  return selected ? environmentScene(selected) : null;
}
function interactionFromNode(node) {
  return sceneInteraction?.normalize({
    enabled: node?.dataset.sceneInteractionEnabled === "true",
    action: node?.dataset.sceneInteractionAction,
    target: node?.dataset.sceneInteractionTarget,
    cursor: node?.dataset.sceneInteractionCursor,
    openMode: node?.dataset.sceneInteractionOpenMode
  });
}
function openInteractionRoute(interaction) {
  const originalRoute = sceneInteraction?.route(interaction);
  const route = window.ShiGaiRoutes?.href(originalRoute)||originalRoute;
  if (!route) return;
  if (interaction.openMode === "new-tab") {
    const opened = window.open(route, "_blank");
    if (opened) opened.opener = null;
    return;
  }
  window.location.assign(route);
}
function scrollToHomeSection(sectionId) {
  const scroll = () => {
    const section = document.getElementById(sectionId);
    if (!section) return false;
    section.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    return true;
  };
  if (scroll()) return;
  window.addEventListener("shi-gai:home-sections-ready", scroll, { once: true });
}
function handleWorldSceneInteraction(event) {
  if (Date.now() < suppressSceneInteractionUntil) { event.preventDefault(); return; }
  const container = homeElements.worldSceneRender;
  const node = event.target.closest?.("[data-scene-interaction-enabled='true']");
  if (!container || !node || !container.contains(node)) return;
  const interaction = interactionFromNode(node);
  if (!sceneInteraction?.isActionable(interaction)) return;
  window.ShiGaiAnalytics?.track("navigation_click", { from_page: "home", interaction_type: interaction.action || "unknown", target_id: interaction.target || "" });
  event.preventDefault();
  if (interaction.action === "scene") {
    const target = selectWorldEntranceScene(activeWorldEntranceScenes, interaction.target);
    if (target?.id === interaction.target) renderWorldEntranceScene(activeWorldEntranceScenes, target.id);
    return;
  }
  if (interaction.action === "home-section") { scrollToHomeSection(interaction.target); return; }
  openInteractionRoute(interaction);
}
function updateWorldBackground(scene) {
  activeBackdropRole=sceneCamera.backgroundRole(scene.background);
  sceneEnvironment.renderEffects({container:homeElements.worldSceneRender,background:scene.background,context:sceneEnvironmentContext(scene),random:environmentDraw(scene),resolveAsset:sceneMediaUrl});
  homeElements.hero.classList.remove('has-scene-background','has-scene-bleed');
  homeElements.hero.style.removeProperty('--scene-world-background');homeElements.hero.style.removeProperty('--scene-bleed-image');document.body.style.removeProperty('--scene-world-background');
  const background = String(scene.background?.color || "").toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(background) && background !== "#F7F9FC") {
    homeElements.hero.style.setProperty("--scene-world-background", background);
    document.body.style.setProperty("--scene-world-background", background);
    homeElements.hero.classList.add("has-scene-background");
  }
  const bleedSource = sceneBleedSource(scene);
  if (bleedSource) {
    homeElements.hero.style.setProperty("--scene-bleed-image", `url("${sceneMediaUrl(bleedSource)}")`);
    homeElements.hero.classList.add("has-scene-bleed");
  }

  homeElements.worldSceneRender.dataset.backgroundVariant = scene.background.variantId || 'base';
  showWeatherAttribution(scene);
  updateMobileSceneBackdrop();
}
function renderWorldEntranceScene(scenes, preferredSceneId = activeWorldEntranceSceneId) {
  activeWorldEntranceScenes = Array.isArray(scenes) ? scenes : [];
  const scene = selectWorldEntranceScene(activeWorldEntranceScenes, preferredSceneId);
  const container = homeElements.worldSceneRender;
  if (!container || !homeElements.hero) return;
  // Never clear the active Scene when a stale, hidden or unpublished target is requested.
  if (!scene) return false;
  environmentRevision++;cancelEnvironmentBlend();
  container.replaceChildren();
  homeElements.hero.classList.remove("has-world-scene");
  homeElements.hero.classList.remove("has-scene-background");
  homeElements.hero.classList.remove("has-scene-bleed");
  homeElements.hero.style.removeProperty("--scene-world-background");
  homeElements.hero.style.removeProperty("--scene-bleed-image");
  document.body.style.removeProperty("--scene-world-background");
  homeElements.hero.style.setProperty("--scene-peek-x", "0px");
  homeElements.hero.style.setProperty("--scene-peek-y", "0px");
  activeWorldEntranceSceneId = scene.id;
  container.dataset.backgroundVariant = scene.background.variantId || "base";
  showWeatherAttribution(scene);
  window.ShiGaiAnalytics?.track("scene_enter", { scene_id: scene.id || "unknown", scene_type: scene.type || "world-entrance" });
  homeElements.hero.classList.add("has-world-scene");

  updateWorldBackground(scene);
  const layout = currentSceneLayout();
  container.dataset.sceneId = scene.id;
  const unifiedRenderer = window.ShiGaiSceneRenderer;
  if (!unifiedRenderer) throw new Error("Unified Scene Renderer is required.");
  const mobileViewport = mobileViewportSettings(scene);
  const useMobileViewport = layout === "portrait" && window.matchMedia("(max-width: 767px) and (pointer: coarse)").matches && mobileViewport.enabled && (window.ShiGaiSceneRender.isSharedComposition(scene) || mobileViewport.width > 1);
  // Reserve the canonical plane's full vertical span before mapping the Scene.
  // A short/wide viewport may scroll through the Scene; the stage must follow it.
  const commonComposition = window.ShiGaiSceneRender.isSharedComposition(scene);
  const frame = unifiedRenderer.referenceFrames[commonComposition ? "landscape" : layout];
  const frameWidth = frame.width * (useMobileViewport && !commonComposition ? mobileViewport.width : 1);
  homeElements.hero.style.setProperty("--home-scene-frame-ratio", `${frameWidth} / ${frame.height}`);
  const renderResult = unifiedRenderer.renderScene({
    livingCanStart:()=>!document.body.classList.contains("is-home-loading")&&!document.querySelector(".home-welcome-overlay"),
    container,
    scene,
    layout,
    fitMode: "cover",
    frameWidthMultiplier: useMobileViewport && !commonComposition ? mobileViewport.width : 1,
    applyBackground: false,
    resolveMediaSource: (object) => object.media?.src ? sceneMediaUrl(object.media.src) : "",
    objectAttributes: (object) => {
      const interaction = sceneInteraction?.normalize(object.interaction);
      const actionable = sceneInteraction?.isActionable(interaction);
      return {
        "aria-label": object.name || object.type || "Scene Object",
        "data-scene-interaction-enabled": actionable ? "true" : "false",
        "data-scene-interaction-action": interaction.action,
        "data-scene-interaction-target": interaction.target,
        "data-scene-interaction-cursor": interaction.cursor,
        "data-scene-interaction-open-mode": interaction.openMode,
        "data-scene-peek-layer": object.layer || "mid",
        role: actionable ? "button" : null,
        tabIndex: actionable ? 0 : null
      };
    }
  });
  activeMobileViewport = useMobileViewport ? { ...mobileViewport, surfaceWidth: renderResult.surfaceWidth, surfaceHeight:renderResult.surfaceHeight } : null;
  sceneEnvironment.renderEffects({container,background:scene.background,context:sceneEnvironmentContext(scene),random:environmentDraw(scene),resolveAsset:sceneMediaUrl});
  configureMobileSceneCamera();
  const viewport=activeMobileViewport;
  activeMobileCoverage=viewport?sceneCamera.measurePan({container,scene,surfaceWidth:viewport.surfaceWidth,surfaceHeight:viewport.surfaceHeight,resolveAsset:sceneMediaUrl}).then(coverage=>{
    if(!coverage||activeMobileViewport!==viewport)return;
    Object.assign(viewport,coverage);configureMobileSceneCamera();
  }):Promise.resolve();
}

const mobileSceneCamera = { pointerId: null, startX: 0, startY: 0, startOffset: 0, offset: 0, minOffset: 0, maxOffset: 0, moved: false, dragging: false, direction: -1, lastFrame: 0, resumeAt: 0, boundaryUntil: 0, frame: 0 };
function setMobileSceneCameraOffset(value) {
  const camera = mobileSceneCamera;
  camera.offset = Math.max(camera.minOffset, Math.min(camera.maxOffset, Number(value) || 0));
  homeElements.hero?.style.setProperty("--scene-camera-x", `${camera.offset.toFixed(2)}px`);
  updateMobileSceneBackdrop();
}
let mobileSceneVisible=true;
// Visitor playback choice is temporary and separate from the author's saved Scene settings.
const mobileScenePanOverrides=new Map();
function mobileScenePanEnabled(){return mobileScenePanOverrides.get(activeWorldEntranceSceneId)??activeMobileViewport?.autoPan;}
function toggleMobileScenePan(){
  mobileScenePanOverrides.set(activeWorldEntranceSceneId,!mobileScenePanEnabled());
  const camera=mobileSceneCamera;
  if(camera.frame)cancelAnimationFrame(camera.frame);
  camera.frame=0;camera.lastFrame=0;camera.resumeAt=performance.now();camera.boundaryUntil=0;
  requestMobileSceneCameraFrame();
}
function sceneTapIsControl(target){
  if(target.closest?.('button,a,input,select,textarea,label,summary,[role="button"],[role="link"],[contenteditable="true"],[data-scene-interaction-enabled="true"]'))return true;
  const node=target.closest?.('.scene-render-object');
  if(!node)return false;
  const scene=activeWorldEntranceScenes.find(item=>item.id===activeWorldEntranceSceneId);
  const object=scene?.objects?.find(item=>item.id===node.dataset.sceneObjectId);
  return !object||(object.type!=='background'&&object.layer!=='background');
}
function updateMobileSceneBackdrop(){
  const hero=homeElements.hero,container=homeElements.worldSceneRender;
  const enabled=Boolean(activeMobileViewport&&hero?.hasAttribute('data-mobile-scene-viewport'));
  const frame=sceneCamera.backgroundFrame({enabled,role:activeBackdropRole,
    viewportWidth:container?.clientWidth,viewportHeight:container?.clientHeight,
    surfaceWidth:activeMobileViewport?.backdropWidth||activeMobileViewport?.surfaceWidth,surfaceHeight:activeMobileViewport?.surfaceHeight,
    offset:mobileSceneCamera.offset,maxOffset:mobileSceneCamera.maxOffset,minOffset:mobileSceneCamera.minOffset,
    parallax:activeMobileViewport?.weatherParallax!==false&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches});
  sceneCamera.applyBackdrop(homeElements.sceneBackground,frame);
}
function canAutoPan(){return Boolean(activeMobileViewport&&mobileScenePanEnabled()&&mobileSceneCamera.maxOffset>mobileSceneCamera.minOffset&&homeElements.hero?.hasAttribute('data-mobile-scene-viewport')&&mobileSceneVisible&&!document.hidden&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches);}
function requestMobileSceneCameraFrame(){if(!mobileSceneCamera.frame&&canAutoPan())mobileSceneCamera.frame=window.requestAnimationFrame(mobileSceneCameraFrame);}
function mobileSceneCameraFrame(time) {
  const camera = mobileSceneCamera;camera.frame=0;
  if(!canAutoPan()){camera.lastFrame=0;return;}
  if (camera.pointerId !== null || time < camera.resumeAt || time < camera.boundaryUntil) { camera.lastFrame = time;requestMobileSceneCameraFrame();return; }
  const elapsed = camera.lastFrame ? Math.min(50, time - camera.lastFrame) / 1000 : 0;
  camera.lastFrame = time;
  const next = camera.offset + camera.direction * activeMobileViewport.speed * elapsed;
  setMobileSceneCameraOffset(next);
  if (camera.direction>0?camera.offset>=camera.maxOffset-.5:camera.offset<=camera.minOffset+.5) { camera.direction *= -1; camera.boundaryUntil = time + 1200; }
  requestMobileSceneCameraFrame();
}
function configureMobileSceneCamera() {
  const hero = homeElements.hero;
  const container = homeElements.worldSceneRender;
  const active = Boolean(hero && container && activeMobileViewport && window.matchMedia("(max-width: 767px) and (pointer: coarse)").matches);
  hero?.toggleAttribute("data-mobile-scene-viewport", active);
  if (!active) { if(mobileSceneCamera.frame)cancelAnimationFrame(mobileSceneCamera.frame);mobileSceneCamera.frame=0;mobileSceneCamera.minOffset = 0; mobileSceneCamera.maxOffset = 0; setMobileSceneCameraOffset(0); return; }
  const range=sceneCamera.panRange(container.clientWidth,activeMobileViewport.surfaceWidth);
  mobileSceneCamera.minOffset = activeMobileViewport.minOffset ?? range.minOffset;
  mobileSceneCamera.maxOffset = activeMobileViewport.maxOffset ?? range.maxOffset;
  setMobileSceneCameraOffset(mobileSceneCamera.maxOffset-activeMobileViewport.initialX*(mobileSceneCamera.maxOffset-mobileSceneCamera.minOffset));
  mobileSceneCamera.direction = activeMobileViewport.initialX >= .5 ? -1 : 1;
  mobileSceneCamera.resumeAt = performance.now() + 2000;
  mobileSceneCamera.lastFrame = 0;
  requestMobileSceneCameraFrame();
}

function enableMobileSceneViewport() {
  const hero = homeElements.hero;
  if (!hero) return;
  if(typeof IntersectionObserver==='function')new IntersectionObserver(entries=>{mobileSceneVisible=entries[0]?.isIntersecting===true;if(!mobileSceneVisible&&mobileSceneCamera.frame){cancelAnimationFrame(mobileSceneCamera.frame);mobileSceneCamera.frame=0;mobileSceneCamera.lastFrame=0;}else requestMobileSceneCameraFrame();}).observe(hero);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mobileSceneCamera.frame){cancelAnimationFrame(mobileSceneCamera.frame);mobileSceneCamera.frame=0;mobileSceneCamera.lastFrame=0;}else requestMobileSceneCameraFrame();});
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>{updateMobileSceneBackdrop();requestMobileSceneCameraFrame();});
  hero.addEventListener("pointerdown", (event) => {
    if (!hero.hasAttribute("data-mobile-scene-viewport") || event.pointerType !== "touch") return;
    const camera = mobileSceneCamera;
    if(event.isPrimary===false){camera.tapEligible=false;return;}
    // Native controls keep their own gestures. Objects still allow horizontal panning,
    // but tapping one must never change camera playback.
    if(event.target.closest?.('button,a,input,select,textarea,label,summary,[role="button"],[role="link"]'))return;
    camera.tapEligible=!sceneTapIsControl(event.target);camera.tapStartedAt=performance.now();
    camera.pointerId = event.pointerId; camera.startX = event.clientX; camera.startY = event.clientY; camera.startOffset = camera.offset; camera.moved = false; camera.dragging = false;
  });
  hero.addEventListener("pointermove", (event) => {
    const camera = mobileSceneCamera;
    if (event.pointerId !== camera.pointerId) return;
    const deltaX = event.clientX - camera.startX;
    const deltaY = event.clientY - camera.startY;
    if (!camera.dragging) {
      if (Math.abs(deltaY) > 7 && Math.abs(deltaY) > Math.abs(deltaX)) { camera.pointerId = null; return; }
      if (Math.abs(deltaX) <= 7 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
      camera.dragging = true; camera.resumeAt = Infinity; hero.classList.add("is-scene-camera-dragging"); hero.setPointerCapture?.(event.pointerId);
    }
    camera.moved = true;
    setMobileSceneCameraOffset(camera.startOffset + deltaX);
  });
  const finish = (event) => {
    const camera = mobileSceneCamera;
    if (event.pointerId !== camera.pointerId) return;
    const tap=event.type==='pointerup'&&camera.tapEligible&&!camera.moved&&performance.now()-camera.tapStartedAt<=500&&Math.hypot(event.clientX-camera.startX,event.clientY-camera.startY)<=7&&Date.now()>=suppressSceneInteractionUntil&&!sceneTapIsControl(event.target);
    if (camera.moved) suppressSceneInteractionUntil = Date.now() + 450;
    camera.pointerId = null; camera.dragging = false; camera.tapEligible=false;camera.resumeAt = performance.now() + 3000; camera.lastFrame = 0; hero.classList.remove("is-scene-camera-dragging");
    if(tap)toggleMobileScenePan();
  };
  hero.addEventListener("pointerup", finish); hero.addEventListener("pointercancel", finish);
}

function enableTouchCameraPeek() {
  const hero = homeElements.hero;
  if (!hero || !window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const peek = { pointerId: null, startX: 0, startY: 0, moved: false, dragging: false };
  const reset = () => {
    peek.pointerId = null;
    peek.dragging = false;
    hero.classList.remove("is-camera-peeking");
    hero.style.setProperty("--scene-peek-x", "0px");
    hero.style.setProperty("--scene-peek-y", "0px");
  };
  hero.addEventListener("pointerdown", (event) => {
    if (hero.hasAttribute("data-mobile-scene-viewport")) return;
    if (event.pointerType !== "touch" || event.isPrimary === false) return;
    peek.pointerId = event.pointerId; peek.startX = event.clientX; peek.startY = event.clientY; peek.moved = false; peek.dragging = false;
  });
  hero.addEventListener("pointermove", (event) => {
    if (hero.hasAttribute("data-mobile-scene-viewport")) return;
    if (event.pointerId !== peek.pointerId) return;
    const deltaX = event.clientX - peek.startX;
    const deltaY = event.clientY - peek.startY;
    if (!peek.dragging) {
      if (Math.abs(deltaY) > 7 && Math.abs(deltaY) > Math.abs(deltaX)) { reset(); return; }
      if (Math.abs(deltaX) <= 7 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
      peek.dragging = true;
      hero.classList.add("is-camera-peeking");
      hero.setPointerCapture?.(event.pointerId);
    }
    peek.moved = true;
    const x = Math.max(-26, Math.min(26, deltaX * .23));
    const y = Math.max(-16, Math.min(16, deltaY * .16));
    hero.style.setProperty("--scene-peek-x", `${x.toFixed(2)}px`);
    hero.style.setProperty("--scene-peek-y", `${y.toFixed(2)}px`);
  });
  const finish = (event) => {
    if (event.pointerId !== peek.pointerId) return;
    if (peek.moved) suppressSceneInteractionUntil = Date.now() + 450;
    reset();
  };
  hero.addEventListener("pointerup", finish);
  hero.addEventListener("pointercancel", finish);
  window.addEventListener("blur", reset);
}
function homeMediaUrl(work) { if (work.thumbnail || work.file) return new URL(`../${work.thumbnail || work.file}`, document.baseURI).href; const youtube = work.externalMedia?.find((item) => item.platform === "youtube")?.url.match(/[?&]v=([A-Za-z0-9_-]{11})/)?.[1]; return youtube ? `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg` : ""; }
function homeCharacterColor(name) {
  const palette = ["#79B8E8", "#FF9B6A", "#8fc590", "#a98cda", "#e5a6bd", "#d2ad55"];
  const hash = [...name].reduce((total, character) => total + character.codePointAt(0), 0);
  return palette[hash % palette.length];
}
function homeWorkDate(work) {
  const value = work.publishDate || work.createDate || work.createdAt || "";
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}
function isVisualHomeWork(work) {
  return Boolean(work && work.type !== "text" && (work.file || (work.externalMedia || []).some((item) => item?.platform === "youtube")));
}
function latestWorks(works) {
  const published = works.filter((work) => work.status === "published" && isVisualHomeWork(work));
  return window.ShiGaiWorkOrder.newestFirst(published).slice(0, 6);
}
function homeCharacterWorks(works, name) { return works.filter((work) => isVisualHomeWork(work) && (work.characters || []).includes(name)); }
function representativeArtwork(works) { const visual = works.filter(isVisualHomeWork); return visual.find((work) => work.type === "image" || work.type === "gif") || visual[0] || null; }
function createHomeMedia(work) {
  const media = document.createElement(work.type === "video" ? "video" : "img");
  media.src = work.type === "video" ? new URL(`../${work.file}`, document.baseURI).href : homeMediaUrl(work);
  media.alt = work.title || work.id;
  if (work.type === "video") {
    if (work.thumbnail) media.poster = new URL(`../${work.thumbnail}`, document.baseURI).href;
    media.autoplay = true; media.muted = true; media.loop = true; media.playsInline = true; media.preload = "metadata"; media.controls = false;
    ["autoplay", "muted", "loop", "playsinline"].forEach((attribute) => media.setAttribute(attribute, ""));
    media.addEventListener("canplay", () => media.play().catch(() => {}), { once: true });
  }
  return media;
}
function renderWorks(works) {
  homeElements.worksGrid.replaceChildren();
  homeElements.worksEmpty.hidden = Boolean(works.length);
  works.forEach((work) => {
    const fragment = homeElements.workTemplate.content.cloneNode(true);
    const card = fragment.querySelector(".home-work-card");
    card.href = reviewUrl("work.html", { id: work.id });
    card.setAttribute("aria-label", `開啟作品 ${work.title || work.id}`);
    fragment.querySelector(".home-work-media").append(createHomeMedia(work));
    const title = fragment.querySelector(".home-work-title");
    if (String(work.title || "").trim()) title.textContent = work.title; else title.remove();
    homeElements.worksGrid.append(fragment);
  });
}
function homeCharacterImageUrl(character) {
  const image = String(character.image || "").trim();
  if (!image) return "";
  if (/^(?:[a-z]+:)?\/\//i.test(image) || image.startsWith("/")) return new URL(image, document.baseURI).href;
  return new URL(`../${image}`, document.baseURI).href;
}

function renderCharacterPlaceholder(container, character) {
  const placeholder = document.createElement("span");
  placeholder.className = "home-character-placeholder";
  placeholder.style.background = homeCharacterColor(character.name || "?");
  placeholder.textContent = [...(character.name || "?")][0];
  placeholder.setAttribute("aria-label", `${character.name} 的角色占位圖`);
  container.append(placeholder);
}

function renderCharacterMedia(container, character, works) {
  const artwork = representativeArtwork(works);
  const sources = [homeCharacterImageUrl(character), artwork ? homeMediaUrl(artwork) : ""].filter(Boolean);
  const renderSource = (index) => {
    if (!sources[index]) {
      renderCharacterPlaceholder(container, character);
      return;
    }
    const image = document.createElement("img");
    image.src = sources[index];
    image.alt = `${character.name} 的角色圖片`;
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => {
      image.remove();
      renderSource(index + 1);
    }, { once: true });
    container.append(image);
  };
  renderSource(0);
}
function renderCharacters(characters, works) {
  const preview = [...characters]
    .sort((first, second) => String(first.name || "").localeCompare(String(second.name || ""), "zh-Hant"))
    .slice(0, 4);
  homeElements.charactersGrid.replaceChildren();
  homeElements.charactersEmpty.hidden = Boolean(preview.length);
  preview.forEach((character) => {
    const fragment = homeElements.characterTemplate.content.cloneNode(true);
    const card = fragment.querySelector(".home-character-card");
    const characterWorks = homeCharacterWorks(works, character.name);
    card.href = reviewUrl("character.html", { id: character.id });
    card.setAttribute("aria-label", `查看 ${character.name} 的角色詳細頁`);
    renderCharacterMedia(fragment.querySelector(".home-character-media"), character, characterWorks);
    fragment.querySelector(".home-character-name").textContent = character.name || "未命名角色";
    fragment.querySelector(".home-character-count").textContent = `${characterWorks.length} 件作品`;
    homeElements.charactersGrid.append(fragment);
  });
}
function reviewText(value) { return String(value || "").trim(); }
function reviewWorkTags(work) {
  const tags = Array.isArray(work.tags) ? work.tags : [work.tags];
  return tags.flatMap((tag) => reviewText(tag).split(/[、,]/)).map((tag) => tag.trim()).filter(Boolean);
}
function reviewStatus(label, type = "ready") {
  const status = document.createElement("span");
  status.className = `content-review-status is-${type}`;
  status.textContent = label;
  return status;
}
function reviewRow(container, label, status, href = "") {
  const row = document.createElement(href ? "a" : "div");
  row.className = "content-review-row";
  if (href) row.href = href;
  const name = document.createElement("span");
  name.textContent = label;
  row.append(name, reviewStatus(status.label, status.type));
  container.append(row);
}
function reviewSection(container, title) {
  const section = document.createElement("section");
  section.className = "content-review-section";
  const heading = document.createElement("h3");
  heading.textContent = title;
  section.append(heading);
  container.append(section);
  return section;
}
function characterReviewState(character, works) {
  const characterWorks = homeCharacterWorks(works, character.name);
  const artwork = representativeArtwork(characterWorks);
  const hasImage = Boolean(reviewText(character.image));
  const hasShortDescription = Boolean(reviewText(character.shortDescription));
  const hasDescription = Boolean(reviewText(character.description));
  return { characterWorks, hasImage, hasShortDescription, hasDescription, fallback: !hasImage && Boolean(artwork), missingImage: !hasImage && !artwork };
}
function workReviewIssues(work) {
  const issues = [];
  if (!reviewText(work.title)) issues.push("title");
  if (!reviewText(work.description)) issues.push("description");
  if (!reviewText(work.category)) issues.push("category");
  if (!(work.characters || []).length) issues.push("character");
  if (!reviewWorkTags(work).length) issues.push("tag");
  return issues;
}
function createReviewPanel() {
  if (!isReviewMode || document.querySelector("[data-content-review]")) return null;
  document.body.classList.add("is-review-mode");
  const panel = document.createElement("aside");
  panel.className = "content-review-panel";
  panel.dataset.contentReview = "";
  panel.setAttribute("aria-label", "Content Review Mode");
  const details = document.createElement("details");
  details.className = "content-review-details";
  if (window.matchMedia("(min-width: 1200px)").matches) details.open = true;
  const summary = document.createElement("summary");
  summary.textContent = "Content Review";
  const content = document.createElement("div");
  content.className = "content-review-content";
  const steps = document.createElement("ol");
  steps.className = "content-review-steps";
  ["開啟 Studio", "編輯 Character 或 Work", "匯出 Website JSON", "回到瀏覽器重新整理", "在 Review Mode 檢查結果"].forEach((step) => {
    const item = document.createElement("li");
    item.textContent = step;
    steps.append(item);
  });
  const controls = document.createElement("div");
  controls.className = "content-review-controls";
  (window.ShiGaiHomeDynamic?.periods || []).forEach((period) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${period.period.charAt(0).toUpperCase()}${period.period.slice(1)}`;
    button.addEventListener("click", () => {
      reviewPreviewDate = new Date();
      reviewPreviewDate.setHours(period.startHour, 0, 0, 0);
      homeHeroComponent.renderDynamicContent(reviewPreviewDate);
    });
    controls.append(button);
  });
  const resetButton = document.createElement("button");
  resetButton.type = "button";
  resetButton.className = "content-review-reset";
  resetButton.textContent = "Use Current Time";
  resetButton.addEventListener("click", () => {
    reviewPreviewDate = null;
    homeHeroComponent.renderDynamicContent();
  });
  controls.append(resetButton);
  const links = document.createElement("nav");
  links.className = "content-review-links";
  links.setAttribute("aria-label", "Review quick navigation");
  [["Home", "index.html"], ["Works", "works.html"], ["Characters", "characters.html"], ["Games", "games.html"], ["作者工作室", "about.html"]].forEach(([label, href]) => {
    const link = document.createElement("a");
    link.textContent = label;
    link.href = reviewUrl(href);
    links.append(link);
  });
  content.append(steps, controls, links);
  details.append(summary, content);
  panel.append(details);
  document.querySelector(".home-main")?.prepend(panel);
  return content;
}
function renderReviewPanel(content, { works, characters, categories, tags, scenes }) {
  if (!content) return;
  const brand = reviewSection(content, "Brand");
  reviewRow(brand, "Logo", { label: "Placeholder", type: "placeholder" });
  reviewRow(brand, "Favicon", { label: document.querySelector('link[rel~="icon"]') ? "Ready" : "Missing", type: document.querySelector('link[rel~="icon"]') ? "ready" : "missing" });
  reviewRow(brand, "Open Graph Image", { label: document.querySelector('meta[property="og:image"]') ? "Ready" : "Missing", type: document.querySelector('meta[property="og:image"]') ? "ready" : "missing" });

  const home = reviewSection(content, "Home");
  const worldEntrance = selectWorldEntranceScene(scenes);
  const hasSceneMedia = Boolean(worldEntrance?.objects?.some((object) => String(object.media?.src || "").trim()));
  reviewRow(home, "World Entrance Scene media", { label: hasSceneMedia ? "Ready" : "Missing", type: hasSceneMedia ? "ready" : "missing" });
  (window.ShiGaiHomeDynamic?.periods || []).forEach((period) => reviewRow(home, `${period.period.charAt(0).toUpperCase()}${period.period.slice(1)} scene`, { label: "Ready", type: "ready" }));
  const aboutText = document.querySelector(".home-about")?.textContent || "";
  const aboutPlaceholder = /替換|暫時|未來/.test(aboutText);
  reviewRow(home, "About copy", { label: aboutPlaceholder ? "Placeholder" : "Ready", type: aboutPlaceholder ? "placeholder" : "ready" });
  reviewRow(home, "Latest Works", { label: works.length ? `${works.length} works` : "Missing", type: works.length ? "ready" : "missing" });
  reviewRow(home, "Character Preview", { label: characters.length ? `${characters.length} characters` : "Missing", type: characters.length ? "ready" : "missing" });

  const charactersSection = reviewSection(content, "Characters");
  characters.forEach((character) => {
    const state = characterReviewState(character, works);
    const missing = !state.hasImage || !state.hasShortDescription;
    const summary = `${character.id} · ${character.name} · Image ${state.hasImage ? "Ready" : state.fallback ? "Fallback" : "Missing"} · Short ${state.hasShortDescription ? "Ready" : "Missing"} · Notes ${state.hasDescription ? "Stored" : "Optional"} · ${state.characterWorks.length} works`;
    reviewRow(charactersSection, summary, { label: state.missingImage ? "Missing" : missing ? state.fallback ? "Fallback" : "Missing" : "Ready", type: state.missingImage ? "missing" : missing ? state.fallback ? "fallback" : "missing" : "ready" }, reviewUrl("character.html", { id: character.id }));
  });

  const worksSection = reviewSection(content, "Works");
  const published = works.filter((work) => work.status === "published");
  const countByType = (type) => published.filter((work) => work.type === type).length;
  const metrics = [["Published", published.length], ["Image", countByType("image")], ["GIF", countByType("gif")], ["Video", countByType("video")], ["Missing title", published.filter((work) => !reviewText(work.title)).length], ["Missing description", published.filter((work) => !reviewText(work.description)).length], ["Missing category", published.filter((work) => !reviewText(work.category)).length], ["Missing character", published.filter((work) => !(work.characters || []).length).length], ["Missing tag", published.filter((work) => !reviewWorkTags(work).length).length]];
  metrics.forEach(([label, value]) => reviewRow(worksSection, label, { label: String(value), type: label.startsWith("Missing") && value ? "missing" : "ready" }));
  published.filter((work) => workReviewIssues(work).length).forEach((work) => reviewRow(worksSection, `${work.id}: ${workReviewIssues(work).join(", ")}`, { label: "Missing", type: "missing" }, reviewUrl("work.html", { id: work.id })));

  const games = reviewSection(content, "Games");
  const data = document.createElement("p");
  data.className = "content-review-data-note";
  data.textContent = `Review reads Website export only: ${categories.length} categories · ${tags.length} tags.`;
  content.append(data);
}
async function loadHome() {
  const reviewContent = createReviewPanel();
  try {
    setHomeLoadingProgress(12, "正在讀取世界設定…");
    const [scenesResponse, settings] = await Promise.all([fetch("../database/website/scenes.json"), window.ShiGaiWebsiteSettings]);
    if (!scenesResponse.ok) throw new Error("Website Scene export could not be loaded.");
    setHomeLoadingProgress(38, "正在建立場景…");
    const scenesData = await scenesResponse.json();
    environmentWeather = await sceneEnvironment.prepareVisitEnvironment((Array.isArray(scenesData)?scenesData:[]).filter(scene=>scene.status==='published'));
    const rendered=renderWorldEntranceScene(scenesData, "");
    if(rendered===false){showNoMatchingHomeScene(settings);}
    else{
      setHomeLoadingProgress(55, "正在接收場景素材…");
      await Promise.all([waitForCriticalSceneMedia(),waitForHomeBackground(),activeMobileCoverage]);
    }
    finishHomeLoading();
    renderWelcomeLogo(settings?.websiteBrand?.welcome);
    startHomeEnvironmentRefresh();
    if (reviewContent) {
      const [worksResponse, charactersResponse, categoriesResponse, tagsResponse] = await Promise.all([
        fetch("../database/website/works.json"), fetch("../database/website/characters.json"),
        fetch("../database/website/categories.json"), fetch("../database/website/tags.json")
      ]);
      const works = worksResponse.ok ? await worksResponse.json() : [];
      const characters = charactersResponse.ok ? await charactersResponse.json() : [];
      const categories = categoriesResponse.ok ? await categoriesResponse.json() : [];
      const tags = tagsResponse.ok ? await tagsResponse.json() : [];
      renderReviewPanel(reviewContent, { works: Array.isArray(works) ? works : [], characters: Array.isArray(characters) ? characters : [], categories: Array.isArray(categories) ? categories : [], tags: Array.isArray(tags) ? tags : [], scenes: Array.isArray(scenesData) ? scenesData : [] });
    }
  } catch (error) { failHomeLoading(); }
}

function renderWelcomeLogo(value) {
  const welcome = value && typeof value === "object" ? value : {};
  if (welcomeShownForVisit || !welcome.enabled || !welcome.asset || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  welcomeShownForVisit = true;
  const overlay = document.createElement("div"); overlay.className = "home-welcome-overlay";
  const interaction = sceneInteraction?.normalize(welcome.interaction);
  const interactive = sceneInteraction?.isActionable(interaction);
  const control = document.createElement(interactive ? "button" : "div"); control.className = "home-welcome-control"; if (control.tagName === "BUTTON") control.type = "button";
  const isIOSWebKit = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const selectedAsset = isIOSWebKit && welcome.fallbackAsset ? welcome.fallbackAsset : welcome.asset;
  const source = new URL(`../${selectedAsset}`, document.baseURI).href;
  const video = /\.(?:webm|mp4)(?:[?#].*)?$/i.test(source);
  const media = document.createElement(video ? "video" : "img"); media.className = "home-welcome-media"; media.src = source; media.alt = "Shi-Gai Welcome";
  const animation = welcome.animation || {};
  if (animation.enabled) {
    media.classList.add("has-welcome-animation");
    media.style.setProperty("--welcome-x", `${Math.max(-100, Math.min(100, Number(animation.x) || 0))}vw`);
    media.style.setProperty("--welcome-y", `${Math.max(-100, Math.min(100, Number(animation.y) || 0))}vh`);
    const scale = Math.max(.1, Math.min(3, Number(animation.scale) || 1));
    media.style.setProperty("--welcome-scale", scale);
    media.style.setProperty("--welcome-scale-x", animation.flipX ? -scale : scale);
    media.style.setProperty("--welcome-animation-duration", `${Math.max(.1, Math.min(120, Number(animation.duration) || 3))}s`);
    media.style.setProperty("--welcome-animation-easing", animation.easing === "linear" ? "linear" : "ease-in-out");
    media.style.animationDirection = animation.mode === "continuous" ? "normal" : "alternate";
  }
  if (video) { media.autoplay = true; media.muted = true; media.playsInline = true; media.loop = true; media.setAttribute("muted", ""); media.setAttribute("playsinline", ""); media.setAttribute("loop", ""); }
  let removed = false;
  let durationTimer = null;
  let fadeTimer = null;
  const remove = () => {
    removed = true;
    window.clearTimeout(durationTimer);
    window.clearTimeout(fadeTimer);
    if (video) media.pause();
    overlay.remove();
    window.dispatchEvent(new CustomEvent("shi-gai:welcome-finished"));
    window.ShiGaiSceneRenderer?.refreshLivingEvents?.(homeElements.worldSceneRender);
    if (removeWelcomeOverlay === remove) removeWelcomeOverlay = null;
  };
  const dismiss = () => {
    if (removed) return;
    removed = true;
    window.clearTimeout(durationTimer);
    overlay.classList.add("is-leaving");
    fadeTimer = window.setTimeout(remove, 420);
  };
  removeWelcomeOverlay = remove;
  if (interactive) control.addEventListener("click", () => {
    dismiss();
    if (interaction.action === "scene") { renderWorldEntranceScene(activeWorldEntranceScenes, interaction.target); return; }
    const originalRoute = sceneInteraction.route(interaction);
  const route = window.ShiGaiRoutes?.href(originalRoute)||originalRoute;
    if (!route) return;
    if (interaction.openMode === "new-tab") window.open(route, "_blank", "noopener"); else window.location.assign(route);
  }, { once: true });
  control.append(media); overlay.append(control);
  const discovery=window.ShiGaiDiscoveryConfig||window.ShiGaiDiscovery.normalize();
  if(discovery.skipWelcome){const skip=document.createElement('button');skip.type='button';skip.className='home-welcome-skip';bindHomeNotice(skip,discovery.skipLabel);skip.addEventListener('click',event=>{event.stopPropagation();dismiss();},{once:true});overlay.append(skip);}
  document.body.append(overlay);
  if (video) { media.addEventListener("error", dismiss, { once: true }); media.play().catch(dismiss); }
  durationTimer = window.setTimeout(dismiss, Math.max(.5, Math.min(30, Number(welcome.duration) || 3)) * 1000);
}

// History restores (including Safari's back-forward cache) do not run loadHome again.
window.addEventListener("pagehide", () => {
  removeWelcomeOverlay?.();
});
window.addEventListener("pageshow", async (event) => {
  if (!event.persisted) return;
  welcomeShownForVisit = false;
  const settings = await window.ShiGaiWebsiteSettings;
  renderWelcomeLogo(settings?.websiteBrand?.welcome);
});

homeHeroComponent.renderDynamicContent();
window.addEventListener("DOMContentLoaded", retainReviewLinks, { once: true });
let lastSceneViewportWidth = window.innerWidth;
window.addEventListener("resize", () => {
  const nextWidth = window.innerWidth;
  const mobileTouchViewport = window.matchMedia("(max-width: 767px) and (pointer: coarse)").matches;
  if (mobileTouchViewport && Math.abs(nextWidth - lastSceneViewportWidth) < 2) return;
  lastSceneViewportWidth = nextWidth;
  if (activeWorldEntranceScenes.length) renderWorldEntranceScene(activeWorldEntranceScenes);
});
window.setInterval(() => {
  if (!reviewPreviewDate) homeHeroComponent.renderDynamicContent();
}, 60 * 1000);
if (homeElements.worldSceneRender) {
  homeElements.worldSceneRender.addEventListener("click", handleWorldSceneInteraction);
  homeElements.worldSceneRender.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleWorldSceneInteraction(event);
    }
  });
}

enableTouchCameraPeek();
enableMobileSceneViewport();
homeElements.loadingRetry?.addEventListener("click", async () => {
  homeElements.loadingRetry.hidden = true;
  homeElements.loading?.classList.remove("has-error");
  if (homeElements.loadingStatus) bindHomeNotice(homeElements.loadingStatus, "正在重試場景素材…");
  if (!homeElements.worldSceneRender?.querySelector(".scene-render-object")) { await loadHome(); return; }
  // Keep the Scene and successful media intact; only retry actual failures.
  for (const media of failedHomeSceneMedia) {
    const source = media.currentSrc || media.getAttribute("src");
    if (!source) continue;
    const retryUrl = new URL(source, document.baseURI);
    retryUrl.searchParams.set("scene_retry", String(Date.now()));
    media.src = retryUrl.href;
    if (media.tagName === "VIDEO") media.load();
  }
  try {
    await Promise.all([waitForCriticalSceneMedia(),waitForHomeBackground(),activeMobileCoverage]);
    finishHomeLoading();
    startHomeEnvironmentRefresh();
    const settings = await window.ShiGaiWebsiteSettings;
    renderWelcomeLogo(settings?.websiteBrand?.welcome);
  } catch (error) { failHomeLoading(); }
});
loadHome();

// Initial reveal commits a prepared snapshot; later updates are transactional and preserve the Scene DOM.
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshHomeEnvironment();});
window.addEventListener('pagehide',stopHomeEnvironmentRefresh);
window.addEventListener('pageshow',event=>{if(event.persisted){startHomeEnvironmentRefresh();refreshHomeEnvironment();}});
