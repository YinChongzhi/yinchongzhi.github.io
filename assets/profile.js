const translations = window.researchUpdatesCopy;
const languageMeta = {
  en: { lang: 'en', dir: 'ltr', short: 'EN' },
  'zh-Hans': { lang: 'zh-Hans', dir: 'ltr', short: '简' },
  'zh-Hant': { lang: 'zh-Hant', dir: 'ltr', short: '繁' },
  ja: { lang: 'ja', dir: 'ltr', short: '日' },
  ko: { lang: 'ko', dir: 'ltr', short: '한' },
  ar: { lang: 'ar', dir: 'rtl', short: 'ع' }
};
const buttons = document.querySelectorAll('[data-lang]');
const copyNodes = document.querySelectorAll('[data-copy]');
const ariaNodes = document.querySelectorAll('[data-copy-aria]');
const altNodes = document.querySelectorAll('[data-copy-alt]');
const languagePicker = typeof document.querySelector === 'function' ? document.querySelector('[data-language-picker]') : null;
const languageTrigger = typeof document.querySelector === 'function' ? document.querySelector('[data-language-trigger]') : null;
const languagePanel = typeof document.querySelector === 'function' ? document.querySelector('[data-language-panel]') : null;
const currentLanguage = typeof document.querySelector === 'function' ? document.querySelector('[data-current-language]') : null;
const languageHoverQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(hover: hover) and (pointer: fine)')
  : null;

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Only the two formatting tokens in the static translations create elements.
function setCopy(node, value) {
  if (typeof value !== 'string') return;
  if (!value.includes('<')) {
    node.textContent = value;
    return;
  }
  const content = document.createDocumentFragment();
  let parent = content;
  for (const token of value.split(/(<span>|<\/span>|<bdi dir="ltr">|<\/bdi>)/g)) {
    if (token === '<span>' || token === '<bdi dir="ltr">') {
      const child = document.createElement(token === '<span>' ? 'span' : 'bdi');
      if (child.localName === 'bdi') child.dir = 'ltr';
      parent.append(child);
      parent = child;
    } else if (token === '</span>' || token === '</bdi>') {
      parent = parent.parentNode || content;
    } else if (token) {
      parent.append(token);
    }
  }
  node.replaceChildren(content);
}

function applyLanguage(requestedLanguage, animate, persist) {
  const lang = requestedLanguage;
  const meta = languageMeta[lang];
  if (!translations[lang] || !meta) return;

  const root = document.documentElement;
  root.lang = meta.lang;
  root.dir = meta.dir;
  if (!root.dataset) root.dataset = {};
  root.dataset.language = lang;

  const update = () => {
    copyNodes.forEach((node) => {
      const value = translations[lang][node.dataset.copy];
      setCopy(node, value);
    });
    ariaNodes.forEach((node) => {
      const value = translations[lang][node.dataset.copyAria];
      if (value !== undefined) node.setAttribute('aria-label', value);
    });
    altNodes.forEach((node) => {
      const value = translations[lang][node.dataset.copyAlt];
      if (value !== undefined) node.setAttribute('alt', value);
    });
    document.title = translations[lang].pageTitle;
    const description = translations[lang].metaDescription;
    if (description) {
      document.querySelector('meta[name="description"]')?.setAttribute('content', description);
      document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
    }
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', document.title);
    const travelAtlas = document.querySelector('[data-atlas-link]');
    if (travelAtlas) {
      const destination = new URL(travelAtlas.href);
      const atlasLanguage = lang.startsWith('zh') ? 'zh' : lang === 'ja' ? 'ja' : 'en';
      destination.searchParams.set('lang', atlasLanguage);
      travelAtlas.href = destination.href;
    }
    const explore = document.querySelector('[data-explore]');
    const path = root.dataset.locale ? '../' : '';
    if (explore && location.protocol !== 'file:') {
      explore.href = path + 'tpht/' + lang.toLowerCase() + '/';
    }
    if (currentLanguage) currentLanguage.textContent = meta.short;
    buttons.forEach((item) => {
      const active = item.dataset.lang === lang;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    document.body.classList.remove('switching');
    document.dispatchEvent(new CustomEvent('site:languagechange', { detail: { lang } }));
  };

  if (animate && !prefersReducedMotion()) {
    document.body.classList.add('switching');
    window.setTimeout(update, 130);
  } else {
    update();
  }

  if (persist) {
    try { window.localStorage.setItem('chongzhi-yin-language', lang); } catch (error) { /* file privacy mode */ }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', lang);
      window.history.replaceState(null, '', url.href);
    } catch (error) { /* some browsers restrict file URL history */ }
  }
}

let languageCloseTimer = null;
let languagePointerInside = false;

function setLanguagePickerOpen(open, restoreFocus) {
  if (!languagePicker || !languageTrigger || !languagePanel) return;
  if (languageCloseTimer !== null) {
    window.clearTimeout(languageCloseTimer);
    languageCloseTimer = null;
  }
  languagePicker.classList.toggle('is-open', open);
  languageTrigger.setAttribute('aria-expanded', String(open));
  languagePanel.inert = !open;
  if (open && typeof languagePanel.removeAttribute === 'function') languagePanel.removeAttribute('inert');
  if (!open && typeof languagePanel.setAttribute === 'function') languagePanel.setAttribute('inert', '');
  if (restoreFocus && typeof languageTrigger.focus === 'function') {
    try { languageTrigger.focus({ preventScroll: true }); }
    catch (error) { languageTrigger.focus(); }
  }
}

function scheduleLanguagePickerClose() {
  if (!languagePicker) return;
  if (languageCloseTimer !== null) window.clearTimeout(languageCloseTimer);
  languageCloseTimer = window.setTimeout(() => setLanguagePickerOpen(false, false), 150);
}

if (languagePicker && languageTrigger && languagePanel) {
  setLanguagePickerOpen(false, false);
  languagePicker.addEventListener('pointerenter', () => {
    languagePointerInside = true;
    if (languageHoverQuery?.matches) setLanguagePickerOpen(true, false);
  });
  languagePicker.addEventListener('pointerleave', () => {
    languagePointerInside = false;
    if (languageHoverQuery?.matches) scheduleLanguagePickerClose();
  });
  languagePicker.addEventListener('focusout', (event) => {
    if (typeof languagePicker.contains !== 'function' || !languagePicker.contains(event.relatedTarget)) scheduleLanguagePickerClose();
  });
  languageTrigger.addEventListener('click', (event) => {
    const isOpen = languageTrigger.getAttribute('aria-expanded') === 'true';
    const pointerActivation = event.detail !== 0;
    if (isOpen && pointerActivation && languageHoverQuery?.matches && languagePointerInside) return;
    setLanguagePickerOpen(!isOpen, false);
  });
}

buttons.forEach((button) => {
  button.addEventListener('click', () => {
    const lang = button.dataset.lang;
    if (location.protocol === 'file:') {
      applyLanguage(lang, true, true);
    } else {
      try { localStorage.setItem('chongzhi-yin-language', lang); } catch {}
      const path = document.documentElement.dataset.locale ? '../' : './';
      const dest = new URL(path + lang.toLowerCase() + '/', location.href);
      dest.search = location.search;
      dest.searchParams.delete('lang');
      dest.hash = location.hash;
      if (dest.href !== location.href) location.assign(dest);
    }
    setLanguagePickerOpen(false, true);
  });
});

if (typeof document.addEventListener === 'function') {
  document.addEventListener('pointerdown', (event) => {
    if (languagePicker && typeof languagePicker.contains === 'function' && !languagePicker.contains(event.target)) {
      setLanguagePickerOpen(false, false);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && languageTrigger?.getAttribute('aria-expanded') === 'true') {
      event.preventDefault();
      setLanguagePickerOpen(false, true);
    }
  });
}

applyLanguage(document.documentElement.dataset.language, false, false);

const cinematicEggOpen = typeof document.querySelector === 'function' ? document.querySelector('[data-cinematic-egg-open]') : null;
const cinematicEggDialog = typeof document.querySelector === 'function' ? document.querySelector('[data-cinematic-egg-dialog]') : null;
const cinematicEggVideo = typeof document.querySelector === 'function' ? document.querySelector('[data-cinematic-egg-video]') : null;
const cinematicEggCloseHint = typeof document.querySelector === 'function' ? document.querySelector('[data-cinematic-egg-close-hint]') : null;
let cinematicEggReturnFocus = null;

function setCinematicEggHint(copyKey) {
  if (!cinematicEggCloseHint) return;
  cinematicEggCloseHint.dataset.copy = copyKey;
  const lang = document.documentElement.dataset.language || 'en';
  const value = translations[lang]?.[copyKey] ?? translations.en[copyKey];
  setCopy(cinematicEggCloseHint, value);
}

function markCinematicEggEnded(copyKey = 'cinematicEggCloseHint') {
  if (!cinematicEggDialog?.hasAttribute('open')) return;
  setCinematicEggHint(copyKey);
  cinematicEggDialog.classList.add('is-ended');
}

function finalizeCinematicEggClose() {
  document.documentElement.classList.remove('cinematic-egg-open');
  cinematicEggDialog?.classList.remove('is-ended');
  setCinematicEggHint('cinematicEggCloseHint');
  if (cinematicEggVideo) {
    cinematicEggVideo.pause();
    try { cinematicEggVideo.currentTime = 0; } catch (error) { /* metadata may not be available */ }
  }
  if (cinematicEggOpen) cinematicEggOpen.setAttribute('aria-expanded', 'false');
  if (cinematicEggReturnFocus?.isConnected && typeof cinematicEggReturnFocus.focus === 'function') {
    try { cinematicEggReturnFocus.focus({ preventScroll: true }); }
    catch (error) { cinematicEggReturnFocus.focus(); }
  }
  cinematicEggReturnFocus = null;
}

function closeCinematicEgg() {
  if (!cinematicEggDialog) return;
  if (cinematicEggVideo) cinematicEggVideo.pause();
  if (typeof cinematicEggDialog.close === 'function') cinematicEggDialog.close();
  else {
    cinematicEggDialog.removeAttribute('open');
    finalizeCinematicEggClose();
  }
}

if (cinematicEggOpen && cinematicEggDialog && cinematicEggVideo && cinematicEggCloseHint) {
  cinematicEggOpen.addEventListener('click', () => {
    if (cinematicEggDialog.hasAttribute('open')) return;
    cinematicEggReturnFocus = document.activeElement || cinematicEggOpen;
    cinematicEggDialog.classList.remove('is-ended');
    setCinematicEggHint('cinematicEggCloseHint');
    try { cinematicEggVideo.currentTime = 0; } catch (error) { /* metadata may not be available */ }

    if (typeof cinematicEggDialog.showModal === 'function') cinematicEggDialog.showModal();
    else cinematicEggDialog.setAttribute('open', '');
    document.documentElement.classList.add('cinematic-egg-open');
    cinematicEggOpen.setAttribute('aria-expanded', 'true');
    try { cinematicEggDialog.focus({ preventScroll: true }); }
    catch (error) { cinematicEggDialog.focus(); }

    const playback = cinematicEggVideo.play();
    if (playback && typeof playback.catch === 'function') {
      playback.catch(() => markCinematicEggEnded('cinematicEggPlaybackError'));
    }
  });

  cinematicEggVideo.addEventListener('ended', () => markCinematicEggEnded());
  cinematicEggVideo.addEventListener('error', () => markCinematicEggEnded('cinematicEggPlaybackError'));
  cinematicEggDialog.addEventListener('click', () => {
    if (cinematicEggDialog.classList.contains('is-ended')) closeCinematicEgg();
  });
  cinematicEggDialog.addEventListener('keydown', (event) => {
    if (!cinematicEggDialog.classList.contains('is-ended')) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    closeCinematicEgg();
  });
  cinematicEggDialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeCinematicEgg();
  });
  cinematicEggDialog.addEventListener('close', finalizeCinematicEggClose);

  if (typeof cinematicEggDialog.showModal !== 'function' && typeof document.addEventListener === 'function') {
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && cinematicEggDialog.hasAttribute('open')) closeCinematicEgg();
    });
  }
}

const eggOpen = typeof document.querySelector === 'function' ? document.querySelector('[data-easter-egg-open]') : null;
const eggDialog = typeof document.querySelector === 'function' ? document.querySelector('[data-easter-egg-dialog]') : null;
const eggClose = typeof document.querySelector === 'function' ? document.querySelector('[data-easter-egg-close]') : null;
let eggReturnFocus = null;

function finalizeEggClose() {
  if (eggOpen) eggOpen.setAttribute('aria-expanded', 'false');
  if (eggReturnFocus?.isConnected && typeof eggReturnFocus.focus === 'function') {
    try { eggReturnFocus.focus({ preventScroll: true }); }
    catch (error) { eggReturnFocus.focus(); }
  }
  eggReturnFocus = null;
}

function closeEasterEgg() {
  if (!eggDialog) return;
  if (typeof eggDialog.close === 'function') eggDialog.close();
  else {
    if (typeof eggDialog.removeAttribute === 'function') eggDialog.removeAttribute('open');
    finalizeEggClose();
  }
}

if (eggOpen && eggDialog && eggClose) {
  eggOpen.addEventListener('click', () => {
    eggReturnFocus = document.activeElement || eggOpen;
    if (typeof eggDialog.showModal === 'function') eggDialog.showModal();
    else if (typeof eggDialog.setAttribute === 'function') eggDialog.setAttribute('open', '');
    eggOpen.setAttribute('aria-expanded', 'true');
    if (typeof eggClose.focus === 'function') {
      try { eggClose.focus({ preventScroll: true }); }
      catch (error) { eggClose.focus(); }
    }
  });
  eggClose.addEventListener('click', closeEasterEgg);
  eggDialog.addEventListener('click', (event) => {
    if (event.target === eggDialog) closeEasterEgg();
  });
  eggDialog.addEventListener('close', finalizeEggClose);
  if (typeof eggDialog.showModal !== 'function' && typeof document.addEventListener === 'function') {
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && eggDialog.hasAttribute?.('open')) closeEasterEgg();
    });
  }
}

const themeInputs = document.querySelectorAll('.theme-switcher input[data-theme-mode]');
const systemThemeQuery = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-color-scheme: dark)')
  : null;

function isThemeMode(value) {
  return value === 'system' || value === 'light' || value === 'dark';
}

function applyThemeMode(mode, persist) {
  const safeMode = isThemeMode(mode) ? mode : 'system';
  const resolvedTheme = safeMode === 'system'
    ? (systemThemeQuery?.matches ? 'dark' : 'light')
    : safeMode;
  const root = document.documentElement;
  if (!root.dataset) root.dataset = {};
  root.dataset.themeMode = safeMode;
  root.dataset.theme = resolvedTheme;

  themeInputs.forEach((input) => {
    input.checked = input.dataset.themeMode === safeMode;
  });

  if (typeof document.querySelector === 'function') {
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', resolvedTheme === 'dark' ? '#091117' : '#f7fafb');
  }

  if (persist) {
    try { window.localStorage.setItem('chongzhi-yin-theme', safeMode); } catch (error) { /* file privacy mode */ }
  }
}

let initialThemeMode = document.documentElement.dataset?.themeMode || 'system';
try {
  const storedThemeMode = window.localStorage.getItem('chongzhi-yin-theme');
  if (isThemeMode(storedThemeMode)) initialThemeMode = storedThemeMode;
} catch (error) { /* system appearance remains the safe default */ }
applyThemeMode(initialThemeMode, false);

themeInputs.forEach((input) => {
  input.addEventListener('change', () => {
    if (input.checked) applyThemeMode(input.dataset.themeMode, true);
  });
});

function syncSystemTheme() {
  if (document.documentElement.dataset?.themeMode === 'system') applyThemeMode('system', false);
}

if (systemThemeQuery) {
  if (typeof systemThemeQuery.addEventListener === 'function') systemThemeQuery.addEventListener('change', syncSystemTheme);
  else if (typeof systemThemeQuery.addListener === 'function') systemThemeQuery.addListener(syncSystemTheme);
}

/*
  Chromium Liquid Glass enhancement.
  The layer/filter architecture is adapted from rdev/liquid-glass-react
  (MIT, commit ac48eab18d1f7f444ae30002d240cae29c863a21).
  See assets/THIRD_PARTY_NOTICES.md.
*/
function supportsLiquidGlassEnhancement() {
  if (typeof navigator === 'undefined'
    || typeof CSS === 'undefined'
    || typeof document.createElement !== 'function'
    || typeof document.createElementNS !== 'function'
    || typeof document.createDocumentFragment !== 'function') return false;

  const brands = Array.isArray(navigator.userAgentData?.brands)
    ? navigator.userAgentData.brands.map((item) => item.brand).join(' ')
    : '';
  const userAgent = navigator.userAgent || '';
  const isChromium = /Chromium|Google Chrome|Microsoft Edge/i.test(brands)
    || /(?:Chrome|Chromium|Edg)\//.test(userAgent);
  if (!isChromium || /Firefox\//.test(userAgent)) return false;

  let supportsBackdrop = false;
  let supportsSvgFilter = false;
  try {
    supportsBackdrop = CSS.supports('backdrop-filter', 'blur(1px)')
      || CSS.supports('-webkit-backdrop-filter', 'blur(1px)');
    supportsSvgFilter = CSS.supports('filter', 'url("#liquid-glass-capability")');
  } catch (error) { return false; }

  const canvas = document.createElement('canvas');
  return supportsBackdrop && supportsSvgFilter && Boolean(canvas.getContext?.('2d'));
}

function createLiquidGlassSvgElement(name, attributes = {}) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  Object.entries(attributes).forEach(([attribute, value]) => element.setAttribute(attribute, String(value)));
  return element;
}

function liquidGlassRoundedRectDistance(x, y, width, height, radius) {
  const horizontal = Math.abs(x - width / 2) - (width / 2 - radius);
  const vertical = Math.abs(y - height / 2) - (height / 2 - radius);
  const outside = Math.hypot(Math.max(horizontal, 0), Math.max(vertical, 0));
  const inside = Math.min(Math.max(horizontal, vertical), 0);
  return outside + inside - radius;
}

function liquidGlassSmoothstep(start, end, value) {
  const progress = Math.max(0, Math.min(1, (value - start) / (end - start || 1)));
  return progress * progress * (3 - 2 * progress);
}

function generateLiquidGlassDisplacementMap(width, height, radius) {
  const maximumMapDimension = 320;
  const mapScale = Math.min(1, maximumMapDimension / Math.max(width, height));
  const mapWidth = Math.max(8, Math.round(width * mapScale));
  const mapHeight = Math.max(8, Math.round(height * mapScale));
  const mapRadius = Math.min(mapWidth / 2, mapHeight / 2, Math.max(1, radius * mapScale));
  const edgeDepth = Math.max(6, Math.min(25, Math.min(mapWidth, mapHeight) * .38));
  const canvas = document.createElement('canvas');
  canvas.width = mapWidth;
  canvas.height = mapHeight;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Canvas 2D context unavailable');
  const imageData = context.createImageData(mapWidth, mapHeight);
  const pixels = imageData.data;

  for (let y = 0; y < mapHeight; y += 1) {
    for (let x = 0; x < mapWidth; x += 1) {
      const sampleX = x + .5;
      const sampleY = y + .5;
      const distance = liquidGlassRoundedRectDistance(sampleX, sampleY, mapWidth, mapHeight, mapRadius);
      const inwardDepth = Math.max(0, -distance);
      const edgeInfluence = Math.pow(1 - liquidGlassSmoothstep(0, edgeDepth, inwardDepth), .72);
      const normalX = liquidGlassRoundedRectDistance(sampleX + .75, sampleY, mapWidth, mapHeight, mapRadius)
        - liquidGlassRoundedRectDistance(sampleX - .75, sampleY, mapWidth, mapHeight, mapRadius);
      const normalY = liquidGlassRoundedRectDistance(sampleX, sampleY + .75, mapWidth, mapHeight, mapRadius)
        - liquidGlassRoundedRectDistance(sampleX, sampleY - .75, mapWidth, mapHeight, mapRadius);
      const normalLength = Math.hypot(normalX, normalY) || 1;
      const horizontalVector = normalX / normalLength;
      const verticalVector = normalY / normalLength;
      const pixelIndex = (y * mapWidth + x) * 4;

      pixels[pixelIndex] = Math.round(128 + horizontalVector * edgeInfluence * 127);
      pixels[pixelIndex + 1] = Math.round(128 + verticalVector * edgeInfluence * 127);
      pixels[pixelIndex + 2] = Math.round(128 + verticalVector * edgeInfluence * 127);
      pixels[pixelIndex + 3] = 255;
    }
  }

  context.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

function createLiquidGlassFilter(filterRoot, filterId, displacementScale) {
  const filter = createLiquidGlassSvgElement('filter', {
    id: filterId,
    x: '-35%',
    y: '-35%',
    width: '170%',
    height: '170%',
    'color-interpolation-filters': 'sRGB'
  });
  const displacementImage = createLiquidGlassSvgElement('feImage', {
    x: '0',
    y: '0',
    width: '100%',
    height: '100%',
    preserveAspectRatio: 'xMidYMid slice',
    result: 'liquid-glass-map'
  });
  filter.append(displacementImage);

  const aberrationIntensity = 2;
  const channelScales = [
    -displacementScale,
    displacementScale * (-1 - aberrationIntensity * .05),
    displacementScale * (-1 - aberrationIntensity * .10)
  ];
  const channelNames = ['red', 'green', 'blue'];
  const colorMatrices = [
    '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0',
    '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0',
    '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0'
  ];

  channelNames.forEach((channel, index) => {
    const displacedResult = `${channel}-displaced`;
    filter.append(createLiquidGlassSvgElement('feDisplacementMap', {
      in: 'SourceGraphic',
      in2: 'liquid-glass-map',
      scale: channelScales[index].toFixed(2),
      xChannelSelector: 'R',
      yChannelSelector: 'B',
      result: displacedResult
    }));
    filter.append(createLiquidGlassSvgElement('feColorMatrix', {
      in: displacedResult,
      type: 'matrix',
      values: colorMatrices[index],
      result: `${channel}-channel`
    }));
  });

  filter.append(createLiquidGlassSvgElement('feBlend', {
    in: 'red-channel',
    in2: 'green-channel',
    mode: 'screen',
    result: 'red-green-channels'
  }));
  filter.append(createLiquidGlassSvgElement('feBlend', {
    in: 'red-green-channels',
    in2: 'blue-channel',
    mode: 'screen',
    result: 'refracted-channels'
  }));
  filter.append(createLiquidGlassSvgElement('feGaussianBlur', {
    in: 'refracted-channels',
    stdDeviation: '.3',
    result: 'refracted-soft'
  }));
  filter.append(createLiquidGlassSvgElement('feComposite', {
    in: 'refracted-soft',
    in2: 'SourceGraphic',
    operator: 'in'
  }));
  filterRoot.append(filter);
  return { filter, displacementImage };
}

function createLiquidGlassOpticalLayers(host) {
  const clip = document.createElement('span');
  clip.className = 'liquid-glass__clip';
  clip.setAttribute('data-glass-optical', '');
  clip.setAttribute('aria-hidden', 'true');

  const warp = document.createElement('span');
  warp.className = 'liquid-glass__warp';
  warp.setAttribute('data-glass-warp', '');
  warp.setAttribute('aria-hidden', 'true');

  const tint = document.createElement('span');
  tint.className = 'liquid-glass__tint';
  tint.setAttribute('aria-hidden', 'true');
  clip.append(warp, tint);

  const screenEdge = document.createElement('span');
  screenEdge.className = 'liquid-glass__edge liquid-glass__edge--screen';
  screenEdge.setAttribute('data-glass-optical', '');
  screenEdge.setAttribute('data-glass-border', 'screen');
  screenEdge.setAttribute('aria-hidden', 'true');

  const overlayEdge = document.createElement('span');
  overlayEdge.className = 'liquid-glass__edge liquid-glass__edge--overlay';
  overlayEdge.setAttribute('data-glass-optical', '');
  overlayEdge.setAttribute('data-glass-border', 'overlay');
  overlayEdge.setAttribute('aria-hidden', 'true');

  const hotspot = document.createElement('span');
  hotspot.className = 'liquid-glass__hotspot';
  hotspot.setAttribute('data-glass-optical', '');
  hotspot.setAttribute('data-glass-glint', 'hover press');
  hotspot.setAttribute('aria-hidden', 'true');

  const fragment = document.createDocumentFragment();
  fragment.append(clip, screenEdge, overlayEdge, hotspot);
  const legend = host.tagName === 'FIELDSET' ? host.querySelector('legend') : null;
  host.insertBefore(fragment, legend ? legend.nextSibling : host.firstChild);
  return { warp };
}

function initializeLiquidGlass() {
  if (!supportsLiquidGlassEnhancement()) return;
  const filterRoot = document.querySelector('[data-liquid-glass-filter-root]');
  const hosts = Array.from(document.querySelectorAll('[data-liquid-glass]'));
  if (!filterRoot || hosts.length === 0) return;

  try {
    const records = hosts.map((host, index) => {
      const { warp } = createLiquidGlassOpticalLayers(host);
      const displacementScale = host.dataset.liquidGlass === 'panel' ? 44 : 58;
      const filterId = `liquid-glass-rdev-${index}`;
      const { filter, displacementImage } = createLiquidGlassFilter(filterRoot, filterId, displacementScale);
      warp.style.filter = `url("#${filterId}")`;
      warp.style.webkitFilter = `url("#${filterId}")`;
      host.dataset.glassFilterId = filterId;
      return { host, warp, filter, displacementImage, lastMapKey: '', resizeTimer: null };
    });

    function refreshDisplacementMap(record) {
      const bounds = record.host.getBoundingClientRect();
      const width = Math.round(bounds.width);
      const height = Math.round(bounds.height);
      if (width < 4 || height < 4) return;
      const computedStyle = window.getComputedStyle(record.host);
      const radius = Math.min(width / 2, height / 2, parseFloat(computedStyle.borderTopLeftRadius) || 0);
      const mapKey = `${width}x${height}r${Math.round(radius)}`;
      if (record.lastMapKey === mapKey) return;
      record.displacementImage.setAttribute('href', generateLiquidGlassDisplacementMap(width, height, radius));
      record.host.dataset.glassMap = mapKey;
      record.lastMapKey = mapKey;
    }

    function scheduleDisplacementRefresh(record) {
      if (record.resizeTimer !== null) window.clearTimeout(record.resizeTimer);
      record.resizeTimer = window.setTimeout(() => {
        record.resizeTimer = null;
        refreshDisplacementMap(record);
      }, 140);
    }

    records.forEach(refreshDisplacementMap);
    if (typeof ResizeObserver === 'function') {
      const recordByHost = new Map(records.map((record) => [record.host, record]));
      const resizeObserver = new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const record = recordByHost.get(entry.target);
          if (record) scheduleDisplacementRefresh(record);
        });
      });
      records.forEach((record) => resizeObserver.observe(record.host));
    } else {
      window.addEventListener('resize', () => records.forEach(scheduleDisplacementRefresh), { passive: true });
    }

    document.documentElement.classList.add('liquid-glass-enhanced');

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!reducedMotionQuery.matches && finePointerQuery.matches) {
      const activationZone = 200;
      let pointerFrame = null;
      let latestPointer = null;
      let pressedHost = null;
      const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

      function resetLiquidGlassPointer(record) {
        const { style } = record.host;
        style.setProperty('--glass-angle', '135deg');
        style.setProperty('--glass-hotspot-x', '28%');
        style.setProperty('--glass-hotspot-y', '18%');
        style.setProperty('--glass-edge-opacity', record.host.dataset.liquidGlass === 'panel' ? '.32' : '.36');
        style.setProperty('--glass-hotspot-opacity', '.14');
        style.setProperty('--glass-shift-x', '0px');
        style.setProperty('--glass-shift-y', '0px');
        style.setProperty('--glass-scale-x', '1');
        style.setProperty('--glass-scale-y', '1');
      }

      function renderLiquidGlassPointer() {
        pointerFrame = null;
        if (!latestPointer) return;
        records.forEach((record) => {
          const bounds = record.host.getBoundingClientRect();
          if (bounds.width < 4 || bounds.height < 4) return;
          const outsideX = Math.max(bounds.left - latestPointer.x, 0, latestPointer.x - bounds.right);
          const outsideY = Math.max(bounds.top - latestPointer.y, 0, latestPointer.y - bounds.bottom);
          const distance = Math.hypot(outsideX, outsideY);
          const fade = clamp(1 - distance / activationZone, 0, 1);
          if (fade <= 0) {
            resetLiquidGlassPointer(record);
            return;
          }

          const centerX = bounds.left + bounds.width / 2;
          const centerY = bounds.top + bounds.height / 2;
          const offsetX = latestPointer.x - centerX;
          const offsetY = latestPointer.y - centerY;
          const horizontalRatio = clamp(Math.abs(offsetX) / (bounds.width / 2 + activationZone), 0, 1);
          const verticalRatio = clamp(Math.abs(offsetY) / (bounds.height / 2 + activationZone), 0, 1);
          const elasticity = record.host.dataset.liquidGlass === 'panel' ? .09 : .15;
          const translationX = clamp(offsetX * elasticity * .1 * fade, -2.8, 2.8);
          const translationY = clamp(offsetY * elasticity * .1 * fade, -2.8, 2.8);
          const scaleX = 1 + horizontalRatio * elasticity * .30 * fade - verticalRatio * elasticity * .15 * fade;
          const scaleY = 1 + verticalRatio * elasticity * .30 * fade - horizontalRatio * elasticity * .15 * fade;
          const hotspotX = clamp((latestPointer.x - bounds.left) / bounds.width * 100, 0, 100);
          const hotspotY = clamp((latestPointer.y - bounds.top) / bounds.height * 100, 0, 100);
          const angle = 135 + clamp(offsetX, -120, 120) * 1.2;
          const { style } = record.host;

          style.setProperty('--glass-angle', `${angle.toFixed(1)}deg`);
          style.setProperty('--glass-hotspot-x', `${hotspotX.toFixed(1)}%`);
          style.setProperty('--glass-hotspot-y', `${hotspotY.toFixed(1)}%`);
          style.setProperty('--glass-edge-opacity', (.30 + fade * .24).toFixed(3));
          style.setProperty('--glass-hotspot-opacity', (.12 + fade * .38).toFixed(3));
          style.setProperty('--glass-shift-x', `${translationX.toFixed(2)}px`);
          style.setProperty('--glass-shift-y', `${translationY.toFixed(2)}px`);
          style.setProperty('--glass-scale-x', scaleX.toFixed(4));
          style.setProperty('--glass-scale-y', scaleY.toFixed(4));
        });
      }

      document.addEventListener('pointermove', (event) => {
        latestPointer = { x: event.clientX, y: event.clientY };
        if (pointerFrame === null) pointerFrame = window.requestAnimationFrame(renderLiquidGlassPointer);
      }, { passive: true });

      window.addEventListener('pointerout', (event) => {
        if (event.relatedTarget !== null) return;
        latestPointer = null;
        records.forEach(resetLiquidGlassPointer);
      });

      document.addEventListener('pointerdown', (event) => {
        const candidate = event.target.closest?.('[data-liquid-glass]');
        if (!candidate) return;
        pressedHost?.classList.remove('is-glass-pressed');
        pressedHost = candidate;
        pressedHost.classList.add('is-glass-pressed');
      });

      const releasePressedGlass = () => {
        pressedHost?.classList.remove('is-glass-pressed');
        pressedHost = null;
      };
      document.addEventListener('pointerup', releasePressedGlass);
      document.addEventListener('pointercancel', releasePressedGlass);
      window.addEventListener('blur', releasePressedGlass);
    }
  } catch (error) {
    document.documentElement.classList.remove('liquid-glass-enhanced');
  }
}

const siteHeader = typeof document.querySelector === 'function' ? document.querySelector('header') : null;

function updateHeaderOffset() {
  if (!siteHeader || !document.documentElement.style) return;
  const headerHeight = Math.ceil(siteHeader.getBoundingClientRect().height);
  document.documentElement.style.setProperty('--header-offset', `${headerHeight + 18}px`);
}

if (siteHeader) {
  updateHeaderOffset();
  if (typeof ResizeObserver === 'function') new ResizeObserver(updateHeaderOffset).observe(siteHeader);
  else if (typeof window.addEventListener === 'function') window.addEventListener('resize', updateHeaderOffset, { passive: true });
}

function focusTarget(target) {
  try { target.focus({ preventScroll: true }); }
  catch (error) { target.focus(); }
}

if (document.documentElement.classList) document.documentElement.classList.add('js-smooth-scroll');
let activeScrollFrame = null;

function scrollToTarget(target, hash) {
  if (activeScrollFrame !== null && typeof window.cancelAnimationFrame === 'function') {
    window.cancelAnimationFrame(activeScrollFrame);
    activeScrollFrame = null;
  }

  const headerHeight = siteHeader ? siteHeader.getBoundingClientRect().height : 0;
  const startY = window.scrollY || window.pageYOffset || 0;
  const endY = Math.max(0, target.getBoundingClientRect().top + startY - headerHeight - 18);
  const distance = endY - startY;

  const finish = () => {
    try { window.history.replaceState(null, '', hash); } catch (error) { /* restricted file URL */ }
    focusTarget(target);
  };

  if (prefersReducedMotion() || typeof window.requestAnimationFrame !== 'function') {
    window.scrollTo(0, endY);
    finish();
    return;
  }

  const duration = Math.min(820, Math.max(380, Math.abs(distance) * .38));
  const startTime = performance.now();
  const easeInOutCubic = (progress) => progress < .5
    ? 4 * progress * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 3) / 2;

  function animateScroll(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    window.scrollTo(0, startY + distance * easeInOutCubic(progress));
    if (progress < 1) activeScrollFrame = window.requestAnimationFrame(animateScroll);
    else {
      activeScrollFrame = null;
      finish();
    }
  }

  activeScrollFrame = window.requestAnimationFrame(animateScroll);
}

document.querySelectorAll('[data-smooth-scroll]').forEach((anchor) => {
  anchor.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const hash = anchor.getAttribute('href');
    if (!hash?.startsWith('#')) return;
    const target = typeof document.querySelector === 'function' ? document.querySelector(hash) : null;
    if (!target) return;
    event.preventDefault();
    scrollToTarget(target, hash);
  });
});

const backToTop = typeof document.querySelector === 'function' ? document.querySelector('[data-back-to-top]') : null;

function updateBackToTop() {
  if (!backToTop) return;
  const visible = (window.scrollY || window.pageYOffset || 0) > 480;
  backToTop.classList.toggle('is-visible', visible);
  backToTop.tabIndex = visible ? 0 : -1;
  backToTop.setAttribute('aria-hidden', String(!visible));
}

if (backToTop && typeof window.addEventListener === 'function') {
  updateBackToTop();
  window.addEventListener('scroll', updateBackToTop, { passive: true });
}

initializeLiquidGlass();
