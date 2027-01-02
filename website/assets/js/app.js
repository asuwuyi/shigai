function bindPageNotice(node,value){if(window.ShiGaiLanguage)window.ShiGaiLanguage.bind(node,value);else node.textContent=value;}
// Shi-Gai Works Gallery data reader.
const desktopWorksPerPage = 50;
const mobileWorksPerPage = 24;
const mobileWorksQuery = matchMedia("(max-width: 767px)");
const state = { works: [], characters: [], categories: [], frames: [], filteredWorks: [], page: 1, pageSize: mobileWorksQuery.matches ? mobileWorksPerPage : desktopWorksPerPage, showFirstPage: true, showPreviousPage: true, showPagePicker: true, showNextPage: true, showLastPage: true, copy: { archiveLabel: "SHI-GAI ARCHIVE", menuTitle: "作品瀏覽", navigationLabel: "前往", searchLabel: "尋找作品", searchPlaceholder: "搜尋作品、角色或標籤", allCharacters: "全部角色", allCategories: "全部分類", allYears: "全部年份", clearFilters: "清除篩選", quickPageLabel: "快速換頁", firstPage: "第一頁", previousPage: "← 上一頁", nextPage: "下一頁 →", lastPage: "最後一頁", emptyTitle: "作品正在創作中。", emptyBody: "很快就會有新的故事來這裡報到。", noResultsTitle: "沒有符合條件的作品。", noResultsBody: "試試看不同的搜尋或篩選條件。", errorTitle: "作品資料暫時無法載入。", errorBody: "請確認網站是透過本機或網站伺服器開啟。" } };
const exhibitionWallpapers = ["cocoa-proposal"];
let publishedCorridorScenes = [];
let discoveryConfig = window.ShiGaiDiscovery.normalize(),activeExhibitId='';
let wallDragActive = false, wallDragMoved = false, wallDragStartX = 0, wallDragStartScroll = 0, suppressCardClickUntil = 0;

const elements = {
  wall: document.getElementById("worksWallViewport") || document.querySelector(".works-exhibition-wall"),
  scrollPrev: document.getElementById("worksScrollPrev"),
  scrollNext: document.getElementById("worksScrollNext"),
  grid: document.getElementById("worksGrid"), template: document.getElementById("workCardTemplate"),
  search: document.getElementById("searchInput"), characterFilter: document.getElementById("characterFilter"),
  categoryFilter: document.getElementById("categoryFilter"), yearFilter: document.getElementById("yearFilter"),
  clearFilters: document.getElementById("clearFilters"), browsePanel: document.querySelector(".browse-panel"),
  mobileSearchButton: document.getElementById("mobileSearchButton"), summary: document.getElementById("resultSummary"),
  empty: document.getElementById("emptyState"), error: document.getElementById("loadError")
};
elements.pagination = document.getElementById("worksPagination");
elements.previousPage = document.getElementById("previousPage");
elements.nextPage = document.getElementById("nextPage");
elements.firstPage = document.getElementById("firstPage");
elements.lastPage = document.getElementById("lastPage");
elements.pageSelect = document.getElementById("pageSelect");
elements.pageStatus = document.getElementById("pageStatus");
elements.menuPagination = document.getElementById("worksMenuPagination");
elements.menuPreviousPage = document.getElementById("menuPreviousPage");
elements.menuNextPage = document.getElementById("menuNextPage");
elements.menuPageSelect = document.getElementById("menuPageSelect");
elements.closeMenu = document.getElementById("closeWorksMenu");
elements.corridor = document.getElementById("worksCorridor");
elements.corridorScene = document.getElementById("worksCorridorScene");

function selectExhibitionWallpaper() {
  const selected = "cocoa-proposal";
  // Unified warm cocoa damask wallpaper matching the salon proposal.
  document.body.style.setProperty("--works-wallpaper", `url("../images/wallpapers/salon-wallpaper-${selected}.webp")`);
  document.body.dataset.worksWallpaper = selected;
}

function sceneMediaUrl(source) { return source ? new URL(`../${source}`, document.baseURI).href : ""; }
function corridorInteractionFromNode(node) {
  return window.ShiGaiSceneInteraction?.normalize({
    enabled: node?.dataset.sceneInteractionEnabled === "true", action: node?.dataset.sceneInteractionAction,
    target: node?.dataset.sceneInteractionTarget, cursor: node?.dataset.sceneInteractionCursor,
    openMode: node?.dataset.sceneInteractionOpenMode
  });
}

function renderWorksCorridor(scenes, preferredId = "") {
  publishedCorridorScenes = (Array.isArray(scenes) ? scenes : []).filter((item) => item?.status === "published" && item?.type === "work").sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
  const scene = publishedCorridorScenes.find((item) => item.id === preferredId) || publishedCorridorScenes[0];
  const hasActionable = Boolean(scene && (scene.objects || []).some((obj) => obj.visible !== false && window.ShiGaiSceneInteraction?.isActionable(window.ShiGaiSceneInteraction?.normalize(obj.interaction))));
  if (!scene || !hasActionable || !elements.corridor || !elements.corridorScene || !window.ShiGaiSceneRenderer) {
    if (elements.corridor) elements.corridor.hidden = true;
    return;
  }
  elements.corridor.hidden = false;
  elements.corridor.style.backgroundColor = scene.background?.asset ? (scene.background?.color || "#4b382a") : "transparent";
  elements.corridor.style.backgroundImage = scene.background?.asset ? `url("${sceneMediaUrl(scene.background.asset)}")` : "none";
  elements.corridor.style.backgroundSize = scene.background?.asset ? "cover" : "auto";
  window.ShiGaiSceneRenderer.renderScene({
    container: elements.corridorScene,
    scene,
    layout: matchMedia("(orientation: portrait)").matches ? "portrait" : "landscape",
    fitMode: "cover",
    applyBackground: false,
    resolveMediaSource: (object) => object.media?.src ? sceneMediaUrl(object.media.src) : "",
    objectAttributes: (object) => {
      const interaction = window.ShiGaiSceneInteraction?.normalize(object.interaction);
      const actionable = window.ShiGaiSceneInteraction?.isActionable(interaction);
      return {
        "aria-label": object.name || object.type || "作品展廊物件",
        "data-scene-interaction-enabled": actionable ? "true" : "false",
        "data-scene-interaction-action": interaction.action,
        "data-scene-interaction-target": interaction.target,
        "data-scene-interaction-cursor": interaction.cursor,
        "data-scene-interaction-open-mode": interaction.openMode,
        role: actionable ? "button" : null,
        tabIndex: actionable ? 0 : null
      };
    }
  });
  window.ShiGaiSceneEnvironment.bindBackground({stableVisit:true,container:elements.corridor,scene,onAttribution:config=>window.ShiGaiWeatherAttribution.set('works-corridor',config),resolveAsset:sceneMediaUrl});
}

function handleCorridorInteraction(event) {
  const node = event.target.closest?.("[data-scene-interaction-enabled='true']");
  if (!node || !elements.corridorScene?.contains(node)) return;
  const interaction = corridorInteractionFromNode(node);
  if (!window.ShiGaiSceneInteraction?.isActionable(interaction)) return;
  event.preventDefault();
  if (interaction.action === "previous-page") { goToPage(state.page - 1); return; }
  if (interaction.action === "next-page") { goToPage(state.page + 1); return; }
  if (interaction.action === "scene") {
    renderWorksCorridor(publishedCorridorScenes, interaction.target);
    return;
  }
  const originalRoute = window.ShiGaiSceneInteraction.route(interaction);
  const route = window.ShiGaiRoutes?.href(originalRoute)||originalRoute;
  if (!route) return;
  if (interaction.openMode === "new-tab") {
    const opened = window.open(route, "_blank");
    if (opened) opened.opener = null;
  } else window.location.assign(route);
}

function splitTags(tags) {
  return (tags || []).flatMap((tag) => String(tag).split(/[、，,]/).map((item) => item.trim()).filter(Boolean));
}

function youtubeVideoId(work) {
  const source = work.externalMedia?.find((item) => item.platform === "youtube")?.url;
  if (!source) return "";
  try {
    const url = new URL(source);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const id = host === "youtu.be"
      ? url.pathname.split("/").filter(Boolean)[0]
      : url.searchParams.get("v") || (url.pathname.match(/^\/(?:shorts|embed)\/([^/?#]+)/) || [])[1];
    return /^[A-Za-z0-9_-]{11}$/.test(id || "") ? id : "";
  } catch { return ""; }
}

function videoFallbackPoster(work) {
  const raw = String(work.title || work.id || "影片作品").slice(0, 14);
  const label = raw.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  return "data:image/svg+xml," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">` +
    `<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#faf1dc"/><stop offset="1" stop-color="#ebd9b7"/></linearGradient></defs>` +
    `<rect width="320" height="320" fill="url(#bg)"/>` +
    `<rect x="22" y="22" width="276" height="276" rx="14" fill="none" stroke="#c59c62" stroke-width="2" stroke-dasharray="6 5" opacity=".75"/>` +
    `<circle cx="160" cy="138" r="44" fill="#fffdf6" stroke="#8f6530" stroke-width="3.5"/>` +
    `<polygon points="148,118 184,138 148,158" fill="#8f6530"/>` +
    `<text x="160" y="222" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="#5a3f2b">${label}</text>` +
    `<text x="160" y="252" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="600" fill="#8c6d4f">點擊開啟影片</text>` +
    `</svg>`
  );
}

function mediaUrl(work) {
  if (work.thumbnail || work.file) return new URL(`../${work.thumbnail || work.file}`, document.baseURI).href;
  const youtube = youtubeVideoId(work);
  return youtube ? `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg` : videoFallbackPoster(work);
}

function characterColor(name) {
  const palette = ["#79B8E8", "#FF9B6A", "#8fc590", "#a98cda", "#e5a6bd", "#d2ad55"];
  const hash = [...name].reduce((total, character) => total + character.codePointAt(0), 0);
  return palette[hash % palette.length];
}

function renderCharacters(container, characters) {
  container.replaceChildren();
  (characters || []).forEach((name) => {
    const chip = document.createElement("span");
    chip.className = "character-chip";
    const symbol = document.createElement("span");
    symbol.className = "character-symbol";
    symbol.style.background = characterColor(name);
    symbol.textContent = [...name][0] || "•";
    symbol.setAttribute("aria-hidden", "true");
    chip.append(symbol, document.createTextNode(name));
    container.append(chip);
  });
}

function createMedia(work, eager = false) {
  const usePoster = work.type === "video" && work.thumbnail;
  const media = document.createElement(work.type === "video" && !usePoster ? "video" : "img");
  media.src = media.tagName === "VIDEO" ? new URL(`../${work.file}`, document.baseURI).href : mediaUrl(work);
  media.alt = work.title || work.id;
  if (media.tagName === "IMG") {
    media.loading = eager ? "eager" : "lazy";
    media.decoding = "async";
    const ytId = !work.thumbnail && !work.file ? youtubeVideoId(work) : "";
    if (ytId) {
      let stage = 0;
      const tryNext = () => {
        if (stage === 0) { stage = 1; media.src = `https://i.ytimg.com/vi/${ytId}/mqdefault.jpg`; }
        else if (stage === 1) { stage = 2; media.src = videoFallbackPoster(work); }
      };
      media.addEventListener("error", tryNext);
      media.addEventListener("load", () => {
        // YouTube returns a 120x90 gray "[...]" placeholder when a video thumbnail is unavailable.
        if (stage < 2 && media.naturalWidth === 120 && media.naturalHeight === 90) tryNext();
      });
    }
  }
  if (media.tagName === "VIDEO") {
    media.muted = true;
    media.playsInline = true;
    media.preload = "metadata";
    media.controls = false;
    ["muted", "playsinline"].forEach((attribute) => media.setAttribute(attribute, ""));
  }
  return media;
}

function setOptions(select, values, placeholder) {
  const currentValue = select.value;
  select.replaceChildren(new Option(placeholder, ""));
  values.forEach((value) => select.add(new Option(value, value)));
  select.value = values.includes(currentValue) ? currentValue : "";
}

function renderFilters() {
  const years = [...new Set(state.works.map((work) => (work.publishDate || work.createDate || "").slice(0, 4)).filter(Boolean))].sort((a, b) => b.localeCompare(a));
  setOptions(elements.characterFilter, state.characters.map((character) => character.name).filter(Boolean), state.copy.allCharacters);
  setOptions(elements.categoryFilter, state.categories, state.copy.allCategories);
  setOptions(elements.yearFilter, years, state.copy.allYears);
}

function applyWorksCopy() {
  const copy = state.copy;
  document.querySelector(".works-menu-header span").textContent = copy.archiveLabel;
  document.querySelector(".works-menu-header strong").textContent = copy.menuTitle;
  document.querySelector('[data-browse-label="search"]').textContent = copy.searchLabel;
  document.querySelector('[data-browse-label="pages"]').textContent = copy.quickPageLabel;
  elements.mobileSearchButton.textContent = copy.searchLabel;
  elements.mobileSearchButton.setAttribute("aria-label", copy.searchLabel);
  elements.search.placeholder = copy.searchPlaceholder;
  elements.clearFilters.textContent = copy.clearFilters;
  elements.firstPage.textContent = copy.firstPage; elements.previousPage.textContent = copy.previousPage;
  elements.nextPage.textContent = copy.nextPage; elements.lastPage.textContent = copy.lastPage;
  bindPageNotice(elements.empty.querySelector("h2"), copy.emptyTitle); bindPageNotice(elements.empty.querySelector("p"), copy.emptyBody);
  bindPageNotice(elements.error.querySelector("h2"), copy.errorTitle); bindPageNotice(elements.error.querySelector("p"), copy.errorBody);
}

function restoreFilters() {
  const query = new URLSearchParams(window.location.search);
  activeExhibitId = discoveryConfig.collections.some(c=>c.enabled&&c.id===query.get("exhibit"))?query.get("exhibit"):"";
  elements.search.value = query.get("q") || "";
  elements.characterFilter.value = query.get("character") || "";
  elements.categoryFilter.value = query.get("category") || "";
  elements.yearFilter.value = query.get("year") || "";
  state.page = Math.max(1, Number.parseInt(query.get("page") || "1", 10) || 1);
}

function galleryQuery() {
  const query = new URLSearchParams();
  if(activeExhibitId)query.set("exhibit",activeExhibitId);
  if (elements.search.value.trim()) query.set("q", elements.search.value.trim());
  if (elements.characterFilter.value) query.set("character", elements.characterFilter.value);
  if (elements.categoryFilter.value) query.set("category", elements.categoryFilter.value);
  if (elements.yearFilter.value) query.set("year", elements.yearFilter.value);
  if (state.page > 1) query.set("page", String(state.page));
  if (new URLSearchParams(window.location.search).get("review") === "1") query.set("review", "1");
  return query;
}

function worksPageUrl(query){const href=`works.html${query.toString()?"?"+query:""}`;return window.ShiGaiRoutes?.href(href)||href;}

function currentWorksPerPage() { return mobileWorksQuery.matches ? mobileWorksPerPage : desktopWorksPerPage; }
function closeWorksMenu() {
  if (elements.browsePanel.contains(document.activeElement)) document.activeElement.blur();
  elements.browsePanel.classList.remove("is-open");
  elements.mobileSearchButton.setAttribute("aria-expanded", "false");
}

function detailUrl(work) {
  const query = galleryQuery();
  query.set("pageSize", String(state.pageSize));
  query.set("id", work.id);
  const href=`work.html?${query.toString()}`;return window.ShiGaiRoutes?.href(href)||href;
}

function workGallerySize(work) {
  const hash = [...String(work.id || "")].reduce((total, character) => ((total * 31) + character.codePointAt(0)) >>> 0, 0);
  return hash % 5 === 0 ? "wide" : "standard";
}

function workFrameNumber(work) {
  const selected = String(work.frame?.id || "");
  if (/^salon-(?:0[1-9]|1[0-4])$/.test(selected)) return Number(selected.slice(-2));
  const hash = [...String(work.id || work.title || "")].reduce((total, character) => ((total * 33) + character.codePointAt(0)) >>> 0, 5381);
  return (hash % 12) + 1;
}
function customFrame(work) { return state.frames.find((frame) => frame.id === work.frame?.id) || null; }

function applyWorkFrame(container, work, slotFrame = "p-gold-02") {
  const frame = work.frame || {};
  const custom = customFrame(work);
  const selected = String(frame.id || "");
  if (frame.id === "none") container.dataset.frame = "none";
  else if (custom) container.dataset.frame = "custom";
  else if (selected === "salon-13" || selected === "salon-14") container.dataset.frame = selected.slice(-2);
  else container.dataset.frame = slotFrame;
  if (custom) {
    container.dataset.frameShape = custom.shape;
    container.style.setProperty("--salon-frame", `url("${new URL(`../${custom.asset}`, document.baseURI).href}")`);
    container.style.setProperty("--custom-frame-opening-inset", `${Math.round(Number(custom.openingInset || .12) * 100)}%`);
    container.style.setProperty("--custom-frame-ratio", String(Number(custom.ratio) || 1));
  } else container.removeAttribute("data-frame-shape");
  container.style.setProperty("--work-frame-fit", frame.fit === "contain" ? "contain" : "cover");
  container.style.setProperty("--work-frame-scale", String(Number.isFinite(Number(frame.scale)) ? Number(frame.scale) : 1));
  container.style.setProperty("--work-frame-x", `${Number.isFinite(Number(frame.positionX)) ? Number(frame.positionX) : 50}%`);
  container.style.setProperty("--work-frame-y", `${Number.isFinite(Number(frame.positionY)) ? Number(frame.positionY) : 50}%`);
}

// Curated Museum Salon Bays matching 03-works-salon.jpg rhythm & density
const DESKTOP_SALON_BAYS = [
  // Bay 0: 3-tier ornate salon stack
  { widthRatio: 0.305, slots: [
    { x: 0.02, y: 0.00, w: 0.96, h: 0.355, frame: "p-gold-05" },
    { x: 0.05, y: 0.38, w: 0.90, h: 0.345, frame: "p-gold-02" },
    { x: 0.08, y: 0.75, w: 0.84, h: 0.250, frame: "p-wood-08" }
  ]},
  // Bay 1: Ornate oval top + medium gold + twin small frames bottom
  { widthRatio: 0.325, slots: [
    { x: 0.14, y: 0.00, w: 0.72, h: 0.335, frame: "p-oval-14", oval: true },
    { x: 0.02, y: 0.36, w: 0.96, h: 0.345, frame: "p-gold-05" },
    { x: 0.00, y: 0.73, w: 0.47, h: 0.270, frame: "p-gold-06" },
    { x: 0.53, y: 0.73, w: 0.47, h: 0.270, frame: "p-wood-08" }
  ]},
  // Bay 2: Hero centerpiece portrait + wide landscape below
  { widthRatio: 0.355, slots: [
    { x: 0.03, y: 0.02, w: 0.94, h: 0.545, frame: "p-gold-02" },
    { x: 0.00, y: 0.59, w: 1.00, h: 0.410, frame: "p-gold-05" }
  ]},
  // Bay 3: Slim wood top + ornate gold mid + small oval & square bottom
  { widthRatio: 0.315, slots: [
    { x: 0.12, y: 0.01, w: 0.76, h: 0.305, frame: "p-wood-08" },
    { x: 0.04, y: 0.34, w: 0.92, h: 0.375, frame: "p-gold-02" },
    { x: 0.00, y: 0.74, w: 0.46, h: 0.260, frame: "p-oval-14", oval: true },
    { x: 0.52, y: 0.74, w: 0.48, h: 0.260, frame: "p-gold-06" }
  ]},
  // Bay 4: Wide landscape top + gold oval mid + square bottom
  { widthRatio: 0.345, slots: [
    { x: 0.00, y: 0.00, w: 1.00, h: 0.315, frame: "p-gold-05" },
    { x: 0.14, y: 0.34, w: 0.72, h: 0.315, frame: "p-oval-14", oval: true },
    { x: 0.05, y: 0.68, w: 0.90, h: 0.320, frame: "p-gold-06" }
  ]}
];

const MOBILE_SALON_BAYS = [
  { widthRatio: 0.295, slots: [
    { x: 0.02, y: 0.00, w: 0.96, h: 0.34, frame: "p-gold-02" },
    { x: 0.06, y: 0.365, w: 0.88, h: 0.31, frame: "p-wood-08" },
    { x: 0.02, y: 0.70, w: 0.96, h: 0.30, frame: "p-gold-05" }
  ]},
  { widthRatio: 0.295, slots: [
    { x: 0.12, y: 0.00, w: 0.76, h: 0.31, frame: "p-oval-14", oval: true },
    { x: 0.00, y: 0.335, w: 1.00, h: 0.35, frame: "p-gold-05" },
    { x: 0.04, y: 0.71, w: 0.92, h: 0.29, frame: "p-gold-06" }
  ]},
  { widthRatio: 0.305, slots: [
    { x: 0.00, y: 0.01, w: 1.00, h: 0.45, frame: "p-gold-02" },
    { x: 0.04, y: 0.485, w: 0.92, h: 0.25, frame: "p-gold-06" },
    { x: 0.12, y: 0.76, w: 0.76, h: 0.24, frame: "p-oval-14", oval: true }
  ]}
];

function updateWallScrollArrows() {
  const wall = elements.wall;
  if (!wall || !elements.scrollPrev || !elements.scrollNext) return;
  const maxScroll = Math.max(0, wall.scrollWidth - wall.clientWidth);
  const scrollable = maxScroll > 16;
  elements.scrollPrev.hidden = !scrollable;
  elements.scrollNext.hidden = !scrollable;
  if (!scrollable) return;
  elements.scrollPrev.disabled = wall.scrollLeft <= 6;
  elements.scrollNext.disabled = wall.scrollLeft >= maxScroll - 6;
}

function layoutWorkCard() {}

function layoutWorkGallery() {
  const wall = elements.wall;
  const grid = elements.grid;
  const cards = [...grid.querySelectorAll(".work-card")];
  if (!cards.length) {
    grid.style.setProperty("--wall-track-w", "100%");
    updateWallScrollArrows();
    return;
  }
  const isMobile = mobileWorksQuery.matches;
  const wallStyle = wall ? getComputedStyle(wall) : null;
  const padY = wallStyle ? (parseFloat(wallStyle.paddingTop) || 0) + (parseFloat(wallStyle.paddingBottom) || 0) : 84;
  const wallH = Math.max(360, (wall?.clientHeight || window.innerHeight - 90) - padY);
  const bays = isMobile ? MOBILE_SALON_BAYS : DESKTOP_SALON_BAYS;
  const bayGap = isMobile ? 12 : 18;
  let cursorX = 0;
  let idx = 0;
  let bayIndex = 0;

  while (idx < cards.length) {
    const bay = bays[bayIndex % bays.length];
    const bayW = Math.round(Math.max(isMobile ? 156 : 196, Math.min(isMobile ? 210 : 280, wallH * bay.widthRatio)));
    for (const slot of bay.slots) {
      if (idx >= cards.length) break;
      const card = cards[idx++];
      const slotW = Math.round(bayW * slot.w);
      const slotH = Math.round(wallH * slot.h);
      let finalW = slotW;
      let finalH = slotH;
      const isOval = slot.oval && card.dataset.frame === "p-oval-14";
      if (isOval) {
        // Keep carved oval true to 2:3 vertical oval proportion inside its slot
        const targetW = Math.round(slotH * 0.69);
        if (targetW <= slotW) { finalW = targetW; }
        else { finalH = Math.round(slotW / 0.69); }
      }
      const x = Math.round(cursorX + bayW * slot.x + (slotW - finalW) / 2);
      const y = Math.round(wallH * slot.y + (slotH - finalH) / 2);
      const minSide = Math.min(finalW, finalH);
      const frameW = Math.round(Math.max(12, Math.min(26, minSide * 0.115)));
      const matW = Math.round(Math.max(3, Math.min(8, minSide * 0.032)));
      card.style.setProperty("--card-x", `${x}px`);
      card.style.setProperty("--card-y", `${y}px`);
      card.style.setProperty("--card-w", `${finalW}px`);
      card.style.setProperty("--card-h", `${finalH}px`);
      card.style.setProperty("--card-frame-w", `${frameW}px`);
      card.style.setProperty("--card-mat-w", `${matW}px`);
    }
    cursorX += bayW + bayGap;
    bayIndex++;
  }
  const totalW = Math.max(0, cursorX - bayGap);
  grid.style.setProperty("--wall-track-w", `${totalW}px`);
  updateWallScrollArrows();
}

function getFilteredWorks() {
  const keyword = elements.search.value.trim().toLocaleLowerCase();
  const collection=discoveryConfig.collections.find(c=>c.id===activeExhibitId&&c.enabled);
  const pool=collection?window.ShiGaiDiscovery.select(collection,state.works):state.works;
  const filtered=pool.filter((work) => {
    const searchable = [work.id, work.title, work.description, work.category, ...(work.characters || []), ...splitTags(work.tags), work.series].filter(Boolean).join(" ").toLocaleLowerCase();
    const date = work.publishDate || work.createDate || "";
    return (!keyword || searchable.includes(keyword))
      && (!elements.characterFilter.value || (work.characters || []).includes(elements.characterFilter.value))
      && (!elements.categoryFilter.value || work.category === elements.categoryFilter.value)
      && (!elements.yearFilter.value || date.startsWith(elements.yearFilter.value));
  });return collection?.mode==="manual"?filtered:window.ShiGaiWorkOrder.newestFirst(filtered);
}

function syncPagination(pageCount) {
  elements.pagination.hidden = pageCount <= 1 || ![state.showFirstPage, state.showPreviousPage, state.showPagePicker, state.showNextPage, state.showLastPage].some(Boolean);
  elements.menuPagination.hidden = pageCount <= 1 || ![state.showPreviousPage, state.showPagePicker, state.showNextPage].some(Boolean);
  elements.previousPage.hidden = !state.showPreviousPage;
  elements.nextPage.hidden = !state.showNextPage;
  elements.firstPage.hidden = !state.showFirstPage;
  elements.pageSelect.closest("label").hidden = !state.showPagePicker;
  elements.lastPage.hidden = !state.showLastPage;
  elements.menuPreviousPage.hidden = !state.showPreviousPage;
  elements.menuPageSelect.closest("label").hidden = !state.showPagePicker;
  elements.menuNextPage.hidden = !state.showNextPage;
  elements.previousPage.disabled = state.page <= 1;
  elements.nextPage.disabled = state.page >= pageCount;
  elements.firstPage.disabled = state.page <= 1;
  elements.lastPage.disabled = state.page >= pageCount;
  elements.menuPreviousPage.disabled = state.page <= 1;
  elements.menuNextPage.disabled = state.page >= pageCount;
  const pageOptionsChanged = elements.pageSelect.options.length !== pageCount;
  if (pageOptionsChanged) {
    elements.pageSelect.replaceChildren(...Array.from({ length: pageCount }, (_, index) => new Option(`第 ${index + 1} 頁`, String(index + 1))));
  }
  if (elements.menuPageSelect.options.length !== pageCount) {
    elements.menuPageSelect.replaceChildren(...Array.from({ length: pageCount }, (_, index) => new Option(`第 ${index + 1} 頁`, String(index + 1))));
  }
  elements.previousPage.textContent = "←";
  elements.previousPage.setAttribute("aria-label", "上一頁");
  elements.nextPage.textContent = "→";
  elements.nextPage.setAttribute("aria-label", "下一頁");
  elements.pageSelect.value = String(state.page);
  elements.menuPageSelect.value = String(state.page);
  elements.pageSelect.setAttribute("aria-label", `選擇作品頁碼，目前第 ${state.page} 頁，共 ${pageCount} 頁`);
  elements.menuPageSelect.setAttribute("aria-label", `快速選擇作品頁碼，目前第 ${state.page} 頁，共 ${pageCount} 頁`);
  elements.pageStatus.textContent = `${state.page}／${pageCount}`;
}

function renderWorks() {
  const query=galleryQuery();history.replaceState(null,"",worksPageUrl(query));
  state.filteredWorks = getFilteredWorks();
  const pageSize = currentWorksPerPage();
  if (pageSize !== state.pageSize) {
    const previousStart = (state.page - 1) * state.pageSize;
    state.page = Math.floor(previousStart / pageSize) + 1;
    state.pageSize = pageSize;
  }
  const pageCount = Math.max(1, Math.ceil(state.filteredWorks.length / pageSize));
  state.page = Math.min(Math.max(1, state.page), pageCount);
  const pageStart = (state.page - 1) * pageSize;
  const visibleWorks = state.filteredWorks.slice(pageStart, pageStart + pageSize);
  elements.grid.replaceChildren();
  elements.empty.hidden = Boolean(state.works.length) && Boolean(state.filteredWorks.length);
  elements.summary.textContent = state.works.length && state.filteredWorks.length ? `顯示 ${pageStart + 1}–${pageStart + visibleWorks.length}／${state.filteredWorks.length} 件作品` : "";
  syncPagination(pageCount);
  if (state.works.length && !state.filteredWorks.length) {
    elements.empty.hidden = false;
    bindPageNotice(elements.empty.querySelector("h2"), state.copy.noResultsTitle);
    bindPageNotice(elements.empty.querySelector("p"), state.copy.noResultsBody);
  }
  const slotFrames = [];
  const activeBays = mobileWorksQuery.matches ? MOBILE_SALON_BAYS : DESKTOP_SALON_BAYS;
  for (let bi = 0; slotFrames.length < visibleWorks.length; bi++) {
    for (const s of activeBays[bi % activeBays.length].slots) slotFrames.push(s.frame);
  }
  visibleWorks.forEach((work, index) => {
    const fragment = elements.template.content.cloneNode(true);
    const card = fragment.querySelector(".work-card");
    applyWorkFrame(card, work, slotFrames[index] || "p-gold-02");
    const button = fragment.querySelector(".work-card-button");
    const openWork = (event) => {
      if (Date.now() < suppressCardClickUntil) { event.preventDefault(); return; }
      window.ShiGaiAnalytics?.track("select_work", { work_id: work.id, work_type: work.type || "unknown" });
      window.location.href = detailUrl(work);
    };
    button.setAttribute("aria-label", `開啟作品 ${work.title || work.id}`);
    const mediaContainer = fragment.querySelector(".work-media");
    const media = createMedia(work, index < 18);
    const frameOpening = document.createElement("div");
    frameOpening.className = "work-frame-opening";
    frameOpening.append(media);
    mediaContainer.append(frameOpening);
    const syncMediaRatio = () => updateWallScrollArrows();
    media.addEventListener(media.tagName === "VIDEO" ? "loadedmetadata" : "load", syncMediaRatio, { once: true });
    if (media.tagName === "IMG" && media.complete) syncMediaRatio();
    if (["gif", "video"].includes(work.type)) {
      const type = document.createElement("span");
      type.className = "work-media-type";
      type.textContent = work.type === "video" ? "▶" : "GIF";
      type.setAttribute("aria-hidden", "true");
      mediaContainer.append(type);
    }
    const title = fragment.querySelector(".work-title");
    if (String(work.title || "").trim()) title.textContent = work.title; else title.remove();
    renderCharacters(fragment.querySelector(".character-list"), work.characters);
    button.addEventListener("click", openWork);
    elements.grid.append(fragment);
  });
  requestAnimationFrame(layoutWorkGallery);
}

function renderSkeletons() {
  elements.grid.replaceChildren(...Array.from({ length: 8 }, () => {
    const card = document.createElement("div");
    card.className = "skeleton-card";
    card.setAttribute("aria-hidden", "true");
    return card;
  }));
}

async function loadWebsiteData() {
  try {
    const optional=async name=>{try{const r=await fetch('../database/website/'+name+'.json',{priority:'low'});return r.ok?await r.json():[];}catch{return [];}};
    const optionalScenes=optional('scenes');
    const settingsReady=Promise.resolve(window.ShiGaiWebsiteSettings).then(settings=>{state.copy={...state.copy,...(settings?.websiteBrand?.works||{})};applyWorksCopy();return settings;});
    const [worksResponse,framesResponse,settings]=await Promise.all([fetch('../database/website/works.json'),fetch('../database/website/frames.json'),settingsReady]);
    if(!worksResponse.ok)throw Error('Website export data could not be loaded.');
    const [works,frames]=await Promise.all([worksResponse.json(),framesResponse.ok?framesResponse.json():[]]);
    const isVisualWork=w=>Boolean(w&&w.type!=='text'&&(w.file||(w.externalMedia||[]).some(item=>item?.platform==='youtube')));
    state.works=Array.isArray(works)?works.filter(isVisualWork):[];state.frames=Array.isArray(frames)?frames:[];
    state.characters=[...new Set(state.works.flatMap(w=>w.characters||[]))].map(name=>({name}));state.categories=[...new Set(state.works.map(w=>w.category).filter(Boolean))];
    let scenes=[];discoveryConfig=window.ShiGaiDiscovery.normalize(settings?.websiteBrand?.discovery);
    const controls = settings?.websiteBrand?.controls || {};
    window.ShiGaiVisualText?.apply(document.querySelector(".works-menu-header strong"), state.copy.menuTitle, settings?.websiteBrand?.visualTitles?.works);
    const legacyPagination = settings?.websiteBrand?.works?.showSystemPagination !== false;
    function applyCorridorControls(scenes) {
    const publishedWorkActions = new Set((Array.isArray(scenes) ? scenes : []).filter((scene) => scene?.status === "published" && scene?.type === "work").flatMap((scene) => (scene.objects || []).filter((object) => object.visible !== false && window.ShiGaiSceneInteraction?.isActionable(object.interaction)).map((object) => object.interaction.action)));
    const previousRequested = controls.worksPreviousPage !== false && controls.worksPagination !== false && legacyPagination;
    const nextRequested = controls.worksNextPage !== false && controls.worksPagination !== false && legacyPagination;
    state.showFirstPage = controls.worksFirstPage !== false;
    state.showPreviousPage = previousRequested || !publishedWorkActions.has("previous-page");
    state.showPagePicker = controls.worksPagePicker !== false;
    state.showNextPage = nextRequested || !publishedWorkActions.has("next-page");
    state.showLastPage = controls.worksLastPage !== false;
    }
    applyCorridorControls(scenes);
    renderFilters();
    restoreFilters();
    renderWorks();
    window.ShiGaiDiscoveryUI.mountCollections({settings:discoveryConfig,works:state.works,selected:activeExhibitId,onSelect:id=>{activeExhibitId=id;elements.search.value='';elements.characterFilter.value='';elements.categoryFilter.value='';elements.yearFilter.value='';state.page=1;renderWorks();}});
    optionalScenes.then(value=>{scenes=Array.isArray(value)?value:[];renderWorksCorridor(scenes);applyCorridorControls(scenes);syncPagination(Math.max(1,Math.ceil(state.filteredWorks.length/state.pageSize)));}).catch(()=>{});
  } catch (error) {
    elements.grid.replaceChildren();
    elements.summary.textContent = "";
    elements.error.hidden = false;
  }
}

function resetPageAndRender() { state.page = 1; renderWorks(); }
function goToPage(nextPage) {
  const pageCount = Math.max(1, Math.ceil(state.filteredWorks.length / state.pageSize));
  state.page = Math.min(pageCount, Math.max(1, nextPage));
  const query = galleryQuery();
  history.replaceState(null, "", worksPageUrl(query));
  renderWorks();
  elements.wall?.scrollTo({ left: 0, behavior: "smooth" });
}

function scrollWorksWall(direction) {
  const wall = elements.wall;
  if (!wall) return;
  const distance = Math.max(260, Math.round(wall.clientWidth * 0.72));
  wall.scrollBy({ left: direction * distance, behavior: "smooth" });
}

if (elements.wall) {
  elements.wall.addEventListener("wheel", (event) => {
    if (elements.browsePanel.classList.contains("is-open") || document.querySelector("dialog[open]")) return;
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX) && Math.abs(event.deltaY) > 0) {
      event.preventDefault();
      elements.wall.scrollLeft += event.deltaY * 1.15;
    }
  }, { passive: false });
  elements.wall.addEventListener("mousemove", (event) => {
    const edge = 96;
    elements.scrollPrev?.classList.toggle("is-visible", event.clientX < edge);
    elements.scrollNext?.classList.toggle("is-visible", event.clientX > window.innerWidth - edge);
  });
  elements.wall.addEventListener("mouseleave", () => {
    elements.scrollPrev?.classList.remove("is-visible");
    elements.scrollNext?.classList.remove("is-visible");
  });
  elements.wall.addEventListener("scroll", updateWallScrollArrows, { passive: true });
  elements.wall.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if (event.target.closest("button:not(.work-card-button), select, input, a")) return;
    wallDragActive = true;
    wallDragMoved = false;
    wallDragStartX = event.clientX;
    wallDragStartScroll = elements.wall.scrollLeft;
    elements.wall.classList.add("is-dragging");
  });
  window.addEventListener("pointermove", (event) => {
    if (!wallDragActive || !elements.wall) return;
    const dx = event.clientX - wallDragStartX;
    if (Math.abs(dx) > 6) wallDragMoved = true;
    if (wallDragMoved) elements.wall.scrollLeft = wallDragStartScroll - dx;
  });
  const endWallDrag = () => {
    if (!wallDragActive) return;
    wallDragActive = false;
    elements.wall?.classList.remove("is-dragging");
    if (wallDragMoved) suppressCardClickUntil = Date.now() + 220;
    wallDragMoved = false;
  };
  window.addEventListener("pointerup", endWallDrag);
  window.addEventListener("pointercancel", endWallDrag);
}
elements.scrollPrev?.addEventListener("click", () => scrollWorksWall(-1));
elements.scrollNext?.addEventListener("click", () => scrollWorksWall(1));
window.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  if (document.activeElement?.closest("input, textarea, select, dialog")) return;
  if (elements.browsePanel.classList.contains("is-open")) return;
  if (event.key === "ArrowLeft") { event.preventDefault(); scrollWorksWall(-1); }
  else if (event.key === "ArrowRight") { event.preventDefault(); scrollWorksWall(1); }
});

elements.search.addEventListener("input", resetPageAndRender);
elements.search.addEventListener("keydown", (event) => {
  if (event.key === "Escape") { elements.search.value = ""; resetPageAndRender(); elements.search.blur(); }
});
[elements.characterFilter, elements.categoryFilter, elements.yearFilter].forEach((filter) => filter.addEventListener("change", resetPageAndRender));
elements.clearFilters.addEventListener("click", () => {
  elements.search.value = "";
  elements.characterFilter.value = "";
  elements.categoryFilter.value = "";
  elements.yearFilter.value = "";
  resetPageAndRender();
});
elements.previousPage.addEventListener("click", () => goToPage(state.page - 1));
elements.nextPage.addEventListener("click", () => goToPage(state.page + 1));
elements.firstPage.addEventListener("click", () => goToPage(1));
elements.lastPage.addEventListener("click", () => goToPage(Math.max(1, Math.ceil(state.filteredWorks.length / state.pageSize))));
elements.pageSelect.addEventListener("change", () => goToPage(Number(elements.pageSelect.value)));
elements.menuPreviousPage.addEventListener("click", () => { goToPage(state.page - 1); closeWorksMenu(); });
elements.menuNextPage.addEventListener("click", () => { goToPage(state.page + 1); closeWorksMenu(); });
elements.menuPageSelect.addEventListener("change", () => { goToPage(Number(elements.menuPageSelect.value)); closeWorksMenu(); });
elements.mobileSearchButton.addEventListener("click", () => {
  document.querySelector('.site-menu-toggle[aria-expanded="true"]')?.click();
  const isOpen = elements.browsePanel.classList.toggle("is-open");
  elements.mobileSearchButton.setAttribute("aria-expanded", String(isOpen));
});
elements.closeMenu.addEventListener("click", closeWorksMenu);
window.addEventListener("shigai:navigation-open", closeWorksMenu);
elements.browsePanel.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  event.preventDefault(); closeWorksMenu(); elements.mobileSearchButton.focus();
});
elements.corridorScene?.addEventListener("click", handleCorridorInteraction);
elements.corridorScene?.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); handleCorridorInteraction(event); }
});
if (typeof ResizeObserver === "function") new ResizeObserver(() => requestAnimationFrame(layoutWorkGallery)).observe(elements.wall || elements.grid);
else window.addEventListener("resize", () => requestAnimationFrame(layoutWorkGallery));
mobileWorksQuery.addEventListener?.("change", () => {
  renderWorks();
  const query = galleryQuery();
  history.replaceState(null, "", worksPageUrl(query));
});

selectExhibitionWallpaper();
renderSkeletons();
bindPageNotice(elements.error.querySelector("h2"), state.copy.errorTitle);
bindPageNotice(elements.error.querySelector("p"), state.copy.errorBody);
loadWebsiteData();
