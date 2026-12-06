const API_BASE_URL = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? "http://localhost:8787"
    : "https://plan-bu-backend.hdbdt1597-cloudflare.workers.dev";


const SITES = {
    "bua-st-serge": {
        slug: "bua-st-serge",
        name: "Saint-Serge",
        pageTitle: "Plan BU Saint-Serge",
        minHour: 8,
        maxHour: 22,
        step: 1,
        // Per-weekday opening hours [open, close], 0 = Sunday. null = closed.
        // Normal hours: Mon-Sat 8h30-22h30, Sun 13h-20h.
        hours: { 0: [13, 20], 1: [8.5, 22.5], 2: [8.5, 22.5], 3: [8.5, 22.5], 4: [8.5, 22.5], 5: [8.5, 22.5], 6: [8.5, 22.5] },
        mapSrc: "./assets/map.webp",
        defaultTypeId: "245"
    },
    "bua-provisoire-belle-beille": {
        slug: "bua-provisoire-belle-beille",
        name: "Belle-Beille",
        pageTitle: "Plan BU Belle-Beille (La Provisoire)",
        minHour: 8.5,
        maxHour: 19.5,
        step: 0.5,
        // Normal hours: Mon-Thu 8h30-19h30, Fri-Sat 8h30-18h, Sun closed.
        hours: { 0: null, 1: [8.5, 19.5], 2: [8.5, 19.5], 3: [8.5, 19.5], 4: [8.5, 19.5], 5: [8.5, 18], 6: [8.5, 18] },
        mapSrc: "./assets/map-belle-beille.webp",
        defaultTypeId: "5420"
    }
};

const FALLBACK_CONFIGS = {
    "bua-provisoire-belle-beille": {
        "100-107": { "x": "10.590", "y": "53.531", "w": "3.813", "h": "24.568", "layout": "double", "direction": "vertical", "start": 100, "end": 107 },
        "108-115": { "x": "18.215", "y": "53.531", "w": "3.813", "h": "24.568", "layout": "double", "direction": "vertical", "start": 108, "end": 115 },
        "116-123": { "x": "25.961", "y": "53.531", "w": "3.813", "h": "24.568", "layout": "double", "direction": "vertical", "start": 116, "end": 123 },
        "124-131": { "x": "33.616", "y": "53.531", "w": "3.813", "h": "24.568", "layout": "double", "direction": "vertical", "start": 124, "end": 131 },
        "Carrel 2.1": { "x": "65.217", "y": "63.301", "w": "6.579", "h": "13.909", "layout": "single", "direction": "horizontal", "id": "Carrel 2.1", "label": "Carrel 2.1 (4 pl.)" },
        "Carrel 2.2": { "x": "65.194", "y": "81.524", "w": "6.546", "h": "13.848", "layout": "single", "direction": "horizontal", "id": "Carrel 2.2", "label": "Carrel 2.2 (4 pl.)" },
        "Carrel 3.1": { "x": "72.253", "y": "63.552", "w": "6.551", "h": "13.794", "layout": "single", "direction": "horizontal", "id": "Carrel 3.1", "label": "Carrel 3.1 (4 pl.)" },
        "Carrel 3.2": { "x": "72.253", "y": "81.321", "w": "6.534", "h": "13.994", "layout": "single", "direction": "horizontal", "id": "Carrel 3.2", "label": "Carrel 3.2 (4 pl.)" },
        "200-203": { "x": "79.274", "y": "73.862", "w": "2.360", "h": "23.313", "layout": "single", "direction": "vertical", "start": 200, "end": 203 },
        "204-207": { "x": "83.389", "y": "73.862", "w": "2.390", "h": "23.313", "layout": "single", "direction": "vertical", "start": 204, "end": 207 },
        "208-213": { "x": "86.142", "y": "61.931", "w": "2.360", "h": "35.244", "layout": "single", "direction": "vertical", "start": 208, "end": 213 },
        "214-221": { "x": "96.521", "y": "61.931", "w": "2.360", "h": "35.244", "layout": "single", "direction": "vertical", "start": 214, "end": 221 }
    }
};

function getInitialSite() {
    try {
        const urlParams = new URLSearchParams(window.location.search);
        const buParam = urlParams.get('bu');
        if (buParam) {
            if (buParam === 'belle-beille' || buParam === 'bb' || buParam === 'bua-provisoire-belle-beille') {
                return SITES["bua-provisoire-belle-beille"];
            }
            if (buParam === 'st-serge' || buParam === 'saint-serge' || buParam === 'bua-st-serge') {
                return SITES["bua-st-serge"];
            }
        }
        const saved = localStorage.getItem('bu_selected_site');
        if (saved && SITES[saved]) {
            return SITES[saved];
        }
    } catch (e) {}
    return SITES["bua-st-serge"];
}

function toLocalDateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDow(dateStr) {
    const parts = (dateStr || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return new Date().getDay();
    return new Date(parts[0], parts[1] - 1, parts[2]).getDay();
}

// Opening bounds [open, close] for a site on a given day, or null if closed.
function getDayBounds(site, dateStr) {
    if (site.hours) {
        const entry = site.hours[getDow(dateStr)];
        if (entry === null) return null;
        if (Array.isArray(entry)) return entry;
    }
    return [site.minHour, site.maxHour];
}

function getTimeSpan(site) {
    return site.slug === 'bua-provisoire-belle-beille' ? 1.0 : 2;
}

function getInitialHours(site, dateStr, fromOpening = false) {
    const bounds = getDayBounds(site, dateStr) || [site.minHour, site.maxHour];
    const [lo, hi] = bounds;
    const step = site.step || 1;
    let start;
    if (fromOpening) {
        start = lo;
    } else {
        const now = new Date();
        const dec = now.getHours() + (now.getMinutes() >= 30 ? 0.5 : 0);
        start = Math.max(lo, Math.min(hi, Math.round(Math.round(dec / step) * step * 100) / 100));
    }
    let end = Math.max(lo, Math.min(hi, Math.round((start + getTimeSpan(site)) * 100) / 100));
    if (end < start) end = start;
    return { start, end };
}

// Sync slider bounds to the selected site + date. Closed days fall back to
// the site's overall range; the API then reports "Fermé" and the marker hides.
function refreshBounds() {
    const bounds = getDayBounds(currentSite, els.dp.value) || [currentSite.minHour, currentSite.maxHour];
    MIN_HOUR = bounds[0];
    MAX_HOUR = bounds[1];
}

function clampWindowToBounds() {
    const step = currentSite.step || 1;
    const snap = v => Math.round(Math.round(v / step) * step * 100) / 100;
    appState.startHour = Math.max(MIN_HOUR, Math.min(MAX_HOUR, snap(appState.startHour)));
    appState.endHour = Math.max(MIN_HOUR, Math.min(MAX_HOUR, snap(appState.endHour)));
    if (appState.endHour < appState.startHour) appState.endHour = appState.startHour;
}

let currentSite = getInitialSite();
const bootDay = toLocalDateStr(new Date());
const bootBounds = getDayBounds(currentSite, bootDay) || [currentSite.minHour, currentSite.maxHour];
let MIN_HOUR = bootBounds[0];
let MAX_HOUR = bootBounds[1];
const initialHours = getInitialHours(currentSite, bootDay);

let LOCATIONS = {};
let AVAILABILITY = {};
let SEATS = []; 
let mapImage = new Image();
let mapBaseHeight = 1600; 

let hoveredSeatId = null;
let isFetchingData = true;

const els = {
    siteSelector: document.getElementById('siteSelector'),
    dp: document.getElementById('datePicker'),
    toast: document.getElementById('toast'),
    slider: document.getElementById('slider'),
    btnReload: document.getElementById('btnReload'),
    lastUpdate: document.getElementById('lastUpdate'),
    fill: document.getElementById('fill'),
    thS: document.getElementById('thS'),
    thE: document.getElementById('thE'),
    lblStart: document.getElementById('lblStart'),
    lblEnd: document.getElementById('lblEnd'),
    nowMarker: document.getElementById('nowMarker'),
    viewport: document.getElementById('viewport'),
    favoritesBar: document.getElementById('favoritesBar'),
    actionBar: document.getElementById('actionBar'),
    barTitle: document.getElementById('barTitle'),
    barAvailability: document.getElementById('barAvailability'),
    barAmenities: document.getElementById('barAmenities'),
    btnToggleFav: document.getElementById('btnToggleFav'),
    btnCloseAction: document.getElementById('btnCloseAction'),
    btnBook: document.getElementById('btnBook'),
    btnOpenLegend: document.getElementById('btnOpenLegend'),
    btnCloseLegend: document.getElementById('btnCloseLegend'),
    legendModal: document.getElementById('legendModal'),
    lnkOpenPwa: document.getElementById('lnkOpenPwa'),
    pwaModal: document.getElementById('pwaModal'),
    pwaTutorialText: document.getElementById('pwaTutorialText'),
    btnClosePwa: document.getElementById('btnClosePwa'),
    btnNeverShowPwa: document.getElementById('btnNeverShowPwa'),
    donationModal: document.getElementById('donationModal'),
    btnDonateNow: document.getElementById('btnDonateNow'),
    btnCloseDonation: document.getElementById('btnCloseDonation'),
    bookingReminderModal: document.getElementById('bookingReminderModal'),
    btnAckBookingReminder: document.getElementById('btnAckBookingReminder'),
    footerBmcLink: document.querySelector('.bmc-footer-link')
};

const appState = new Proxy({
    startHour: initialHours.start,
    endHour: initialHours.end,
    selectedSeatId: null
}, {
    set(target, prop, value) {
        if (target[prop] === value) return true;
        target[prop] = value;
        updateMapState();
        if (prop === 'selectedSeatId') renderFavoritesBar();
        requestRender();
        return true;
    }
});

const canvas = document.getElementById('mapCanvas');
const ctx = canvas.getContext('2d', { alpha: false }); 
const tooltip = document.getElementById('canvasTooltip');

let mapState = { x: 0, y: 0, scale: 1 };
let dpr = window.devicePixelRatio || 1;

const C_BG = '#f8fafc';
const C_UNKNOWN = '#cbd5e1';
const C_BUSY = '#64748b';
const C_FREE = 'rgba(16, 185, 129, 0.8)';
const C_BORDER = 'rgba(255, 255, 255, 0.4)';
const C_SELECT = '#ffffff';
const C_PLUG = '#3b82f6';
const C_LIGHT = 'rgba(253, 224, 71, 0.4)';
const C_FAV = '#f59e0b';
const FAVORITES_STORAGE_KEY = 'bu_favorites';

function loadAllFavorites() {
    try {
        const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (e) {
        return {};
    }
}

function getSiteFavorites(siteSlug = currentSite.slug) {
    const all = loadAllFavorites();
    const list = all[siteSlug];
    return Array.isArray(list) ? list.map(String) : [];
}

function isFavoriteSeat(seatId) {
    if (seatId == null) return false;
    return getSiteFavorites().includes(String(seatId));
}

function toggleFavoriteSeat(seatId) {
    if (seatId == null) return;
    const id = String(seatId);
    const all = loadAllFavorites();
    const current = Array.isArray(all[currentSite.slug]) ? all[currentSite.slug].map(String) : [];
    const idx = current.indexOf(id);
    if (idx >= 0) {
        current.splice(idx, 1);
    } else {
        current.push(id);
    }
    if (current.length > 0) {
        all[currentSite.slug] = current;
    } else {
        delete all[currentSite.slug];
    }
    try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(all));
    } catch (e) {}
    renderFavoritesBar();
    updateActionBarUI();
    requestRender();
}

function renderFavoritesBar() {
    const bar = els.favoritesBar;
    if (!bar) return;

    const favIds = getSiteFavorites();
    if (favIds.length === 0 || SEATS.length === 0) {
        bar.replaceChildren();
        return;
    }

    const seatById = new Map(SEATS.map(s => [String(s.id), s]));
    const frag = document.createDocumentFragment();

    favIds.forEach(id => {
        const seat = seatById.get(id);
        if (!seat) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fav-pill' + (appState.selectedSeatId === seat.id ? ' selected' : '');
        const isCarrel = seat.id.toString().startsWith('Carrel');
        const shortName = isCarrel ? seat.id.replace('Carrel ', 'C') : seat.id;
        btn.title = isCarrel ? (seat.label || seat.id) : `Place ${seat.id}`;

        const dot = document.createElement('span');
        dot.className = `fav-dot ${seat.state || 'unknown'}`;

        const label = document.createElement('span');
        label.textContent = shortName;

        btn.append(dot, label);
        btn.addEventListener('click', () => {
            appState.selectedSeatId = seat.id;
            focusSeat(seat);
            requestRender();
        });
        frag.appendChild(btn);
    });

    bar.replaceChildren(frag);
}

let focusAnimId = null;

function cancelFocusAnimation() {
    if (focusAnimId) {
        cancelAnimationFrame(focusAnimId);
        focusAnimId = null;
    }
}

function focusSeat(seat) {
    if (!seat) return;
    cancelFocusAnimation();

    const viewW = els.viewport.clientWidth;
    const viewH = els.viewport.clientHeight;
    const baseScale = viewW / 1600;
    const targetScale = Math.max(mapState.scale, Math.min(3.5, baseScale * 3.6));

    const seatCx = seat.x + seat.w / 2;
    const seatCy = seat.y + seat.h / 2;
    const startX = mapState.x;
    const startY = mapState.y;
    const startScale = mapState.scale;

    mapState.scale = targetScale;
    mapState.x = (viewW / 2) - (seatCx * targetScale);
    mapState.y = (viewH * 0.42) - (seatCy * targetScale);
    clampMap();
    const targetX = mapState.x;
    const targetY = mapState.y;

    mapState.scale = startScale;
    mapState.x = startX;
    mapState.y = startY;

    const duration = 260;
    const startTime = performance.now();

    const step = (now) => {
        const t = Math.min(1, (now - startTime) / duration);
        const ease = 1 - Math.pow(1 - t, 3);
        mapState.scale = startScale + (targetScale - startScale) * ease;
        mapState.x = startX + (targetX - startX) * ease;
        mapState.y = startY + (targetY - startY) * ease;
        clampMap();
        requestRender();
        if (t < 1) {
            focusAnimId = requestAnimationFrame(step);
        } else {
            focusAnimId = null;
        }
    };
    focusAnimId = requestAnimationFrame(step);
}

function isRunningAsApp() {
    return (window.navigator.standalone === true) ||
           (window.matchMedia('(display-mode: standalone)').matches) ||
           (window.matchMedia('(display-mode: fullscreen)').matches) ||
           (window.matchMedia('(display-mode: minimal-ui)').matches) ||
           (document.referrer.includes('android-app://'));
}

function getMobileOS() {
    const ua = navigator.userAgent || navigator.vendor || window.opera;
    if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
        return 'ios';
    }
    if (/Android/.test(ua)) {
        return 'android';
    }
    return 'desktop';
}

function injectPwaTutorial() {
    const txtEl = els.pwaTutorialText;
    if (!txtEl) return;
    const os = getMobileOS();

    if (os === 'ios') {
        txtEl.innerHTML = `<b>Pour l'installer :</b><br>
        1. Clique sur l'icône <b>Partager</b> (le carré avec la flèche 📤 en bas ou en haut de l'écran).<br>
        2. Défile vers le bas et choisis <b>"Sur l'écran d'accueil"</b> 📲`;
    } else if (os === 'android') {
        txtEl.innerHTML = `<b>Pour l'installer :</b><br>
        1. Clique sur les <b>3 petits points</b> (⠇) en haut à droite.<br>
        2. Choisis <b>"Installer l'application"</b> ou <b>"Ajouter à l'écran d'accueil"</b> 📲`;
    }
}

function updateActionBarUI() {
    if (!appState.selectedSeatId) {
        els.actionBar.classList.remove('visible');
        return;
    }
    const clickedSeat = SEATS.find(s => s.id === appState.selectedSeatId);
    if (!clickedSeat) return;

    const isCarrel = clickedSeat.id.toString().startsWith("Carrel");
    els.barTitle.innerText = isCarrel ? (clickedSeat.label || clickedSeat.id) : ("Place " + clickedSeat.id);
    
    let availHtml = '';
    let btnClass = '';
    let btnText = '';

    if (clickedSeat.state === 'free') {
        availHtml = `<span style="color: #10b981;">${isCarrel ? 'Carré libre' : 'Place libre'}</span>`;
        btnClass = 'btn-primary';
        btnText = isCarrel ? 'Réserver le carré' : 'Réserver maintenant';
    } else if (clickedSeat.state === 'busy') {
        availHtml = `<span style="color: #ef4444;">${isCarrel ? 'Carré occupé' : 'Place occupée'}</span>`;
        btnClass = 'btn-secondary';
        btnText = 'Voir les disponibilités';
    } else {
        availHtml = `<span style="color: #94a3b8;">Données inconnues</span>`;
        btnClass = 'btn-disabled';
        btnText = 'Indisponible';
    }
    
    els.barAvailability.innerHTML = availHtml;

    let iconsHtml = '';
    if (clickedSeat.hasPlug) {
        iconsHtml += `<svg style="width:18px;height:18px;color:var(--plug-color);" title="Prise électrique individuelle" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="12" height="10" x="6" y="6" rx="2"/><path d="M12 16v6"/></svg>`;
    }
    if (clickedSeat.hasLight) {
        iconsHtml += `<svg style="width:18px;height:18px;color:#eab308;" title="Lampe de bureau" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2h8l4 10H4L8 2Z"/><path d="M12 12v6"/><path d="M8 22h8"/></svg>`;
    }
    if (clickedSeat.isComputer) {
        iconsHtml += `<svg style="width:18px;height:18px;color:#0ea5e9;" title="Poste avec ordinateur fixe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/></svg>`;
    }

    if (iconsHtml !== '') {
        els.barAmenities.innerHTML = `<span style="color:#cbd5e1;">|</span>` + iconsHtml;
    } else {
        els.barAmenities.innerHTML = '';
    }

    els.btnBook.className = `action-btn ${btnClass}`;
    els.btnBook.innerText = btnText;

    if (els.btnToggleFav) {
        const isFav = isFavoriteSeat(clickedSeat.id);
        els.btnToggleFav.classList.toggle('active', isFav);
        els.btnToggleFav.setAttribute('aria-pressed', isFav ? 'true' : 'false');
        const favLabel = isFav ? 'Retirer des favoris' : 'Ajouter aux favoris';
        els.btnToggleFav.setAttribute('aria-label', favLabel);
        els.btnToggleFav.title = favLabel;
    }

    els.actionBar.classList.add('visible');
}

/**
 * Loads the image from local path or cache
 */
async function fetchImageWithCache(url) {
    return new Promise((resolve) => {
        let settled = false;
        const done = () => {
            if (!settled) {
                settled = true;
                resolve();
            }
        };

        // Safety fallback timer to prevent app startup deadlock
        const safetyTimer = setTimeout(() => {
            console.warn("Délai d'attente dépassé pour l'image de la carte");
            done();
        }, 5000);

        const setupImage = (imgSrc, objectUrlToRevoke = null) => {
            mapImage.onload = () => {
                clearTimeout(safetyTimer);
                if (objectUrlToRevoke) {
                    try { URL.revokeObjectURL(objectUrlToRevoke); } catch (e) {}
                }
                done();
            };
            mapImage.onerror = () => {
                clearTimeout(safetyTimer);
                if (objectUrlToRevoke) {
                    try { URL.revokeObjectURL(objectUrlToRevoke); } catch (e) {}
                }
                console.error("Échec du chargement de l'image de la carte:", imgSrc);
                done();
            };
            mapImage.src = imgSrc;
        };

        const cacheName = 'bu-map-img-v3';
        if ('caches' in window) {
            caches.open(cacheName).then(async (cache) => {
                try {
                    const cachedRes = await cache.match(url);
                    if (cachedRes) {
                        const blob = await cachedRes.blob();
                        const objUrl = URL.createObjectURL(blob);
                        setupImage(objUrl, objUrl);
                        fetch(url).then(res => { if (res.ok) cache.put(url, res.clone()); }).catch(() => {});
                        return;
                    }
                } catch (e) {
                    console.warn("Erreur lecture CacheStorage:", e);
                }
                setupImage(url);
                fetch(url).then(res => { if (res.ok) cache.put(url, res.clone()); }).catch(() => {});
            }).catch(() => {
                setupImage(url);
            });
        } else {
            setupImage(url);
        }
    });
}

async function loadConfig() {
    const cacheKey = `bu_config_cache_${currentSite.slug}`;
    let cachedConfig = null;
    try {
        cachedConfig = localStorage.getItem(cacheKey);
    } catch (e) {}

    if (cachedConfig) {
        try {
            const parsed = JSON.parse(cachedConfig);
            const isStSerge = Object.keys(parsed).some(k => k.startsWith('3'));
            if (currentSite.slug === 'bua-provisoire-belle-beille' && isStSerge) {
                localStorage.removeItem(cacheKey);
                LOCATIONS = FALLBACK_CONFIGS[currentSite.slug];
            } else {
                LOCATIONS = parsed;
            }
            buildHitGrid();
            requestRender();
        } catch (e) {}
    } else if (FALLBACK_CONFIGS[currentSite.slug]) {
        LOCATIONS = FALLBACK_CONFIGS[currentSite.slug];
        buildHitGrid();
        requestRender();
    }
    
    try {
        const res = await fetch(`${API_BASE_URL}/api/config?site=${currentSite.slug}`);
        if (!res.ok) throw new Error(`Config HTTP ${res.status}`);
        const freshConfig = await res.json();

        // Safety guard: if backend worker hasn't been updated yet, it might return Saint-Serge keys (3xxx)
        const isStSergeConfig = Object.keys(freshConfig).some(k => k.startsWith('3'));
        if (currentSite.slug === 'bua-provisoire-belle-beille' && isStSergeConfig) {
            console.warn("Backend worker renvoie encore la config Saint-Serge pour Belle-Beille. Utilisation du fallback local.");
            LOCATIONS = FALLBACK_CONFIGS[currentSite.slug];
            buildHitGrid();
            updateMapState();
            requestRender();
            return;
        }

        const freshString = JSON.stringify(freshConfig);
        
        if (cachedConfig !== freshString) {
            LOCATIONS = freshConfig;
            try {
                localStorage.setItem(cacheKey, freshString);
            } catch (e) {
                console.warn("Impossible d'écrire la config dans localStorage:", e);
            }
            buildHitGrid();
            updateMapState();
            requestRender();
        }
    } catch (e) {
        if (!cachedConfig && !FALLBACK_CONFIGS[currentSite.slug]) showToast("Erreur config", true);
    }
}

const COOLDOWN_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;   // 7 days if dismissed
const COOLDOWN_SUPPORT_MS = 60 * 24 * 60 * 60 * 1000;  // 60 days (~2 months) if clicked support

function getTodayStr() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function getActiveDaysLog() {
    try {
        const raw = localStorage.getItem('bu_active_days_log');
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function trackActiveDay() {
    try {
        const todayStr = getTodayStr();
        let log = getActiveDaysLog();
        let totalCount = parseInt(localStorage.getItem('bu_active_days_count') || '0', 10);
        if (isNaN(totalCount) || totalCount < 0) totalCount = 0;

        const lastEntry = log.length > 0 ? log[log.length - 1] : null;

        if (!lastEntry || lastEntry.day !== todayStr) {
            totalCount += 1;
            log.push({ day: todayStr, booked: false });
            if (log.length > 10) {
                log = log.slice(-10);
            }
            localStorage.setItem('bu_last_active_day', todayStr);
            localStorage.setItem('bu_active_days_count', totalCount.toString());
            localStorage.setItem('bu_active_days_log', JSON.stringify(log));
        }

        return totalCount;
    } catch (e) {
        return 1;
    }
}

function recordBookingDay() {
    try {
        const todayStr = getTodayStr();
        let log = getActiveDaysLog();
        let entry = log.find(e => e.day === todayStr);
        if (!entry) {
            entry = { day: todayStr, booked: true };
            log.push(entry);
        } else {
            entry.booked = true;
        }
        if (log.length > 10) log = log.slice(-10);
        localStorage.setItem('bu_active_days_log', JSON.stringify(log));
    } catch (e) {}
}

function shouldShowBookingReminder(currentActiveDay) {
    try {
        const lastShownDay = parseInt(localStorage.getItem('bu_reminder_last_shown_day') || '0', 10);
        // Suppress for the next 2 active days (requires at least 3 active days difference to show again)
        if (lastShownDay > 0 && currentActiveDay < (lastShownDay + 3)) {
            return false;
        }

        const log = getActiveDaysLog();
        if (log.length < 5) {
            return false;
        }

        const last5Days = log.slice(-5);
        const bookedDaysCount = last5Days.filter(d => d.booked).length;

        return bookedDaysCount <= 1;
    } catch (e) {
        return false;
    }
}

function acknowledgeBookingReminder(currentActiveDay) {
    try {
        localStorage.setItem('bu_reminder_last_shown_day', currentActiveDay.toString());
    } catch (e) {}
}

function setDonationCooldown(durationMs) {
    try {
        const until = Date.now() + durationMs;
        localStorage.setItem('bu_donation_cooldown_until', until.toString());
    } catch (e) {}
}

function isDonationCooldownActive() {
    try {
        const now = Date.now();
        const cooldownUntil = parseInt(localStorage.getItem('bu_donation_cooldown_until') || '0', 10);
        if (!isNaN(cooldownUntil) && cooldownUntil > 0) {
            return now < cooldownUntil;
        }
        // Fallback for legacy key
        const legacyLastSeen = parseInt(localStorage.getItem('bu_donation_last_seen') || '0', 10);
        if (!isNaN(legacyLastSeen) && legacyLastSeen > 0) {
            return (now - legacyLastSeen) < COOLDOWN_DISMISS_MS;
        }
        return false;
    } catch (e) {
        return false;
    }
}

async function init() {
    resizeCanvas();
    window.addEventListener('resize', () => { resizeCanvas(); requestRender(); });

    const today = new Date();
    for (let i = 0; i < 4; i++) {
        let d = new Date(today);
        d.setDate(today.getDate() + i);
        const localDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        let t = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
        els.dp.add(new Option(t.charAt(0).toUpperCase() + t.slice(1), localDate));
    }
    refreshBounds(); // dp defaults to today; keep slider bounds in sync with day hours

    // Initialize site selector and document title
    if (els.siteSelector) {
        els.siteSelector.value = currentSite.slug;
        els.siteSelector.addEventListener('change', (e) => switchSite(e.target.value));
    }
    document.title = currentSite.pageTitle;

    // Load map for selected site
    await fetchImageWithCache(currentSite.mapSrc);
    mapBaseHeight = 1600 * (mapImage.naturalHeight / mapImage.naturalWidth);
    centerMap();

    await loadConfig();

    setupPointerEvents();
    setupSlider();
    setupLegendModal(); 

    // Wire up footer BMC link to apply the 60-day cooldown on proactive support
    els.footerBmcLink?.addEventListener('click', () => {
        setDonationCooldown(COOLDOWN_SUPPORT_MS);
    });

    const activeDays = trackActiveDay();
    let startupModalTriggered = false;

    // -------------------------------------------------------------
    // MODAL LIFECYCLE:
    // Priority 1: Booking Reminder (last 5 active days with <= 1 booked day, 2 active days cooldown)
    // Priority 2: Donation Modal (if activeDays >= 15 & random roll)
    // Priority 3: PWA Modal (if activeDays >= 4 & mobile & not app mode)
    // -------------------------------------------------------------

    // Booking Reminder Modal wiring
    if (els.bookingReminderModal) {
        const dismissReminder = () => {
            acknowledgeBookingReminder(activeDays);
            els.bookingReminderModal.classList.remove('visible');
        };

        els.btnAckBookingReminder?.addEventListener('click', dismissReminder);

        els.bookingReminderModal.addEventListener('click', (e) => {
            if (e.target === els.bookingReminderModal) {
                dismissReminder();
            }
        });

        if (shouldShowBookingReminder(activeDays)) {
            els.bookingReminderModal.classList.add('visible');
            startupModalTriggered = true;
        }
    }

    // Donation Modal wiring
    if (els.donationModal) {
        els.btnCloseDonation?.addEventListener('click', () => {
            setDonationCooldown(COOLDOWN_DISMISS_MS);
            els.donationModal.classList.remove('visible');
        });

        els.btnDonateNow?.addEventListener('click', () => {
            setDonationCooldown(COOLDOWN_SUPPORT_MS);
            window.open('https://www.buymeacoffee.com/hdbdt', '_blank', 'noopener,noreferrer');
            els.donationModal.classList.remove('visible');
        });

        els.donationModal.addEventListener('click', (e) => {
            if (e.target === els.donationModal) {
                setDonationCooldown(COOLDOWN_DISMISS_MS);
                els.donationModal.classList.remove('visible');
            }
        });

        if (!startupModalTriggered && activeDays >= 15 && !isDonationCooldownActive() && Math.random() < 0.3) {
            els.donationModal.classList.add('visible');
            setDonationCooldown(COOLDOWN_DISMISS_MS);
            startupModalTriggered = true;
        }
    }

    // PWA Modal wiring
    const os = getMobileOS();
    if (os === 'desktop') {
        if (els.lnkOpenPwa) els.lnkOpenPwa.style.display = 'none';
    } else if (els.pwaModal) {
        const lessFrequentFlag = localStorage.getItem('bu_pwa_less_frequent');

        if (els.lnkOpenPwa) {
            els.lnkOpenPwa.addEventListener('click', () => {
                els.legendModal.classList.remove('visible');
                injectPwaTutorial();

                if (els.btnNeverShowPwa) els.btnNeverShowPwa.style.display = 'none';

                els.pwaModal.classList.add('visible');
            });
        }

        els.btnClosePwa?.addEventListener('click', () => {
            els.pwaModal.classList.remove('visible');
        });

        els.btnNeverShowPwa?.addEventListener('click', () => {
            localStorage.setItem('bu_pwa_less_frequent', 'true');
            els.pwaModal.classList.remove('visible');
        });

        els.pwaModal.addEventListener('click', (e) => {
            if (e.target === els.pwaModal) {
                els.pwaModal.classList.remove('visible');
            }
        });

        // Show automatically starting from active day 4 (never in days 1-3), if not in app mode and no modal triggered
        if (activeDays >= 4 && !startupModalTriggered && !isRunningAsApp()) {
            const probability = lessFrequentFlag === 'true' ? 0.05 : 0.2;

            if (Math.random() < probability) {
                injectPwaTutorial();

                if (els.btnNeverShowPwa) els.btnNeverShowPwa.style.display = 'block';

                els.pwaModal.classList.add('visible');
            }
        }
    }

    // Debug preview helper: e.g. ?modal=reminder, ?modal=donation, ?modal=pwa
    const urlModal = new URLSearchParams(window.location.search).get('modal');
    if (urlModal === 'reminder') {
        els.bookingReminderModal?.classList.add('visible');
    } else if (urlModal === 'donation') {
        els.donationModal?.classList.add('visible');
    } else if (urlModal === 'pwa') {
        injectPwaTutorial();
        els.pwaModal?.classList.add('visible');
    }

    els.btnCloseAction.addEventListener('click', () => {
        appState.selectedSeatId = null;
    });

    els.btnToggleFav?.addEventListener('click', () => {
        if (appState.selectedSeatId) {
            toggleFavoriteSeat(appState.selectedSeatId);
        }
    });

    els.btnReload.addEventListener('click', () => {
        loadData(true);
        centerMap();
        requestRender();
    });

    els.dp.addEventListener('change', () => { 
        refreshBounds();
        clampWindowToBounds();
        updateSliderUI(); 
        loadData(); 
        updateTimeMarker();
    });
    
    els.btnBook.addEventListener('click', () => { 
        if (appState.selectedSeatId && !els.btnBook.classList.contains('btn-disabled')) {
            openBooking(appState.selectedSeatId); 
        }
    });

    loadData();
    updateSliderUI();
    startAnimationLoop(); 
    
    updateTimeMarker();
    setInterval(updateTimeMarker, 60000);
}

async function switchSite(siteSlug, updateUrl = true) {
    if (!SITES[siteSlug]) return;
    currentSite = SITES[siteSlug];
    MIN_HOUR = currentSite.minHour;
    MAX_HOUR = currentSite.maxHour;

    if (els.siteSelector) {
        els.siteSelector.value = currentSite.slug;
    }

    document.title = currentSite.pageTitle;

    if (updateUrl) {
        const shortParam = currentSite.slug === 'bua-provisoire-belle-beille' ? 'belle-beille' : 'st-serge';
        const newUrl = `${window.location.pathname}?bu=${shortParam}`;
        window.history.replaceState(null, '', newUrl);
    }

    try {
        localStorage.setItem('bu_selected_site', currentSite.slug);
    } catch (e) {}

    // Reset the time window for the new library (bounds depend on site + date).
    // When browsing a future date, start at opening instead of "now".
    refreshBounds();
    const fresh = getInitialHours(currentSite, els.dp.value, els.dp.value !== toLocalDateStr(new Date()));
    appState.startHour = fresh.start;
    appState.endHour = fresh.end;
    appState.selectedSeatId = null;

    els.actionBar?.classList.remove('visible');

    // Reload image and config
    await fetchImageWithCache(currentSite.mapSrc);
    mapBaseHeight = 1600 * (mapImage.naturalHeight / mapImage.naturalWidth);
    centerMap();

    await loadConfig();
    updateSliderUI();
    updateTimeMarker();
    loadData();
    requestRender();
}

function clampMap() {
    const viewW = els.viewport.clientWidth;
    const viewH = els.viewport.clientHeight;
    const cssMapW = 1600 * mapState.scale;
    const cssMapH = mapBaseHeight * mapState.scale;
    
    mapState.x = Math.max((viewW / 2) - cssMapW, Math.min(viewW / 2, mapState.x));
    mapState.y = Math.max((viewH / 2) - cssMapH, Math.min(viewH / 2, mapState.y));
}

function updateTimeMarker() {
    const now = new Date();
    const localToday = toLocalDateStr(now);
    
    if (els.dp.value === localToday) {
        const dec = now.getHours() + (now.getMinutes() / 60); 
        const bounds = getDayBounds(currentSite, els.dp.value);
        if (!bounds) {
            els.nowMarker.style.display = 'none';
            return;
        }
        const [start, end] = bounds;
        if (end > start && dec >= start && dec <= end) { 
            els.nowMarker.style.left = (((dec - start) / (end - start)) * 100) + '%'; 
            els.nowMarker.style.display = 'block'; 
            return; 
        }
    } 
    els.nowMarker.style.display = 'none';
}

function drawDemo(type = 'default') {
    const dCanvas = document.getElementById('demoCanvas');
    const dCtx = dCanvas.getContext('2d');
    dCtx.clearRect(0, 0, 160, 160);

    const pad = 12, gap = 8, size = 64; 
    const boxWidth = (size * 2) + gap;

    if (type === 'light') {
        dCtx.fillStyle = C_LIGHT;
        dCtx.shadowColor = C_LIGHT;
        dCtx.shadowBlur = 20; 
        dCtx.fillRect(pad - 4, pad - 4, boxWidth + 8, boxWidth + 8);
        dCtx.shadowBlur = 0;
    }

    if (type === 'plug') {
        dCtx.strokeStyle = C_PLUG;
        dCtx.lineWidth = 6;
        dCtx.strokeRect(pad - 6, pad - 6, boxWidth + 12, boxWidth + 12);
    }

    const states = ['free', 'busy', 'busy', 'free'];
    if (type === 'unknown') states.fill('unknown');
    if (type === 'busy') states.fill('busy');
    if (type === 'free') states.fill('free');

    dCtx.lineWidth = 2;
    dCtx.strokeStyle = C_BORDER;

    for (let i = 0; i < 4; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = pad + col * (size + gap);
        const y = pad + row * (size + gap);

        let fill = C_UNKNOWN;
        if (states[i] === 'busy') fill = C_BUSY;
        if (states[i] === 'free') fill = C_FREE;

        dCtx.fillStyle = fill;
        dCtx.beginPath();
        dCtx.roundRect(x, y, size, size, 4);
        dCtx.fill();
        
        if (states[i] === 'free') {
            dCtx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            dCtx.stroke();
        } else {
            dCtx.strokeStyle = C_BORDER;
            dCtx.stroke();
        }
    }
}

function setupLegendModal() {
    els.btnOpenLegend.addEventListener('click', () => els.legendModal.classList.add('visible'));
    els.btnCloseLegend.addEventListener('click', () => els.legendModal.classList.remove('visible'));
    els.legendModal.addEventListener('click', (e) => {
        if (e.target === els.legendModal) els.legendModal.classList.remove('visible');
    });

    const interactives = document.querySelectorAll('.leg-interactive');
    drawDemo('default');

    interactives.forEach(item => {
        const type = item.dataset.type;
        item.addEventListener('pointerenter', () => drawDemo(type));
        item.addEventListener('pointerleave', () => drawDemo('default'));
        item.addEventListener('pointercancel', () => drawDemo('default'));
    });
}

function buildHitGrid() {
    SEATS = [];
    const BASE_W = 1600;
    const BASE_H = mapBaseHeight;

    Object.values(LOCATIONS).forEach(g => {
        let { id, ids: groupIds, start, end, direction = 'horizontal', label, layout, invert, flip, x, y, w, h } = g;
        
        let ids = [];
        if (id) ids = [id.toString()];
        else if (groupIds) ids = [...groupIds];
        else if (start !== undefined && end !== undefined) {
            const c = parseInt(end) - parseInt(start) + 1;
            for (let i = 0; i < c; i++) ids.push((parseInt(start) + i).toString());
        } else return;

        if (ids.length === 0) return;

        const boxX = (x / 100) * BASE_W;
        const boxY = (y / 100) * BASE_H;
        const boxW = (w / 100) * BASE_W;
        const boxH = (h / 100) * BASE_H;

        const isDouble = layout === 'double';
        let cols = 1, rows = 1;
        
        if (direction === 'horizontal') {
            rows = isDouble ? 2 : 1; cols = isDouble ? Math.ceil(ids.length / 2) : ids.length;
        } else {
            cols = isDouble ? 2 : 1; rows = isDouble ? Math.ceil(ids.length / 2) : ids.length;
        }

        if (isDouble) {
            const m = Math.ceil(ids.length / 2);
            const A = ids.slice(0, m), B = ids.slice(m);
            let first, second;
            if (invert) { first = [...B].reverse(); second = [...A]; }
            else { first = [...A]; second = [...B].reverse(); }
            if (flip) { first.reverse(); second.reverse(); }
            ids = [...first, ...second];
        } else if (invert || flip) ids.reverse();

        const GAP = 2;
        const seatW = (boxW - (GAP * (cols - 1))) / cols;
        const seatH = (boxH - (GAP * (rows - 1))) / rows;

        ids.forEach((seatId, index) => {
            let col = direction === 'horizontal' ? (index % cols) : Math.floor(index / rows);
            let row = direction === 'horizontal' ? Math.floor(index / cols) : (index % rows);

            SEATS.push({
                id: seatId, boxStartId: ids[0], label: label || seatId,
                x: boxX + (col * (seatW + GAP)), y: boxY + (row * (seatH + GAP)), w: seatW, h: seatH,
                boxX: boxX, boxY: boxY, boxW: boxW, boxH: boxH, 
                state: 'skeleton', hasPlug: false, hasLight: false
            });
        });
    });
    renderFavoritesBar();
}

function isDateSunday(dateStr) {
    if (!dateStr) return false;
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return false;
    return new Date(parts[0], parts[1] - 1, parts[2]).getDay() === 0;
}

async function loadData(force = false, retryCount = 0) {
    isFetchingData = true;
    startAnimationLoop();
    
    SEATS.forEach(s => s.state = 'skeleton');
    els.btnReload.style.opacity = '0.5';
    
    try {
        const forceParam = force ? '&force=true' : '';
        const url = `${API_BASE_URL}/api/load_day?site=${currentSite.slug}&date=${encodeURIComponent(els.dp.value)}${forceParam}`;
        const res = await fetch(url);
        if (res.status === 503) {
            if (retryCount < 3) {
                const delay = Math.min(8000, 2000 * Math.pow(2, retryCount));
                setTimeout(() => loadData(force, retryCount + 1), delay);
                return;
            }
            throw new Error("Service indisponible");
        }
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        
        if (Object.keys(data).length === 0) {
            SEATS.forEach(s => s.state = 'unknown');
            showToast("Fermé", true);
        } else {
            AVAILABILITY = data;
            showToast("À jour", false);
        }
    } catch (e) {
        SEATS.forEach(s => s.state = 'unknown');
        showToast("Erreur", true);
    }
    
    isFetchingData = false;
    els.btnReload.style.opacity = '1';
    updateMapState();
    renderFavoritesBar();
    requestRender();
}

function updateMapState() {
    if (Object.keys(AVAILABILITY).length === 0) return;
    const isSunday = isDateSunday(els.dp.value);
    const s = Math.min(appState.startHour, appState.endHour);
    const e = Math.max(appState.startHour, appState.endHour);
    const reqSlots = [];
    const step = currentSite.step || 1;
    
    if (s === e) {
        const slotTime = (s >= MAX_HOUR) ? Math.max(MIN_HOUR, s - step) : s;
        reqSlots.push(formatTime(slotTime, isSunday));
    } else {
        for (let t = s; t < e - 0.01; t += step) {
            const cleanT = Math.round(t * 100) / 100;
            reqSlots.push(formatTime(cleanT, isSunday));
        }
    }

    SEATS.forEach(seat => {
        const d = AVAILABILITY[seat.id];
        const gD = AVAILABILITY[seat.boxStartId];
        
        if (d) {
            seat.hasPlug = !!d.hasPlug;
            seat.hasLight = !!d.hasLight;
            seat.isComputer = !!d.isComputer;
            seat.isGroup = !!d.isGroup;
            seat.capacity = d.capacity || 1;
            const isFree = reqSlots.length > 0 && reqSlots.every(r => d.slots.includes(r));
            seat.state = isFree ? 'free' : 'busy';
        } else if (gD) {
            seat.hasPlug = !!gD.hasPlug;
            seat.hasLight = !!gD.hasLight;
            seat.isComputer = !!gD.isComputer;
            seat.isGroup = !!gD.isGroup;
            seat.capacity = gD.capacity || 1;
            seat.state = 'unknown';
        } else {
            seat.state = 'unknown';
        }
    });
    updateActionBarUI();
    renderFavoritesBar();
}

let renderPending = false;
let animId = null;

function resizeCanvas() {
    dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    
    ctx.fillStyle = C_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function centerMap() {
    cancelFocusAnimation();
    const viewW = els.viewport.clientWidth;
    mapState.scale = viewW / 1600;
    mapState.x = 0;
    mapState.y = Math.max(0, (els.viewport.clientHeight - (mapBaseHeight * mapState.scale)) / 2);
    clampMap();
}

function requestRender() {
    if (!renderPending && !isFetchingData) {
        renderPending = true;
        requestAnimationFrame(() => { renderPending = false; draw(); });
    }
}

function startAnimationLoop() {
    if (animId) return;
    const loop = () => {
        draw();
        if (isFetchingData) animId = requestAnimationFrame(loop);
        else animId = null;
    };
    animId = requestAnimationFrame(loop);
}

function drawStar(targetCtx, cx, cy, outerR, innerR) {
    targetCtx.beginPath();
    for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        if (i === 0) targetCtx.moveTo(px, py);
        else targetCtx.lineTo(px, py);
    }
    targetCtx.closePath();
}

function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = C_BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.setTransform(mapState.scale * dpr, 0, 0, mapState.scale * dpr, mapState.x * dpr, mapState.y * dpr);

    if (mapImage.complete) {
        ctx.drawImage(mapImage, 0, 0, 1600, mapBaseHeight);
    }

    const now = Date.now();
    const drawnPlugs = new Set();
    const drawnLights = new Set();
    const favSet = new Set(getSiteFavorites());

    ctx.lineWidth = 3;
    SEATS.forEach(s => {
        if (s.hasPlug && !drawnPlugs.has(s.boxStartId)) {
            ctx.strokeStyle = C_PLUG;
            ctx.strokeRect(s.boxX - 3, s.boxY - 3, s.boxW + 6, s.boxH + 6);
            drawnPlugs.add(s.boxStartId);
        }
        if (s.hasLight && !drawnLights.has(s.boxStartId)) {
            ctx.fillStyle = C_LIGHT;
            ctx.shadowColor = C_LIGHT;
            ctx.shadowBlur = 20;
            ctx.fillRect(s.boxX, s.boxY, s.boxW, s.boxH);
            ctx.shadowBlur = 0; 
            drawnLights.add(s.boxStartId);
        }
    });

    ctx.lineWidth = 1;
    ctx.strokeStyle = C_BORDER;

    SEATS.forEach(s => {
        let scaleOffset = 0;
        let isSelected = appState.selectedSeatId === s.id;
        let isHovered = hoveredSeatId === s.id;

        if (isSelected || isHovered) {
            scaleOffset = -2;
            ctx.strokeStyle = C_SELECT;
            ctx.shadowColor = 'rgba(0,0,0,0.2)';
            ctx.shadowBlur = 6;
        } else {
            ctx.strokeStyle = C_BORDER;
            ctx.shadowBlur = 0;
        }

        if (s.state === 'skeleton') {
            ctx.fillStyle = C_UNKNOWN;
            ctx.beginPath();
            ctx.roundRect(s.x + scaleOffset, s.y + scaleOffset, s.w - (scaleOffset*2), s.h - (scaleOffset*2), 2);
            ctx.fill();

            const delayCalc = ((100 - (s.x/16)) + (100 - (s.y/(mapBaseHeight/100))));
            const phase = (now / 1500 * Math.PI * 2) - (delayCalc * 0.05);
            const alpha = (Math.sin(phase) + 1) / 2;
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.85})`;
        } else {
            if (s.state === 'busy') ctx.fillStyle = C_BUSY;
            else if (s.state === 'free') ctx.fillStyle = C_FREE;
            else ctx.fillStyle = C_UNKNOWN;
        }

        ctx.beginPath();
        ctx.roundRect(s.x + scaleOffset, s.y + scaleOffset, s.w - (scaleOffset*2), s.h - (scaleOffset*2), 2);
        ctx.fill();
        ctx.stroke();

        if (s.id.toString().startsWith("Carrel") && s.state !== 'skeleton') {
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const shortLabel = s.id.replace('Carrel ', 'C');
            ctx.fillText(shortLabel, s.x + s.w / 2, s.y + s.h / 2);
        }

        if (favSet.has(String(s.id))) {
            const outerR = Math.max(4, Math.min(7.5, Math.min(s.w, s.h) * 0.24));
            const innerR = outerR * 0.46;
            const cx = s.x + s.w - outerR - 2;
            const cy = s.y + outerR + 2;
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.fillStyle = C_FAV;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            drawStar(ctx, cx, cy, outerR, innerR);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    });
}

function getSeatAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const wX = (clientX - r.left - mapState.x) / mapState.scale;
    const wY = (clientY - r.top - mapState.y) / mapState.scale;

    for (let i = 0; i < SEATS.length; i++) {
        const s = SEATS[i];
        if (wX >= s.x && wX <= s.x + s.w && wY >= s.y && wY <= s.y + s.h) {
            return s;
        }
    }
    return null;
}

function setupPointerEvents() {
    const pointers = new Map();
    let startX = 0, startY = 0, sD = 0, sS = 1, sVX = 0, sVY = 0;
    let wasDragging = false;
    
    let pointerHistory = [];
    let inertiaAnimId = null;

    let lastTouchTap = { x: 0, y: 0, t: 0, prevSelectedSeatId: null };
    let oneHandZoomPointerId = null;
    let zoomAnchorClientY = 0;
    let zoomAnchorX = 0;
    let zoomAnchorY = 0;
    let zoomStartScale = 1;
    let zoomStartVX = 0;
    let zoomStartVY = 0;
    let oneHandZoomDidDrag = false;

    canvas.addEventListener('wheel', e => {
        e.preventDefault();
        cancelFocusAnimation();
        cancelAnimationFrame(inertiaAnimId);
        mapState.x -= e.deltaX;
        mapState.y -= e.deltaY;
        clampMap();
        requestRender();
    }, { passive: false });

    canvas.addEventListener('pointerdown', e => {
        if (oneHandZoomPointerId !== null) return;

        cancelFocusAnimation();
        cancelAnimationFrame(inertiaAnimId);

        if (pointers.size === 0 && e.pointerType === 'touch') {
            const now = performance.now();
            if (now - lastTouchTap.t <= 300 && Math.hypot(e.clientX - lastTouchTap.x, e.clientY - lastTouchTap.y) <= 35) {
                canvas.setPointerCapture(e.pointerId);
                oneHandZoomPointerId = e.pointerId;
                oneHandZoomDidDrag = false;
                zoomAnchorClientY = e.clientY;
                const r = canvas.getBoundingClientRect();
                zoomAnchorX = e.clientX - r.left;
                zoomAnchorY = e.clientY - r.top;
                zoomStartScale = mapState.scale;
                zoomStartVX = zoomAnchorX - mapState.x;
                zoomStartVY = zoomAnchorY - mapState.y;
                lastTouchTap.t = 0;
                return;
            }
        }

        pointers.set(e.pointerId, e);
        canvas.setPointerCapture(e.pointerId);
        
        if (pointers.size === 1) { 
            startX = e.clientX; startY = e.clientY; 
            pointerHistory = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
        } else {
            pointerHistory = []; 
            lastTouchTap.t = 0;
        }
        wasDragging = false;

        const pts = Array.from(pointers.values());
        if (pts.length === 1) {
            sVX = pts[0].clientX - mapState.x;
            sVY = pts[0].clientY - mapState.y;
        } else if (pts.length === 2) {
            sD = Math.hypot(pts[0].clientX - pts[1].clientX, pts[0].clientY - pts[1].clientY);
            sS = mapState.scale;
            sVX = ((pts[0].clientX + pts[1].clientX)/2) - mapState.x;
            sVY = ((pts[0].clientY + pts[1].clientY)/2) - mapState.y;
        }
    });

    canvas.addEventListener('pointermove', e => {
        if (oneHandZoomPointerId !== null) {
            if (e.pointerId !== oneHandZoomPointerId) return;
            const dy = e.clientY - zoomAnchorClientY;
            if (!oneHandZoomDidDrag && Math.abs(dy) > 4) {
                oneHandZoomDidDrag = true;
                tooltip.classList.remove('visible');
                if (appState.selectedSeatId !== lastTouchTap.prevSelectedSeatId) {
                    appState.selectedSeatId = lastTouchTap.prevSelectedSeatId;
                }
            }
            if (oneHandZoomDidDrag) {
                const factor = Math.exp(-dy * 0.008);
                const newScale = Math.max(0.1, Math.min(zoomStartScale * factor, 4));
                const actualRatio = newScale / zoomStartScale;
                mapState.scale = newScale;
                mapState.x = zoomAnchorX - (zoomStartVX * actualRatio);
                mapState.y = zoomAnchorY - (zoomStartVY * actualRatio);
                clampMap();
                requestRender();
            }
            return;
        }

        if (pointers.size === 0 && e.pointerType === 'mouse') {
            const hovered = getSeatAt(e.clientX, e.clientY);
            const newId = hovered ? hovered.id : null;
            if (hoveredSeatId !== newId) {
                hoveredSeatId = newId;
                canvas.style.cursor = hovered ? 'pointer' : 'grab';
                if (hovered) {
                    tooltip.innerText = (isFavoriteSeat(hovered.id) ? '★ ' : '') + hovered.label;
                    tooltip.classList.add('visible');
                } else {
                    tooltip.classList.remove('visible');
                }
                requestRender();
            }
            if (hoveredSeatId) {
                tooltip.style.left = e.clientX + 'px';
                tooltip.style.top = (e.clientY - 15) + 'px';
            }
        }

        if (!pointers.has(e.pointerId)) return;
        pointers.set(e.pointerId, e);
        
        const pts = Array.from(pointers.values());
        if (pts.length === 2) {
            wasDragging = true;
            tooltip.classList.remove('visible');
            const cD = Math.hypot(pts[0].clientX - pts[1].clientX, pts[0].clientY - pts[1].clientY);
            const rS = cD / sD;
            mapState.scale = Math.max(0.1, Math.min(sS * rS, 4));
            mapState.x = ((pts[0].clientX + pts[1].clientX)/2) - (sVX * rS);
            mapState.y = ((pts[0].clientY + pts[1].clientY)/2) - (sVY * rS);
            clampMap();
            requestRender();
        } else if (pts.length === 1) {
            const nowTime = performance.now();
            pointerHistory.push({ x: pts[0].clientX, y: pts[0].clientY, t: nowTime });
            pointerHistory = pointerHistory.filter(p => nowTime - p.t <= 100);

            const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
            if (dist > 5) wasDragging = true;
            
            if (wasDragging) {
                tooltip.classList.remove('visible');
                mapState.x = pts[0].clientX - sVX;
                mapState.y = pts[0].clientY - sVY;
                clampMap();
                requestRender();
            }
        }
    });

    const handleUp = e => {
        if (oneHandZoomPointerId !== null) {
            if (e.pointerId !== oneHandZoomPointerId) return;
            oneHandZoomPointerId = null;
            oneHandZoomDidDrag = false;
            return;
        }

        pointers.delete(e.pointerId);
        
        if (!wasDragging && (e.pointerType !== 'mouse' || pointers.size === 0)) {
            const prevSelectedSeatId = appState.selectedSeatId;
            const clickedSeat = getSeatAt(e.clientX, e.clientY);
            if (clickedSeat) {
                appState.selectedSeatId = clickedSeat.id;
            } else {
                appState.selectedSeatId = null;
            }
            if (e.pointerType === 'touch') {
                lastTouchTap = { x: e.clientX, y: e.clientY, t: performance.now(), prevSelectedSeatId };
            } else {
                lastTouchTap.t = 0;
            }
            requestRender();
        } else if (wasDragging) {
            lastTouchTap.t = 0;
        }

        if (wasDragging && pointers.size === 0) {
            const nowTime = performance.now();
            pointerHistory = pointerHistory.filter(p => nowTime - p.t <= 100);
            
            let vX = 0, vY = 0;
            if (pointerHistory.length > 1) {
                const first = pointerHistory[0];
                const last = pointerHistory[pointerHistory.length - 1];
                const dt = last.t - first.t;
                
                if (dt > 0 && (nowTime - last.t) < 50) {
                    vX = ((last.x - first.x) / dt) * 16.6; 
                    vY = ((last.y - first.y) / dt) * 16.6;
                }
            }

            const friction = 0.95; 
            const applyInertia = () => {
                if (Math.abs(vX) > 0.1 || Math.abs(vY) > 0.1) {
                    mapState.x += vX;
                    mapState.y += vY;
                    
                    const viewW = els.viewport.clientWidth;
                    const viewH = els.viewport.clientHeight;
                    const cssMapW = 1600 * mapState.scale;
                    const cssMapH = mapBaseHeight * mapState.scale;
                    const minX = (viewW / 2) - cssMapW;
                    const maxX = viewW / 2;
                    const minY = (viewH / 2) - cssMapH;
                    const maxY = viewH / 2;

                    if (mapState.x <= minX || mapState.x >= maxX) vX = 0;
                    if (mapState.y <= minY || mapState.y >= maxY) vY = 0;

                    clampMap();
                    vX *= friction;
                    vY *= friction;
                    requestRender();
                    inertiaAnimId = requestAnimationFrame(applyInertia);
                }
            };
            inertiaAnimId = requestAnimationFrame(applyInertia);
        }

        if (pointers.size > 0) {
            const pts = Array.from(pointers.values());
            sVX = pts[0].clientX - mapState.x;
            sVY = pts[0].clientY - mapState.y;
        }
    };

    canvas.addEventListener('pointerup', handleUp);
    canvas.addEventListener('pointercancel', handleUp);
}

function formatTime(h, isSun) {
    if (currentSite.slug === 'bua-provisoire-belle-beille') {
        const hour = Math.floor(h);
        const mins = Math.round((h - hour) * 60);
        return (hour < 10 ? '0' + hour : hour) + ':' + (mins < 10 ? '0' + mins : mins);
    }
    return (h < 10 ? '0' + h : h) + (isSun ? ':00' : ':30');
}
function showToast(msg, err) { els.toast.innerText = msg; els.toast.style.background = err ? '#ef4444' : '#22c55e'; els.toast.classList.add('visible'); setTimeout(() => els.toast.classList.remove('visible'), 4000); }
function openBooking(num) {
    recordBookingDay();
    const d = AVAILABILITY[num];
    if (!d) return;
    const typeId = encodeURIComponent(d.typeId || currentSite.defaultTypeId || "245");
    const dateVal = encodeURIComponent(els.dp.value);
    const resId = encodeURIComponent(d.resourceId || num);
    window.open(`https://affluences.com/fr/sites/${currentSite.slug}/reservation?type=${typeId}&date=${dateVal}&resource=${resId}`, '_blank', 'noopener,noreferrer');
}

function updateSliderUI() {
    const isSun = isDateSunday(els.dp.value);
    const pS = ((appState.startHour - MIN_HOUR) / (MAX_HOUR - MIN_HOUR)) * 100;
    const pE = ((appState.endHour - MIN_HOUR) / (MAX_HOUR - MIN_HOUR)) * 100;
    els.thS.style.left = pS + '%'; els.thE.style.left = pE + '%';
    els.fill.style.left = Math.min(pS, pE) + '%'; els.fill.style.width = Math.abs(pE - pS) + '%';
    els.lblStart.innerText = formatTime(Math.min(appState.startHour, appState.endHour), isSun);
    els.lblEnd.innerText = formatTime(Math.max(appState.startHour, appState.endHour), isSun);
    updateMapState();
    requestRender();
}

function setupSlider() {
    let activeThumb = null;
    const getH = x => {
        const r = els.slider.getBoundingClientRect();
        const raw = MIN_HOUR + Math.max(0, Math.min(1, (x - r.left)/r.width)) * (MAX_HOUR - MIN_HOUR);
        const step = currentSite.step || 1;
        return Math.round(raw / step) * step;
    };
    const move = e => { if(!activeThumb) return; const h = getH(e.clientX); if(activeThumb === 'S') appState.startHour = h; else appState.endHour = h; updateSliderUI(); };
    const up = e => { activeThumb = null; els.slider.releasePointerCapture(e.pointerId); els.slider.removeEventListener('pointermove', move); els.slider.removeEventListener('pointerup', up); els.slider.removeEventListener('pointercancel', up); };
    
    els.slider.addEventListener('pointerdown', e => {
        els.slider.setPointerCapture(e.pointerId);
        const h = getH(e.clientX);
        if (Math.abs(h - appState.startHour) < Math.abs(h - appState.endHour)) { activeThumb = 'S'; appState.startHour = h; }
        else { activeThumb = 'E'; appState.endHour = h; }
        updateSliderUI();
        els.slider.addEventListener('pointermove', move);
        els.slider.addEventListener('pointerup', up);
        els.slider.addEventListener('pointercancel', up);
    });
}

// Start
init();