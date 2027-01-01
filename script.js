/* ==========================================================================
   DASHER TRACKER HQ — MULTI-YEAR VAULT & COMMAND ENGINE (v7.3.0)
   ========================================================================== */

const APP_VERSION = '7.3.0';
const AUTO_RELOAD_TS_KEY = 'dasher_last_auto_reload_ts';
let appUpdateDetectedVersion = null;
let appUpdateBannerDismissed = false;
let appSwUpdatePendingReload = false;
const GIS_TOKEN_STORAGE_KEY = 'dasher_gis_token_v1';
const LIVE_SHIFT_KEY = 'dasher_live_shift_v1';
const GOALS_CACHE_KEY = 'dasher_goals_v1';
const GOALS_METRIC_KEY = 'dasher_goals_metric_v1';
const CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRoAqn4EkIAKojVQfFSHV5X09dbVGDnAGtogqspyJYimWfsLr6XjQr_wDp3P8E7sOfjPNLsyor4ugdR/pub?gid=1708220782&single=true&output=csv';
const API_BASE_URL = 'https://script.google.com/macros/s/AKfycbzzbvpir7nq_NPc-6dXq1pTMtiFo2XnghByrxW91TrDGKEYZ2V3262Gtk9QZw9veGA/exec';
const EXPENSES_API_URL = `${API_BASE_URL}?action=getExpenses`;
const VAULT_API_URL = `${API_BASE_URL}?action=getVaultData`;
const FIREBASE_DB_URL = 'https://dasher-tracker-hq-default-rtdb.firebaseio.com';
const VISITOR_API_URL = `${FIREBASE_DB_URL}/telemetry`;
const CACHE_KEY = 'dasher_tracker_data_v15';
const CACHE_TIME_KEY = 'dasher_tracker_time_v15';
const VAULT_CACHE_KEY = 'dasher_tracker_vault_v15';
const ADMIN_AUTH_STORAGE_KEY = 'dasher_hq_admin_auth_v2';
const ADMIN_IDENTITY_HASH = '9788f516fc5ba1be1edb34d62bceceb51ad979343df7d64d144b66e5293703e7';
const IRS_MILEAGE_RATES = { 2024: 0.67, 2025: 0.70, 2026: 0.725, 2027: 0.725 };
const IRS_MILEAGE_RATE = 0.725; // Current default (2026 IRS Standard Business Mileage Rate)

function getIrsMileageRate(year) {
    const y = Number(year);
    if (!isNaN(y) && IRS_MILEAGE_RATES[y] !== undefined) return IRS_MILEAGE_RATES[y];
    if (!isNaN(y) && y >= 2026) return 0.725;
    if (!isNaN(y) && y === 2025) return 0.70;
    if (!isNaN(y) && y > 0 && y <= 2024) return 0.67;
    return 0.725;
}

function formatIrsRateShort(rate) {
    const r = Number(rate || 0.725);
    const s = r.toFixed(3);
    return s.endsWith('0') ? `$${r.toFixed(2)}` : `$${s}`;
}

// Dedicated Dasher Tracker Firebase Project Config (dasher-tracker-hq DB + Hosting)
const DASHER_FIREBASE_CONFIG = {
    apiKey: "AIzaSyAG37Lqje4w_GAXj4hp6Tg9td2CZvAmFfc",
    authDomain: "dasher-tracker-hq.firebaseapp.com",
    databaseURL: FIREBASE_DB_URL,
    projectId: "dasher-tracker-hq",
    storageBucket: "dasher-tracker-hq.firebasestorage.app",
    messagingSenderId: "1093952301206",
    appId: "1:1093952301206:web:9b9e6824a2cbc866813ab7"
};

// Active Google OAuth Identity Provider Config (bdc-vault with dashertracker.web.app authorized)
const DASHER_AUTH_CONFIG = {
    apiKey: "AIzaSyDd-YKspjMz-lWUWCdBe1zplzNCDWsM1mA",
    authDomain: "bdc-vault.firebaseapp.com",
    projectId: "bdc-vault",
    storageBucket: "bdc-vault.firebasestorage.app",
    messagingSenderId: "119058571389",
    appId: "1:119058571389:web:107cafd0ea4c19823cd114"
};
const GOOGLE_OAUTH_CLIENT_ID = "119058571389-1lamgkkr458n3haarhctrdp89ocg4q5e.apps.googleusercontent.com";

let dasherAuthApp = null;
try {
    if (typeof firebase !== 'undefined') {
        if (!firebase.apps || firebase.apps.length === 0) {
            firebase.initializeApp(DASHER_FIREBASE_CONFIG);
        }
        dasherAuthApp = firebase.initializeApp(DASHER_AUTH_CONFIG, 'dasherAuth');
    }
} catch (e) {}

function getDasherAuthInstance() {
    if (typeof firebase === 'undefined' || !firebase.auth) return null;
    try {
        if (!dasherAuthApp) {
            const existing = (firebase.apps || []).find(a => a.name === 'dasherAuth');
            dasherAuthApp = existing || firebase.initializeApp(DASHER_AUTH_CONFIG, 'dasherAuth');
        }
        return firebase.auth(dasherAuthApp);
    } catch (e) {
        return firebase.auth();
    }
}

// Fallback Starter Gear & Upkeep Data
const DASHER_GEAR_ITEMS = [
    { name: "Commercial Insulated Catering Bag", desc: "Heavy duty thermal pack for large pizza & catering orders", cost: 45.00, icon: "🛍️" },
    { name: "6-Cup Heavy Duty Drink Carrier Caddy", desc: "Spill-proof insulated multi-beverage organizer", cost: 24.99, icon: "🥤" },
    { name: "MagSafe Wireless Auto-Clamping Phone Mount", desc: "Fast 15W Qi wireless charging cockpit cradle", cost: 29.99, icon: "📱" },
    { name: "Dual Dash Cam (Front 4K + Cabin 1080p)", desc: "Dispute protection, night vision & parking guard", cost: 79.99, icon: "📹" },
    { name: "Braided Fast Charge Cables & 12V Car Hub", desc: "USB-C PD high-durability charging bundle", cost: 14.99, icon: "🔌" }
];

const VEHICLE_MAINTENANCE_ITEMS = [
    { name: "All-Season Delivery Tires (Pair + Balance)", desc: "High-mileage tread life & wet weather traction", cost: 480.00, icon: "🛞" },
    { name: "Full Synthetic Oil Change & Filter", desc: "Mobil 1 0W-20 & OEM multipoint vehicle safety inspection", cost: 65.00, icon: "🛢️" },
    { name: "Ceramic Brake Pads & Rotor Resurfacing", desc: "Front brake pad replacement for stop-and-go city routes", cost: 160.00, icon: "🛑" },
    { name: "Silicone Heavy Weather Wiper Blades", desc: "All-weather streak-free beam wiper blade pair", cost: 35.00, icon: "🌧️" }
];

const MONTH_ORDER = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

let cachedChartData = null;
let currentChartType = 'line';
let earningsChartInstance = null;
let liveExpensesData = null;
let cachedSummaryEarnings = null;
let cachedSummaryGas = null;
let cachedRawCsvData = null;
let liveVaultData = { years: [2026], shifts: [], gas: [], expenses: [] };
let currentVaultYear = 'all';
let expandedMonths = {};
let currentAdminUser = null;
let gisTokenState = null;
let lastFinancialSummary = null;
let latestRatingsState = {
    lifetime: 0,
    customerRating: 5.0,
    overallRating: 100,
    stars5: 0,
    stars4: 0,
    stars3: 0,
    stars2: 0,
    stars1: 0,
    communication: 0,
    orderHandling: 0,
    instructions: 0,
    friendliness: 0,
    aboveBeyond: 0
};

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

let isFetchingExpenses = false;
let isFetchingVault = false;

async function checkForAppUpdate(isManual = false) {
    try {
        if (isManual && 'serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistration().then(reg => {
                if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
            }).catch(() => {});
        }
        const res = await fetch(`./version.json?_t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) {
            if (isManual && typeof showHqToast === 'function') {
                showHqToast('Could not check for updates right now.', true);
            }
            return false;
        }
        const remote = await res.json();
        const remoteVer = remote && remote.version ? String(remote.version).trim() : '';
        if (remoteVer && remoteVer !== APP_VERSION) {
            appUpdateDetectedVersion = remoteVer;
            const pill = document.getElementById('appVersionPill');
            if (pill) {
                pill.textContent = `↻ v${remoteVer}`;
                pill.classList.add('has-update');
                pill.title = `New version v${remoteVer} available — click to update`;
            }
            if (!appUpdateBannerDismissed || isManual) {
                appUpdateBannerDismissed = false;
                const banner = document.getElementById('appUpdateBanner');
                const bannerText = document.getElementById('appUpdateBannerText');
                if (bannerText) {
                    bannerText.textContent = `🚀 Dasher Tracker v${remoteVer} is ready!`;
                }
                if (banner) banner.style.display = 'flex';
            }
            if (!isManual && (remote.forceReload === true || document.visibilityState === 'hidden')) {
                await applyAppUpdateNow(true);
            }
            return true;
        }
        if (isManual && typeof showHqToast === 'function') {
            showHqToast(`Dasher Tracker v${APP_VERSION} is up to date!`);
        }
        return false;
    } catch (e) {
        if (isManual && typeof showHqToast === 'function') {
            showHqToast('Offline — could not check for updates.', true);
        }
        return false;
    }
}

async function applyAppUpdateNow(isAuto = false) {
    if (isAuto) {
        const lastTs = parseInt(localStorage.getItem(AUTO_RELOAD_TS_KEY) || '0', 10) || 0;
        if ((Date.now() - lastTs) <= 60000) return;
    }
    try { localStorage.setItem(AUTO_RELOAD_TS_KEY, String(Date.now())); } catch (e) {}
    appSwUpdatePendingReload = true;

    try {
        if ('caches' in window && typeof window.caches.keys === 'function') {
            const keys = await window.caches.keys();
            await Promise.all(
                keys.filter(k => k.startsWith('dasher-tracker-')).map(k => window.caches.delete(k))
            );
        }
    } catch (e) {}

    try {
        if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg && reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
        }
    } catch (e) {}

    window.location.reload();
}

function dismissAppUpdateBanner() {
    appUpdateBannerDismissed = true;
    const banner = document.getElementById('appUpdateBanner');
    if (banner) banner.style.display = 'none';
}

function checkVersionAutoReload() {
    return checkForAppUpdate(false);
}

document.addEventListener('visibilitychange', () => {
    checkForAppUpdate(false);
});

setInterval(() => {
    if (document.visibilityState === 'visible') {
        checkForAppUpdate(false);
    }
}, 300000);

document.addEventListener('DOMContentLoaded', () => {
    // 0. Stale-Tab Auto-Reload, Admin Auth State, Goals Cache, Live Shift Cockpit, Delegated CRUD & Live Visitor Telemetry
    checkForAppUpdate(false);
    initGoalsState();
    initAdminAuthState();
    initLiveShiftCockpit();
    initDelegatedCrudHandlers();
    initVisitorCounter();

    // 1. Synchronously hydrate Vault & Expenses from localStorage (0ms instant paint)
    try {
        const offlineVault = localStorage.getItem(VAULT_CACHE_KEY);
        if (offlineVault) {
            const parsedV = JSON.parse(offlineVault);
            if (parsedV && typeof parsedV === 'object') {
                liveVaultData = {
                    years: Array.isArray(parsedV.years) && parsedV.years.length > 0 ? parsedV.years : [2026],
                    shifts: Array.isArray(parsedV.shifts) ? parsedV.shifts : [],
                    gas: Array.isArray(parsedV.gas) ? parsedV.gas : [],
                    expenses: Array.isArray(parsedV.expenses) ? parsedV.expenses : [],
                    ratings: parsedV.ratings || null
                };
                renderVaultYearSelectorPills();
            }
        }
        const offlineExp = localStorage.getItem('dasher_live_expenses_cache');
        if (offlineExp) {
            const parsedE = JSON.parse(offlineExp);
            if (Array.isArray(parsedE)) liveExpensesData = parsedE;
        }
    } catch (e) {}

    // Immediately render cached CSV/Vault data if available (0ms instant paint)
    const hasCached = loadFromLocalStorage();
    if (!hasCached && Array.isArray(liveVaultData.shifts) && liveVaultData.shifts.length > 0) {
        processData([]);
    }

    // 2. Single deduplicated background sync (never fires double Apps Script calls)
    fetchLiveExpenses();
    fetchLiveVaultData();

    // 3. Fetch fresh CSV if cache is empty or older than 5 minutes
    const lastFetch = localStorage.getItem(CACHE_TIME_KEY) || 0;
    const isCacheStale = (Date.now() - parseInt(lastFetch)) > 300000;

    if (!hasCached || isCacheStale) {
        fetchDashboardData({ skipVault: true });
    }
});

async function initVisitorCounter() {
    const visitorEl = document.getElementById('valVisitorCount');
    if (!visitorEl) return;

    try {
        const hasCountedSession = sessionStorage.getItem('dasher_counted_session');

        // Fetch current views count
        const getRes = await fetch(`${VISITOR_API_URL}/dasherViews.json`);
        if (!getRes.ok) {
            visitorEl.textContent = '--';
            return;
        }
        let currentViews = await getRes.json();
        if (typeof currentViews !== 'number' || isNaN(currentViews) || currentViews < 0) {
            visitorEl.textContent = '--';
            return;
        }

        // Increment if new unique session (direct PUT on /dasherViews.json to satisfy strict RTDB rules)
        if (!hasCountedSession) {
            sessionStorage.setItem('dasher_counted_session', 'true');
            currentViews++;
            fetch(`${VISITOR_API_URL}/dasherViews.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(currentViews)
            }).catch(() => {});
        }

        // Smooth roll-up animation
        animateValue('valVisitorCount', currentViews, false, '', '', 800);
    } catch (e) {
        console.warn("Visitor counter offline:", e);
        if (visitorEl) visitorEl.textContent = '--';
    }
}

async function fetchLiveExpenses() {
    if (isFetchingExpenses) return;
    isFetchingExpenses = true;
    try {
        const fetchUrl = `${EXPENSES_API_URL}&_t=${Date.now()}`;
        const res = await fetch(fetchUrl);
        const json = await res.json();
        if (json && json.success && Array.isArray(json.items)) {
            liveExpensesData = json.items;
            liveVaultData.expenses = json.items;
            try {
                localStorage.setItem('dasher_live_expenses_cache', JSON.stringify(json.items));
            } catch (e) {}
            if (cachedSummaryEarnings !== null && cachedSummaryGas !== null) {
                processData(cachedRawCsvData || []);
            }
        }
    } catch (e) {
        console.warn("Could not load live expenses from Google Sheet, checking offline cache:", e);
        const offline = localStorage.getItem('dasher_live_expenses_cache');
        if (offline) {
            try {
                liveExpensesData = JSON.parse(offline);
            } catch (err) {}
        }
    } finally {
        isFetchingExpenses = false;
    }
}

async function fetchLiveVaultData() {
    if (isFetchingVault) return;
    isFetchingVault = true;
    try {
        // 1. Optional Fast Hydration from read-only Firebase RTDB mirror (only if local cache empty or RTDB is newer)
        try {
            const fbRes = await fetch(`${FIREBASE_DB_URL}/vault.json?_t=${Date.now()}`);
            if (fbRes.ok) {
                const fbJson = await fbRes.json();
                const localSyncedAt = Number(localStorage.getItem('dasher_vault_synced_at') || 0);
                const hasLocalShifts = Array.isArray(liveVaultData.shifts) && liveVaultData.shifts.length > 0;
                const fbNewer = fbJson && Number(fbJson.lastSynced || 0) > localSyncedAt;
                if (fbJson && Array.isArray(fbJson.shifts) && fbJson.shifts.length > 0 && (!hasLocalShifts || (fbNewer && fbJson.shifts.length >= liveVaultData.shifts.length))) {
                    liveVaultData = {
                        years: Array.isArray(fbJson.years) && fbJson.years.length > 0 ? fbJson.years : [2026],
                        shifts: fbJson.shifts,
                        gas: Array.isArray(fbJson.gas) ? fbJson.gas : [],
                        expenses: Array.isArray(fbJson.expenses) ? fbJson.expenses : [],
                        ratings: fbJson.ratings || null
                    };
                    if (Array.isArray(fbJson.expenses)) {
                        liveExpensesData = fbJson.expenses;
                        try {
                            localStorage.setItem('dasher_live_expenses_cache', JSON.stringify(fbJson.expenses));
                        } catch (e) {}
                    }
                    try {
                        localStorage.setItem(VAULT_CACHE_KEY, JSON.stringify(liveVaultData));
                        if (fbJson.lastSynced) {
                            localStorage.setItem('dasher_vault_synced_at', String(Number(fbJson.lastSynced)));
                        }
                    } catch (e) {}
                    renderVaultYearSelectorPills();
                    processData(cachedRawCsvData || []);
                }
            }
        } catch (fbErr) {}

        // 2. Always fetch authoritative Google Sheets Vault endpoint (ZERO anonymous browser PUTs to Firebase!)
        const fetchUrl = `${VAULT_API_URL}&_t=${Date.now()}`;
        const res = await fetch(fetchUrl);
        const json = await res.json();
        if (json && json.success) {
            liveVaultData = {
                years: Array.isArray(json.years) && json.years.length > 0 ? json.years : [2026],
                shifts: Array.isArray(json.shifts) ? json.shifts : [],
                gas: Array.isArray(json.gas) ? json.gas : [],
                expenses: Array.isArray(json.expenses) ? json.expenses : [],
                ratings: json.ratings || null,
                goals: json.goals || null
            };
            if (json.goals && typeof json.goals === 'object') {
                applyGoalsFromServer(json.goals);
            } else {
                fetchGoalsFallback();
            }
            if (Array.isArray(json.expenses)) {
                liveExpensesData = json.expenses;
                try {
                    localStorage.setItem('dasher_live_expenses_cache', JSON.stringify(json.expenses));
                } catch (e) {}
            }
            try {
                localStorage.setItem(VAULT_CACHE_KEY, JSON.stringify(liveVaultData));
                localStorage.setItem('dasher_vault_synced_at', String(Date.now()));
            } catch (e) {}
            renderVaultYearSelectorPills();
            processData(cachedRawCsvData || []);
        }
    } catch (e) {
        console.warn("Could not load live Vault data, checking offline cache:", e);
        const offlineVault = localStorage.getItem(VAULT_CACHE_KEY);
        if (offlineVault) {
            try {
                liveVaultData = JSON.parse(offlineVault);
                renderVaultYearSelectorPills();
            } catch (err) {}
        }
    } finally {
        isFetchingVault = false;
    }
}

function loadFromLocalStorage() {
    try {
        const offlineExp = localStorage.getItem('dasher_live_expenses_cache');
        if (offlineExp) {
            try { liveExpensesData = JSON.parse(offlineExp); } catch (e) {}
        }
        const offlineVault = localStorage.getItem(VAULT_CACHE_KEY);
        if (offlineVault) {
            try {
                liveVaultData = JSON.parse(offlineVault);
                renderVaultYearSelectorPills();
            } catch (e) {}
        }
        const cachedRaw = localStorage.getItem(CACHE_KEY);
        if (cachedRaw) {
            const data = JSON.parse(cachedRaw);
            if (data && data.length > 0) {
                cachedRawCsvData = data;
                processData(data);
                updateLastUpdatedTag(parseInt(localStorage.getItem(CACHE_TIME_KEY) || Date.now()));
                return true;
            }
        }
    } catch (e) {
        console.warn("Error reading localStorage cache:", e);
    }
    return false;
}

function updateLastUpdatedTag(timestamp) {
    const tag = document.getElementById('lastUpdatedTag');
    if (!tag) return;
    const minsAgo = Math.floor((Date.now() - timestamp) / 60000);
    tag.textContent = minsAgo < 1 ? '• Updated just now' : `• Updated ${minsAgo}m ago`;
}

async function fetchDashboardData(options = {}) {
    const refreshBtn = document.getElementById('refreshBtn');
    if (refreshBtn) refreshBtn.classList.add('loading');
    if (!options.skipVault) {
        fetchLiveExpenses();
        fetchLiveVaultData();
    }
    
    try {
        const fetchUrl = `${CSV_URL}&_cb=${Date.now()}`;
        Papa.parse(fetchUrl, {
            download: true,
            header: false,
            skipEmptyLines: false,
            complete: function(results) {
                if (results.data && results.data.length > 0) {
                    cachedRawCsvData = results.data;
                    try {
                        localStorage.setItem(CACHE_KEY, JSON.stringify(results.data));
                        localStorage.setItem(CACHE_TIME_KEY, Date.now().toString());
                    } catch (e) {}
                    
                    processData(results.data);
                    updateLastUpdatedTag(Date.now());
                } else {
                    handleFetchFailure("CSV data received was empty.");
                }
            },
            error: function(err) {
                console.error("PapaParse download error:", err);
                handleFetchFailure("Unable to parse CSV.");
            }
        });
    } catch (error) {
        console.warn("Fetch error:", error);
        handleFetchFailure("Network error.");
    } finally {
        if (refreshBtn) {
            setTimeout(() => refreshBtn.classList.remove('loading'), 400);
        }
    }
}

function handleFetchFailure(msg) {
    const loadedFromCache = loadFromLocalStorage();
    if (!loadedFromCache) {
        console.warn("Unable to fetch fresh data and no cache found:", msg);
    } else {
        console.info("Using cached dashboard data seamlessly.");
    }
}

/* Parse time strings like '126 hrs 57 mins', '546:12:00', or decimal hours */
function parseHoursToNumber(hourStr) {
    if (!hourStr) return 0;
    const clean = hourStr.replace(/^"|"$/g, '').trim();
    
    if (clean.includes(':')) {
        const parts = clean.split(':');
        const h = parseFloat(parts[0]) || 0;
        const m = parseFloat(parts[1]) || 0;
        return h + (m / 60);
    }
    
    const hrMatch = clean.match(/(\d+)\s*hrs?/i);
    const minMatch = clean.match(/(\d+)\s*mins?/i);
    if (hrMatch || minMatch) {
        const h = hrMatch ? parseFloat(hrMatch[1]) : 0;
        const m = minMatch ? parseFloat(minMatch[1]) : 0;
        return h + (m / 60);
    }
    
    return parseFloat(clean.replace(/[^0-9.]/g, '')) || 0;
}

function partitionExpensesList(items) {
    const arr = Array.isArray(items) ? items : [];
    const gearItems = [];
    const maintItems = [];
    arr.forEach((item, idx) => {
        const c = String(item && item.category || '').toLowerCase();
        const isMaint = c.includes('maint') || c.includes('repair') || c.includes('vehic') || c.includes('auto') || c.includes('tire') || c.includes('oil') || c.includes('brake');
        const entry = { item, origIdx: idx };
        if (isMaint) maintItems.push(entry);
        else gearItems.push(entry);
    });
    return { gearItems, maintItems };
}

function getScopedVaultData() {
    const allShifts = Array.isArray(liveVaultData.shifts) ? liveVaultData.shifts : [];
    const allGas = Array.isArray(liveVaultData.gas) ? liveVaultData.gas : [];
    const shifts = currentVaultYear === 'all'
        ? allShifts
        : allShifts.filter(s => Number(s.year) === Number(currentVaultYear));
    const gas = currentVaultYear === 'all'
        ? allGas
        : allGas.filter(g => Number(g.year) === Number(currentVaultYear));
    const expenses = Array.isArray(liveExpensesData) ? liveExpensesData : [];
    return { shifts, gas, expenses };
}

function computeFinancialSummary(totals = {}) {
    const totalEarnings = Number(totals.totalEarnings) || 0;
    const totalGas = Number(totals.totalGas) || 0;
    const totalMiles = Number(totals.totalMiles) || 0;
    const activeYear = totals.year !== undefined ? totals.year : currentVaultYear;
    const activeRate = getIrsMileageRate(activeYear === 'all' ? 2026 : activeYear);

    let irsDeduction = 0;
    if (Array.isArray(totals.shifts) && totals.shifts.length > 0) {
        irsDeduction = totals.shifts.reduce((sum, s) => {
            const m = Number(s.miles) || 0;
            const r = getIrsMileageRate(s.year || (activeYear === 'all' ? 2026 : activeYear));
            return sum + (m * r);
        }, 0);
    } else {
        irsDeduction = totalMiles * activeRate;
    }

    let gearTotal = 0;
    let maintTotal = 0;
    if (totals.includeExpenses !== false) {
        const expSrc = Array.isArray(totals.expenses) ? totals.expenses : liveExpensesData;
        const { gearItems, maintItems } = partitionExpensesList(expSrc);
        gearTotal = gearItems.reduce((sum, e) => sum + (parseFloat(e.item.cost) || 0), 0);
        maintTotal = maintItems.reduce((sum, e) => sum + (parseFloat(e.item.cost) || 0), 0);
    }

    const scheduleCNet = Math.max(0, totalEarnings - irsDeduction - gearTotal);
    const seTax = scheduleCNet * 0.9235 * 0.153;
    const estIncomeTax = scheduleCNet * 0.10;
    const estTaxReserve = seTax + estIncomeTax;
    const oldGrossTax = totalEarnings * 0.30;
    const taxOverpaySaved = Math.max(0, oldGrossTax - estTaxReserve);
    const totalUpkeep = gearTotal + maintTotal;
    const trueNetKeep = Math.max(0, totalEarnings - totalGas - gearTotal - maintTotal - estTaxReserve);
    const actualVehicleExpense = totalGas + maintTotal;
    const effectiveRate = totalMiles > 0 ? (irsDeduction / totalMiles) : activeRate;

    return {
        totalEarnings,
        totalGas,
        totalMiles,
        irsDeduction,
        gearTotal,
        maintTotal,
        totalUpkeep,
        scheduleCNet,
        seTax,
        estIncomeTax,
        estTaxReserve,
        oldGrossTax,
        taxOverpaySaved,
        trueNetKeep,
        actualVehicleExpense,
        activeRate,
        effectiveRate
    };
}

function fmtCompactMoney(n) {
    const val = Number(n || 0);
    return `$${val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function processData(data) {
    try {
        const csvRows = Array.isArray(data) ? data : [];
        const monthlyRows = [];
        let totalRow = null;
        let ratingsHeaders = null;
        let ratingsValues = null;
        let feedbackHeaders = null;
        let feedbackValues = null;

        let totalEarnings = 0;
        let totalDeliveries = 0;
        let totalGas = 0;
        let totalBasePay = 0;
        let totalTips = 0;
        let totalCashTips = 0;
        let totalTaxes = 0;
        let totalMiles = 0;
        let totalDashHoursNum = 0;
        let totalActiveHoursNum = 0;
        let totalNoTipping = 0;
        let activeMonthsCount = 0;

        const chartLabels = [];
        const chartEarnings = [];
        const chartGas = [];
        const chartEfficiency = [];
        const chartTippedOrders = [];
        const chartNoTipOrders = [];

        // Always parse ratings & feedback headers/values from CSV as fallback
        for (let i = 0; i < csvRows.length; i++) {
            const row = csvRows[i];
            if (!row || row.length < 1) continue;

            const col0 = (row[0] || '').trim().replace(/^"|"$/g, '');
            if (col0.toLowerCase() === 'total') {
                totalRow = row.map(c => (c || '').replace(/^"|"$/g, '').trim());
                continue;
            }

            const isRatingsHeaderRow = row.some(c => {
                const s = (c || '').trim().toLowerCase();
                return s.includes('lifetime') || s.includes('customer rating') || s.includes('overall dasher rating') || s.includes('5 stars');
            });
            if (isRatingsHeaderRow && !ratingsHeaders) {
                ratingsHeaders = row.map(c => (c || '').replace(/^"|"$/g, '').trim());
                for (let j = i + 1; j < csvRows.length; j++) {
                    if (csvRows[j] && csvRows[j].some(c => /^\d+/.test((c || '').replace(/^"|"$/g, '').trim()))) {
                        ratingsValues = csvRows[j].map(c => (c || '').replace(/^"|"$/g, '').trim());
                        break;
                    }
                }
                continue;
            }

            const isFeedbackHeaderRow = row.some(c => {
                const s = (c || '').trim().toLowerCase();
                return s.includes('communication') || s.includes('order handling') || s.includes('friendliness');
            });
            if (isFeedbackHeaderRow && !feedbackHeaders) {
                feedbackHeaders = row.map(c => (c || '').replace(/^"|"$/g, '').trim());
                for (let j = i + 1; j < csvRows.length; j++) {
                    if (csvRows[j] && csvRows[j].some(c => /^\d+/.test((c || '').replace(/^"|"$/g, '').trim()))) {
                        feedbackValues = csvRows[j].map(c => (c || '').replace(/^"|"$/g, '').trim());
                        break;
                    }
                }
                continue;
            }
        }

        const hasVaultShifts = Array.isArray(liveVaultData.shifts) && liveVaultData.shifts.length > 0;
        const { shifts: scopedShifts, gas: scopedGas } = getScopedVaultData();

        if (hasVaultShifts) {
            // AUTHORITATIVE VAULT AGGREGATION (No Math.max against stale CSV!)
            MONTH_ORDER.forEach(monthName => {
                const { shifts: mShifts, gas: mGas } = getVaultRecordsForMonth(monthName);
                let hoursNum = 0, activeHoursNum = 0, milesNum = 0, deliveries = 0;
                let basePayNum = 0, tipsNum = 0, cashTipsNum = 0, totalPayNum = 0, noTipCount = 0;

                mShifts.forEach(s => {
                    const sHrs = parseHoursToNumber(String(s.hours || '0'));
                    const sAct = parseHoursToNumber(String(s.activeHours || '0')) || sHrs;
                    hoursNum += sHrs;
                    activeHoursNum += sAct;
                    milesNum += Number(s.miles || 0);
                    deliveries += Number(s.deliveries || 0);
                    basePayNum += Number(s.basePay || 0);
                    tipsNum += Number(s.tips || 0);
                    cashTipsNum += Number(s.cashTips || 0);
                    totalPayNum += Number(s.total || 0);
                    noTipCount += Number(s.noTips || 0);
                });

                const gasNum = mGas.reduce((sum, g) => sum + Number(g.total || 0), 0);
                const mFin = computeFinancialSummary({
                    totalEarnings: totalPayNum,
                    totalGas: gasNum,
                    totalMiles: milesNum,
                    shifts: mShifts,
                    year: currentVaultYear,
                    includeExpenses: false
                });
                const taxesNum = mFin.estTaxReserve;
                const netKeepNum = mFin.trueNetKeep;
                const hourlyRateNum = activeHoursNum > 0
                    ? parseFloat((totalPayNum / activeHoursNum).toFixed(2))
                    : (hoursNum > 0 ? parseFloat((totalPayNum / hoursNum).toFixed(2)) : 0);

                const tippedCount = Math.max(0, deliveries - noTipCount);
                const pctNoTipVal = deliveries > 0 ? `${((noTipCount / deliveries) * 100).toFixed(2)}%` : '0.00%';

                totalEarnings += totalPayNum;
                totalDeliveries += deliveries;
                totalGas += gasNum;
                totalBasePay += basePayNum;
                totalTips += tipsNum;
                totalCashTips += cashTipsNum;
                totalTaxes += taxesNum;
                totalMiles += milesNum;
                totalDashHoursNum += hoursNum;
                totalActiveHoursNum += activeHoursNum;
                totalNoTipping += noTipCount;

                if (totalPayNum > 0 || deliveries > 0 || gasNum > 0) {
                    activeMonthsCount++;
                    chartLabels.push(monthName);
                    chartEarnings.push(totalPayNum);
                    chartGas.push(gasNum);
                    const perMile = milesNum > 0 ? (totalPayNum / milesNum) : 0;
                    chartEfficiency.push(parseFloat(perMile.toFixed(2)));
                    chartTippedOrders.push(tippedCount);
                    chartNoTipOrders.push(noTipCount);
                }

                monthlyRows.push({
                    month: monthName,
                    hours: formatHrsMinsFromFloat(hoursNum),
                    activeHours: formatHrsMinsFromFloat(activeHoursNum),
                    miles: Math.round(milesNum).toLocaleString('en-US'),
                    deliveries,
                    basePay: fmtMoneyVal(basePayNum),
                    tips: fmtMoneyVal(tipsNum),
                    cashTips: fmtMoneyVal(cashTipsNum),
                    taxes: fmtMoneyVal(taxesNum),
                    gas: fmtMoneyVal(gasNum),
                    totalPay: fmtMoneyVal(totalPayNum),
                    hourlyRate: `$${hourlyRateNum.toFixed(2)}`,
                    noTipping: String(noTipCount),
                    pctNoTipping: pctNoTipVal,
                    totalPayNum,
                    gasNum,
                    taxesNum,
                    irsDeductionNum: mFin.irsDeduction,
                    netKeepNum,
                    hourlyRateNum,
                    milesNum,
                    noTipCount,
                    tippedCount
                });
            });
        } else {
            // FALLBACK: CSV monthly rows ONLY when liveVaultData.shifts is empty
            const validMonths = MONTH_ORDER.map(m => m.toLowerCase());
            for (let i = 0; i < csvRows.length; i++) {
                const row = csvRows[i];
                if (!row || row.length < 1) continue;
                const col0 = (row[0] || '').trim().replace(/^"|"$/g, '');
                if (!validMonths.includes(col0.toLowerCase())) continue;

                const rawHours = (row[1] || '0').replace(/^"|"$/g, '').trim();
                const hoursNum = parseHoursToNumber(rawHours);
                const activeHoursStr = (row[2] || '0').replace(/^"|"$/g, '').trim();
                const activeHoursNum = parseHoursToNumber(activeHoursStr) || hoursNum;
                const rawMiles = (row[3] || '0').replace(/^"|"$/g, '').replace(/,/g, '').trim();
                const milesNum = parseFloat(rawMiles) || 0;
                const deliveries = parseInt((row[4] || '0').replace(/[^0-9]/g, ''), 10) || 0;
                const basePayNum = parseFloat((row[5] || '$0').replace(/[^0-9.-]+/g, '')) || 0;
                const tipsNum = parseFloat((row[6] || '$0').replace(/[^0-9.-]+/g, '')) || 0;
                const cashTipsNum = parseFloat((row[7] || '$0').replace(/[^0-9.-]+/g, '')) || 0;
                const totalPayNum = parseFloat((row[9] || '$0').replace(/[^0-9.-]+/g, '')) || 0;
                const gasNum = parseFloat((row[13] || '$0').replace(/[^0-9.-]+/g, '')) || 0;
                const noTipCount = parseInt((row[11] || '0').replace(/[^0-9]/g, ''), 10) || 0;

                const mFin = computeFinancialSummary({
                    totalEarnings: totalPayNum,
                    totalGas: gasNum,
                    totalMiles: milesNum,
                    year: currentVaultYear,
                    includeExpenses: false
                });
                const taxesNum = mFin.estTaxReserve;
                const netKeepNum = mFin.trueNetKeep;
                const hourlyRateNum = activeHoursNum > 0
                    ? parseFloat((totalPayNum / activeHoursNum).toFixed(2))
                    : (parseFloat((row[10] || '0').replace(/[^0-9.-]+/g, '')) || 0);

                const tippedCount = Math.max(0, deliveries - noTipCount);
                const pctNoTipVal = deliveries > 0 ? `${((noTipCount / deliveries) * 100).toFixed(2)}%` : '0.00%';

                totalEarnings += totalPayNum;
                totalDeliveries += deliveries;
                totalGas += gasNum;
                totalBasePay += basePayNum;
                totalTips += tipsNum;
                totalCashTips += cashTipsNum;
                totalTaxes += taxesNum;
                totalMiles += milesNum;
                totalDashHoursNum += hoursNum;
                totalActiveHoursNum += activeHoursNum;
                totalNoTipping += noTipCount;

                if (totalPayNum > 0 || deliveries > 0 || gasNum > 0) {
                    activeMonthsCount++;
                    chartLabels.push(col0);
                    chartEarnings.push(totalPayNum);
                    chartGas.push(gasNum);
                    chartEfficiency.push(milesNum > 0 ? parseFloat((totalPayNum / milesNum).toFixed(2)) : 0);
                    chartTippedOrders.push(tippedCount);
                    chartNoTipOrders.push(noTipCount);
                }

                monthlyRows.push({
                    month: col0,
                    hours: rawHours,
                    activeHours: activeHoursStr,
                    miles: Math.round(milesNum).toLocaleString('en-US'),
                    deliveries,
                    basePay: fmtMoneyVal(basePayNum),
                    tips: fmtMoneyVal(tipsNum),
                    cashTips: fmtMoneyVal(cashTipsNum),
                    taxes: fmtMoneyVal(taxesNum),
                    gas: fmtMoneyVal(gasNum),
                    totalPay: fmtMoneyVal(totalPayNum),
                    hourlyRate: `$${hourlyRateNum.toFixed(2)}`,
                    noTipping: String(noTipCount),
                    pctNoTipping: pctNoTipVal,
                    totalPayNum,
                    gasNum,
                    taxesNum,
                    irsDeductionNum: mFin.irsDeduction,
                    netKeepNum,
                    hourlyRateNum,
                    milesNum,
                    noTipCount,
                    tippedCount
                });
            }
        }

        // Compute unified Schedule C & True Net financial summary across ALL tabs
        const finSummary = computeFinancialSummary({
            totalEarnings,
            totalGas,
            totalMiles,
            shifts: scopedShifts,
            year: currentVaultYear,
            includeExpenses: true
        });
        lastFinancialSummary = finSummary;

        const effectiveActiveHourly = totalActiveHoursNum > 0
            ? (totalEarnings / totalActiveHoursNum)
            : (totalDashHoursNum > 0 ? (totalEarnings / totalDashHoursNum) : 0);

        const totalLabel = currentVaultYear === 'all' ? 'All-Time Total' : `${currentVaultYear} Total`;
        const liveTotalRow = [
            totalLabel,
            formatHrsMinsFromFloat(totalDashHoursNum),
            formatHrsMinsFromFloat(totalActiveHoursNum),
            Math.round(totalMiles).toLocaleString('en-US'),
            totalDeliveries.toLocaleString('en-US'),
            fmtMoneyVal(totalBasePay),
            fmtMoneyVal(totalTips),
            fmtMoneyVal(totalCashTips),
            fmtMoneyVal(finSummary.estTaxReserve),
            fmtMoneyVal(totalEarnings),
            `$${effectiveActiveHourly.toFixed(2)}`,
            totalNoTipping.toLocaleString('en-US'),
            totalDeliveries > 0 ? `${((totalNoTipping / totalDeliveries) * 100).toFixed(2)}%` : '0.00%',
            fmtMoneyVal(totalGas)
        ];
        totalRow = liveTotalRow;

        // Fallbacks for ratings & feedback if header row not in gviz CSV export
        if (!ratingsHeaders) {
            ratingsHeaders = ['LifeTime Deliveries', 'Customer Rating', 'Overall Dasher Rating', '5 stars', '4 stars', '3 stars', '2 stars', '1 star\'s', 'No Reviews', '% No reviews'];
        }
        if (!ratingsValues && csvRows.length > 14) {
            for (let k = 13; k < csvRows.length; k++) {
                const rowClean = csvRows[k].map(c => (c || '').replace(/^"|"$/g, '').trim()).filter(c => c !== '');
                if (rowClean.some(c => /^\d+/.test(c))) {
                    ratingsValues = rowClean;
                    break;
                }
            }
        }
        if (!feedbackHeaders) {
            feedbackHeaders = ['Communication', 'order handling', 'followed delivery instuctions', 'Friendliness', 'Above & Beyond'];
        }
        if (!feedbackValues && csvRows.length > 15) {
            for (let k = 14; k < csvRows.length; k++) {
                const rowClean = csvRows[k].map(c => (c || '').replace(/^"|"$/g, '').trim()).filter(c => c !== '');
                if (rowClean.some(c => /^\d+/.test(c)) && rowClean !== ratingsValues) {
                    feedbackValues = rowClean;
                    break;
                }
            }
        }

        const peakIntel = computePeakHoursIntelligence(scopedShifts);

        cachedChartData = {
            labels: chartLabels.length > 0 ? chartLabels : ['Jan', 'Feb', 'Mar'],
            earnings: chartEarnings.length > 0 ? chartEarnings : [0, 0, 0],
            gas: chartGas.length > 0 ? chartGas : [0, 0, 0],
            efficiency: chartEfficiency.length > 0 ? chartEfficiency : [0, 0, 0],
            tippedOrders: chartTippedOrders.length > 0 ? chartTippedOrders : [0, 0, 0],
            noTipOrders: chartNoTipOrders.length > 0 ? chartNoTipOrders : [0, 0, 0],
            peakDays: peakIntel.days,
            breakdown: {
                basePay: totalBasePay,
                tips: totalTips,
                cashTips: totalCashTips,
                gas: totalGas,
                taxes: finSummary.estTaxReserve
            }
        };

        // Render all UI sections
        renderRatings(ratingsHeaders, ratingsValues, totalDeliveries);
        const displayTotalDeliveries = (currentVaultYear === 'all' && latestRatingsState.lifetime > totalDeliveries)
            ? latestRatingsState.lifetime
            : totalDeliveries;

        renderExecutiveBento(totalEarnings, totalGas, totalDashHoursNum, totalActiveHoursNum, totalMiles, finSummary);
        renderTippingIntelligence(displayTotalDeliveries, totalNoTipping, totalTips + totalCashTips, totalEarnings);
        renderDeductionsIntelligence(totalMiles, totalGas, displayTotalDeliveries, finSummary);
        renderVehicleMpgIntelligence(scopedGas, totalMiles, totalGas);
        renderItemizedLedger(totalEarnings, totalGas, finSummary);
        renderSecondaryKpis(totalEarnings, totalBasePay, totalTips + totalCashTips, totalGas);
        renderPeakHoursIntelligence(scopedShifts, peakIntel);
        renderRecentShiftsSnapshot();
        renderGoalPaceTracker();
        renderChart(currentChartType);
        renderFeedback(feedbackHeaders, feedbackValues);
        renderTotalRow(totalRow, totalMiles, finSummary);
        renderTable(monthlyRows);

        const countBadge = document.getElementById('tableMonthCountBadge');
        if (countBadge) {
            countBadge.textContent = currentVaultYear === 'all'
                ? `${activeMonthsCount} Active Months`
                : `${currentVaultYear} Vault • ${activeMonthsCount} Active Months`;
        }

    } catch (err) {
        console.error("Error in processData:", err);
    }
}

/* ==========================================================================
   ANIMATED NUMBER COUNTERS (easeOutCubic)
   ========================================================================== */
function animateValue(elementId, targetValue, isCurrency = false, prefix = '', suffix = '', duration = 1200) {
    const obj = document.getElementById(elementId);
    if (!obj) return;
    
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easedProgress = 1 - Math.pow(1 - progress, 3);
        const currentValue = easedProgress * targetValue;
        
        let formatted = '';
        if (isCurrency) {
            formatted = '$' + currentValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        } else {
            formatted = Math.floor(currentValue).toLocaleString('en-US');
        }
        
        obj.textContent = `${prefix}${formatted}${suffix}`;
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            if (isCurrency) {
                obj.textContent = `${prefix}$` + targetValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + suffix;
            } else {
                obj.textContent = `${prefix}` + targetValue.toLocaleString('en-US') + suffix;
            }
        }
    };
    window.requestAnimationFrame(step);
}

/* ==========================================================================
   BENTO KPI RENDERERS (UNIFIED TRUE NET & ACTIVE HOURLY)
   ========================================================================== */
function renderExecutiveBento(totalEarnings, totalGas, totalDashHours, totalActiveHours, totalMiles, finSummary) {
    const fin = finSummary || computeFinancialSummary({ totalEarnings, totalGas, totalMiles });
    const trueNetKeep = fin.trueNetKeep;
    const profitMargin = totalEarnings > 0 ? ((trueNetKeep / totalEarnings) * 100).toFixed(1) : '0.0';
    const actHrs = Number(totalActiveHours) || 0;
    const dashHrs = Number(totalDashHours) || 0;
    const activeHourly = actHrs > 0 ? (totalEarnings / actHrs) : (dashHrs > 0 ? (totalEarnings / dashHrs) : 0);
    const dashHourly = dashHrs > 0 ? (totalEarnings / dashHrs) : 0;
    const gasRoi = totalGas > 0 ? (totalEarnings / totalGas) : 0;

    // 0. Dynamic Scope Titles (Lifetime on All-Time vs selected year e.g. 2026 / 2027)
    const scopePrefix = currentVaultYear === 'all' ? 'Lifetime' : String(currentVaultYear);
    const setTitle = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };
    setTitle('cardTitleNetProfit', `${scopePrefix} True Net Keep`);
    setTitle('cardTitleHourly', `${scopePrefix} Avg Hourly Rate`);
    setTitle('cardTitleDeliveries', `${scopePrefix} Deliveries`);
    setTitle('cardTitleGasRoi', `${scopePrefix} Gas ROI & Mileage`);

    // 1. Hero True Net Keep
    animateValue('cardValNetProfit', trueNetKeep, true);
    const marginChip = document.getElementById('cardProfitMarginChip');
    if (marginChip) marginChip.textContent = `⚡ ${profitMargin}% True Margin`;
    const waterfallSub = document.getElementById('cardNetWaterfallSub');
    if (waterfallSub) {
        const upkeepPart = fin.totalUpkeep > 0 ? ` • -Upkeep ${fmtCompactMoney(fin.totalUpkeep)}` : '';
        waterfallSub.textContent = `After Gas ${fmtCompactMoney(totalGas)} • Tax ${fmtCompactMoney(fin.estTaxReserve)}${upkeepPart}`;
    }

    // 2. Active Hourly Rate (Primary Hero) + Dash Hourly Subtext
    animateValue('cardValHourly', activeHourly, true, '', ' / hr');
    const hoursChip = document.getElementById('cardTotalHoursChip');
    if (hoursChip) hoursChip.textContent = `On Delivery • ${Math.round(actHrs)}h`;
    const dashHourlySub = document.getElementById('cardDashHourlySub');
    if (dashHourlySub) dashHourlySub.textContent = `Clocked In: $${dashHourly.toFixed(2)} / hr (${Math.round(dashHrs)}h)`;

    // 3. Gas ROI Efficiency
    const roiObj = document.getElementById('cardValGasRoi');
    if (roiObj) roiObj.textContent = `$${gasRoi.toFixed(2)}`;
    const milesChip = document.getElementById('cardTotalMilesChip');
    if (milesChip) milesChip.textContent = `${Math.round(totalMiles || 0).toLocaleString()} Miles Tracked`;
}

/* ==========================================================================
   TAX DEDUCTIONS, SCHEDULE C, QUARTERLY 1040-ES & VEHICLE MPG INTELLIGENCE
   ========================================================================== */
function renderDeductionsIntelligence(totalMiles, totalGas, totalDeliveries, finSummary) {
    const fin = finSummary || computeFinancialSummary({ totalEarnings: cachedSummaryEarnings || 0, totalGas, totalMiles });
    const totalDeduction = fin.irsDeduction;
    const advantageOverGas = Math.max(0, totalDeduction - totalGas);
    const taxSavings = totalDeduction * 0.25;
    const deductionPerOrder = totalDeliveries > 0 ? (totalDeduction / totalDeliveries) : 0;

    // Year-aware dynamic IRS rate badges
    const rateStr = formatIrsRateShort(fin.effectiveRate);
    const rateBadge = document.getElementById('deductionsRateBadge');
    const rateChip = document.getElementById('cardDeductionRateChip');
    const summaryNote = document.getElementById('compSummaryNote');
    if (currentVaultYear === 'all') {
        if (rateBadge) rateBadge.textContent = `IRS Standard Mileage (Weighted ${rateStr}/mi • 2026: $0.725/mi)`;
        if (rateChip) rateChip.textContent = `@ ${rateStr} / mi (weighted)`;
        if (summaryNote) summaryNote.innerHTML = `💡 <strong>Tax Tip:</strong> Multi-year IRS standard mileage rates (2024: $0.67 • 2025: $0.70 • 2026: $0.725/mi) are blended automatically by shift year!`;
    } else {
        const yrRateStr = formatIrsRateShort(getIrsMileageRate(currentVaultYear));
        if (rateBadge) rateBadge.textContent = `${currentVaultYear} IRS Standard Mileage (${yrRateStr}/mi)`;
        if (rateChip) rateChip.textContent = `@ ${yrRateStr} / mile`;
        if (summaryNote) summaryNote.innerHTML = `💡 <strong>Tax Tip:</strong> Using the ${escapeHtml(String(currentVaultYear))} IRS standard mileage rate (${escapeHtml(yrRateStr)}/mi) gives you a significantly larger write-off than actual gas receipts alone!`;
    }

    // Animate Deduction Metric Cards
    animateValue('cardValTotalDeduction', totalDeduction, true);
    animateValue('cardValTaxSavings', taxSavings, true);
    animateValue('cardValDeductionPerOrder', deductionPerOrder, true, '', ' / order');

    const milesEl = document.getElementById('cardValDeductionMiles');
    if (milesEl) milesEl.textContent = `${Math.round(totalMiles || 0).toLocaleString()} mi`;

    const advChip = document.getElementById('cardDeductionAdvantageChip');
    if (advChip) advChip.textContent = `+ $${advantageOverGas.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} over gas`;

    // Comparison Bar Math
    const totalBasis = totalDeduction + totalGas;
    const deductionPct = totalBasis > 0 ? (totalDeduction / totalBasis) * 100 : 50;
    const gasPct = totalBasis > 0 ? (totalGas / totalBasis) * 100 : 50;

    const compSegmentDeduction = document.getElementById('compSegmentDeduction');
    const compSegmentGas = document.getElementById('compSegmentGas');
    if (compSegmentDeduction) compSegmentDeduction.style.width = `${deductionPct.toFixed(1)}%`;
    if (compSegmentGas) compSegmentGas.style.width = `${gasPct.toFixed(1)}%`;

    const compDeductionText = document.getElementById('compDeductionText');
    if (compDeductionText) compDeductionText.textContent = `${fmtMoneyVal(totalDeduction)} (${deductionPct.toFixed(1)}%)`;

    const compGasText = document.getElementById('compGasText');
    if (compGasText) compGasText.textContent = `${fmtMoneyVal(totalGas)} (${gasPct.toFixed(1)}%)`;

    // Schedule C Net & Q1-Q4 1040-ES Panel
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('taxGrossIncome', fmtMoneyVal(fin.totalEarnings));
    setT('taxMileageWriteOff', fin.irsDeduction > 0 ? `-${fmtMoneyVal(fin.irsDeduction)}` : fmtMoneyVal(0));
    setT('taxGearDeduction', fin.gearTotal > 0 ? `-${fmtMoneyVal(fin.gearTotal)}` : fmtMoneyVal(0));
    setT('taxScheduleCNet', fmtMoneyVal(fin.scheduleCNet));
    setT('taxEstimatedOwed', fmtMoneyVal(fin.estTaxReserve));
    setT('taxOverpaySaved', `+${fmtMoneyVal(fin.taxOverpaySaved)}`);

    const verdictEl = document.getElementById('taxActualVsStandardVerdict');
    if (verdictEl) {
        const diff = fin.irsDeduction - fin.actualVehicleExpense;
        if (diff >= 0) {
            verdictEl.textContent = `🏆 Standard Mileage wins by +${fmtMoneyVal(diff)} over Actual Vehicle Expenses (Gas + Maint: ${fmtMoneyVal(fin.actualVehicleExpense)})`;
        } else {
            verdictEl.textContent = `🔧 Actual Vehicle Expenses (${fmtMoneyVal(fin.actualVehicleExpense)}) exceed Standard Mileage by +${fmtMoneyVal(Math.abs(diff))}`;
        }
    }

    const qGrid = document.getElementById('quarterlyTaxGrid');
    if (qGrid) {
        const targetYear = currentVaultYear === 'all' ? new Date().getFullYear() : Number(currentVaultYear);
        const qShare = fin.estTaxReserve / 4;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const quarters = [
            { id: 'Q1', label: 'Q1 (Jan–Mar)', dueLabel: `Apr 15, ${targetYear}`, dueDate: new Date(targetYear, 3, 15) },
            { id: 'Q2', label: 'Q2 (Apr–May)', dueLabel: `Jun 15, ${targetYear}`, dueDate: new Date(targetYear, 5, 15) },
            { id: 'Q3', label: 'Q3 (Jun–Aug)', dueLabel: `Sep 15, ${targetYear}`, dueDate: new Date(targetYear, 8, 15) },
            { id: 'Q4', label: 'Q4 (Sep–Dec)', dueLabel: `Jan 15, ${targetYear + 1}`, dueDate: new Date(targetYear + 1, 0, 15) }
        ];
        qGrid.innerHTML = quarters.map(q => {
            const diffDays = Math.ceil((q.dueDate.getTime() - today.getTime()) / 86400000);
            let statusCls = 'upcoming';
            let statusTxt = `Due in ${diffDays}d`;
            if (diffDays < 0) {
                statusCls = 'passed';
                statusTxt = `Passed ${Math.abs(diffDays)}d ago`;
            } else if (diffDays === 0) {
                statusCls = 'urgent';
                statusTxt = 'Due Today';
            } else if (diffDays <= 30) {
                statusCls = 'urgent';
                statusTxt = `Due in ${diffDays}d`;
            }
            return `
                <div class="quarterly-tax-card ${statusCls}">
                    <div class="qt-top">
                        <span class="qt-badge">${escapeHtml(q.id)}</span>
                        <span class="qt-countdown">${escapeHtml(statusTxt)}</span>
                    </div>
                    <div class="qt-amount">${fmtMoneyVal(qShare)}</div>
                    <div class="qt-meta">${escapeHtml(q.label)} • Due ${escapeHtml(q.dueLabel)}</div>
                </div>
            `;
        }).join('');
    }
}

function renderVehicleMpgIntelligence(scopedGas, totalMiles, totalGas) {
    const gasList = Array.isArray(scopedGas) ? scopedGas : [];
    const totalGallons = gasList.reduce((sum, g) => sum + (Number(g.gallons) || 0), 0);
    const avgMpg = (totalGallons > 0 && totalMiles > 0) ? (totalMiles / totalGallons) : 0;
    const fuelCostPerMile = totalMiles > 0 ? (totalGas / totalMiles) : 0;
    const avgPricePerGal = totalGallons > 0 ? (totalGas / totalGallons) : 0;

    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('mpgAvgValue', avgMpg > 0 ? `${avgMpg.toFixed(1)} MPG` : '--');
    setT('fuelCostPerMileVal', totalMiles > 0 ? `$${fuelCostPerMile.toFixed(3)} / mi` : '--');
    setT('avgPricePerGallonVal', avgPricePerGal > 0 ? `$${avgPricePerGal.toFixed(3)} / gal` : '--');
    setT('totalGallonsVal', `${totalGallons.toFixed(2)} gal`);

    const stationEl = document.getElementById('stationPriceComparisonList');
    if (!stationEl) return;

    const stationMap = {};
    gasList.forEach(g => {
        const rawName = String(g.station || '').trim();
        if (!rawName) return;
        const key = rawName.toLowerCase();
        if (!stationMap[key]) {
            stationMap[key] = { name: rawName, totalCost: 0, totalGallons: 0, priceSum: 0, priceCount: 0, fills: 0 };
        }
        stationMap[key].totalCost += Number(g.total || 0);
        stationMap[key].totalGallons += Number(g.gallons || 0);
        if (Number(g.price || 0) > 0) {
            stationMap[key].priceSum += Number(g.price);
            stationMap[key].priceCount++;
        }
        stationMap[key].fills++;
    });

    const ranked = Object.values(stationMap).map(st => {
        const avgP = st.totalGallons > 0
            ? (st.totalCost / st.totalGallons)
            : (st.priceCount > 0 ? (st.priceSum / st.priceCount) : 0);
        return { ...st, avgPrice: avgP };
    }).filter(st => st.avgPrice > 0).sort((a, b) => a.avgPrice - b.avgPrice);

    if (ranked.length === 0) {
        stationEl.innerHTML = `<div class="station-empty-note">Log gas fill-ups with station &amp; gallons to compare fuel prices here.</div>`;
        return;
    }

    const cheapest = ranked[0].avgPrice;
    stationEl.innerHTML = ranked.map((st, idx) => {
        const delta = st.avgPrice - cheapest;
        const rankBadge = idx === 0
            ? `<span class="station-best-tag">🏆 Cheapest</span>`
            : `<span class="station-delta-tag">+$${delta.toFixed(3)}/gal</span>`;
        return `
            <div class="station-comp-row ${idx === 0 ? 'cheapest' : ''}">
                <div class="station-comp-left">
                    <span class="station-rank">#${idx + 1}</span>
                    <span class="station-name">${escapeHtml(st.name)}</span>
                    ${rankBadge}
                </div>
                <div class="station-comp-right">
                    <span class="station-price">$${st.avgPrice.toFixed(3)}/gal</span>
                    <span class="station-meta">${st.fills} fill${st.fills === 1 ? '' : 's'} • ${fmtMoneyVal(st.totalCost)}</span>
                </div>
            </div>
        `;
    }).join('');
}

/* ==========================================================================
   ITEMIZED GEAR, SUPPLIES & VEHICLE UPKEEP LEDGER RENDERER
   ========================================================================== */
function renderLedgerItemList(containerId, entries, defaultIcon, emptyMessage = 'items') {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    if (!entries || entries.length === 0) {
        container.innerHTML = `
            <div class="ledger-empty-state">
                <span class="empty-icon">${escapeHtml(defaultIcon)}</span>
                <div class="empty-text">
                    <strong>No ${escapeHtml(emptyMessage)} logged yet</strong>
                    <p>Use <strong>＋ End-of-Shift Log</strong> (Admin) to record expenses and see them appear here in real time.</p>
                </div>
            </div>
        `;
        return;
    }

    const isAdmin = isAdminUiUnlocked();
    entries.forEach(entry => {
        const item = entry && entry.item ? entry.item : entry;
        const origIdx = entry && entry.origIdx !== undefined ? entry.origIdx : -1;
        const row = document.createElement('div');
        row.className = 'ledger-item-row';
        const adminActionsHtml = isAdmin && origIdx >= 0 ? `
            <div class="crud-row-actions">
                <button type="button" class="btn-shift-edit btn-crud-mini" data-action="edit-expense" data-exp-idx="${origIdx}" title="Edit Expense" aria-label="Edit Expense">✏️</button>
                <button type="button" class="btn-shift-delete btn-crud-mini" data-action="delete-expense" data-exp-idx="${origIdx}" title="Delete Expense" aria-label="Delete Expense">🗑️</button>
            </div>
        ` : '';
        row.innerHTML = `
            <div class="ledger-item-left">
                <span class="ledger-item-icon">${escapeHtml(item.icon || defaultIcon)}</span>
                <div class="ledger-item-info">
                    <span class="ledger-item-name">${escapeHtml(item.name || 'Expense Item')}</span>
                    <span class="ledger-item-desc">${escapeHtml(item.desc || '')}</span>
                </div>
            </div>
            <div class="ledger-item-right">
                <span class="ledger-item-cost">$${parseFloat(item.cost || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                ${adminActionsHtml}
            </div>
        `;
        container.appendChild(row);
    });
}

function renderItemizedLedger(totalEarnings, totalGas, finSummary) {
    cachedSummaryEarnings = totalEarnings;
    cachedSummaryGas = totalGas;

    const { gearItems, maintItems } = partitionExpensesList(liveExpensesData);

    renderLedgerItemList('gearItemsList', gearItems, '🎒', 'gear or delivery supplies');
    renderLedgerItemList('maintItemsList', maintItems, '🛞', 'maintenance or upkeep expenses');

    const fin = finSummary || lastFinancialSummary || computeFinancialSummary({ totalEarnings, totalGas, totalMiles: 0 });
    const gearSubtotal = gearItems.reduce((sum, e) => sum + (parseFloat(e.item.cost) || 0), 0);
    const maintSubtotal = maintItems.reduce((sum, e) => sum + (parseFloat(e.item.cost) || 0), 0);
    const totalUpkeep = gearSubtotal + maintSubtotal;
    const trueNetProfit = fin.trueNetKeep;
    const netMarginPct = totalEarnings > 0 ? ((trueNetProfit / totalEarnings) * 100) : 0;

    // Subtotal Badges
    const gearBadge = document.getElementById('gearSubtotalBadge');
    if (gearBadge) gearBadge.textContent = `$${gearSubtotal.toFixed(2)} Subtotal`;

    const maintBadge = document.getElementById('maintSubtotalBadge');
    if (maintBadge) maintBadge.textContent = `$${maintSubtotal.toFixed(2)} Subtotal`;

    // Grand Summary Strip
    animateValue('ledgerTotalUpkeep', totalUpkeep, true);
    animateValue('ledgerTotalGas', totalGas, true);
    animateValue('ledgerTrueNetProfit', trueNetProfit, true);

    const netMarginSub = document.getElementById('ledgerNetMarginSub');
    if (netMarginSub) {
        netMarginSub.textContent = `${netMarginPct.toFixed(1)}% True Net Keep after Gas, Upkeep & Est. Tax (${fmtMoneyVal(fin.estTaxReserve)})`;
    }
}

/* ==========================================================================
   TIPPING & ORDER INTELLIGENCE RENDERER
   ========================================================================== */
function renderTippingIntelligence(totalDeliveries, totalNoTipping, totalTips, totalEarnings) {
    const totalNoTipCount = totalNoTipping;
    const totalTippedCount = Math.max(0, totalDeliveries - totalNoTipCount);
    const tippedPct = totalDeliveries > 0 ? ((totalTippedCount / totalDeliveries) * 100) : 0;
    const noTipPct = totalDeliveries > 0 ? ((totalNoTipCount / totalDeliveries) * 100) : 0;
    const avgTipPerOrder = totalTippedCount > 0 ? (totalTips / totalTippedCount) : 0;
    const avgGrossPayout = totalDeliveries > 0 ? (totalEarnings / totalDeliveries) : 0;

    // Animate Deliveries & Tip Counts
    animateValue('cardValDeliveries', totalDeliveries, false);
    animateValue('cardValOverviewDeliveries', totalDeliveries, false);
    animateValue('cardValTippedOrders', totalTippedCount, false);
    animateValue('cardValNoTipOrders', totalNoTipCount, false);

    // Update Overview Deliveries Card Chips
    const ovTippedChip = document.getElementById('cardOverviewTippedChip');
    if (ovTippedChip) ovTippedChip.textContent = `🎁 ${tippedPct.toFixed(1)}% Tipped`;
    const ovPerOrderText = document.getElementById('cardOverviewPerOrderText');
    if (ovPerOrderText) ovPerOrderText.textContent = `$${avgGrossPayout.toFixed(2)} / order`;

    // Update Chips & Context
    const avgGrossChip = document.getElementById('cardAvgPerOrderChip');
    if (avgGrossChip) avgGrossChip.textContent = `$${avgGrossPayout.toFixed(2)} / order`;

    const tippedRateChip = document.getElementById('cardTippedRateChip');
    if (tippedRateChip) tippedRateChip.textContent = `⚡ ${tippedPct.toFixed(1)}% Generosity`;

    const avgTipAmountChip = document.getElementById('cardAvgTipAmountChip');
    if (avgTipAmountChip) avgTipAmountChip.textContent = `Avg $${avgTipPerOrder.toFixed(2)} / tip`;

    const noTipRateChip = document.getElementById('cardNoTipRateChip');
    if (noTipRateChip) noTipRateChip.textContent = `🚫 ${noTipPct.toFixed(1)}% Stiff Rate`;

    // Update Segmented Ratio Bar
    const segmentTipped = document.getElementById('ratioSegmentTipped');
    const segmentNoTip = document.getElementById('ratioSegmentNoTip');
    if (segmentTipped) segmentTipped.style.width = `${tippedPct.toFixed(1)}%`;
    if (segmentNoTip) segmentNoTip.style.width = `${noTipPct.toFixed(1)}%`;

    const ratioTippedText = document.getElementById('ratioTippedText');
    if (ratioTippedText) ratioTippedText.textContent = `${totalTippedCount.toLocaleString()} (${tippedPct.toFixed(1)}%)`;

    const ratioNoTipText = document.getElementById('ratioNoTipText');
    if (ratioNoTipText) ratioNoTipText.textContent = `${totalNoTipCount.toLocaleString()} (${noTipPct.toFixed(1)}%)`;
}

function renderSecondaryKpis(gross, basePay, totalTips, gas) {
    animateValue('kpiGrossEarnings', gross, true);
    animateValue('kpiBasePay', basePay, true);
    animateValue('kpiTotalTips', totalTips, true);
    animateValue('kpiTotalGas', gas, true);
}

/* ==========================================================================
   RATINGS & PRESTIGE SHOWCASE
   ========================================================================== */
function renderRatings(headers, values, liveTotalDeliveries = 0) {
    const custRatingEl = document.getElementById('valCustomerRating');
    const overallRatingEl = document.getElementById('valOverallRating');
    const lifetimeEl = document.getElementById('valLifetimeDeliveries');
    const starContainer = document.getElementById('starBreakdownRows');
    
    if (!headers || !values) return;

    const cleanHeaders = (headers || []).map(h => (h || '').trim()).filter(h => h !== '');
    const cleanValues = (values || []).map(v => (v || '').trim()).filter(v => v !== '');

    const map = {};
    for (let i = 0; i < cleanHeaders.length; i++) {
        if (cleanHeaders[i]) {
            map[cleanHeaders[i].toLowerCase().trim()] = (cleanValues[i] || '0').trim();
        }
    }

    let lifetimeNum = parseInt(String(map['lifetime deliveries'] || map['lifetime'] || '0').replace(/[^0-9]/g, ''), 10) || 0;
    if (liveVaultData && liveVaultData.ratings && Number(liveVaultData.ratings.lifetime) > lifetimeNum) {
        lifetimeNum = Number(liveVaultData.ratings.lifetime);
    }
    if (Number(liveTotalDeliveries || 0) > lifetimeNum) {
        lifetimeNum = Number(liveTotalDeliveries);
    }

    const lifetimeFormatted = lifetimeNum.toLocaleString('en-US');
    const customerRating = (liveVaultData && liveVaultData.ratings && liveVaultData.ratings.customerRating)
        ? Number(liveVaultData.ratings.customerRating).toFixed(1)
        : (map['customer rating'] || '5.0');
    const overallRating = (liveVaultData && liveVaultData.ratings && liveVaultData.ratings.overallRating)
        ? String(liveVaultData.ratings.overallRating)
        : (map['overall dasher rating'] || '100');

    if (custRatingEl) custRatingEl.textContent = `★ ${customerRating}`;
    if (overallRatingEl) overallRatingEl.textContent = `${String(overallRating).replace(/%/g, '')}%`;
    if (lifetimeEl) lifetimeEl.textContent = lifetimeFormatted;

    const fiveStars = parseInt(map['5 stars'] || '0', 10) || 0;
    const fourStars = parseInt(map['4 stars'] || '0', 10) || 0;
    const threeStars = parseInt(map['3 stars'] || '0', 10) || 0;
    const twoStars = parseInt(map['2 stars'] || '0', 10) || 0;
    const oneStar = parseInt(map["1 star's"] || map['1 star'] || '0', 10) || 0;

    latestRatingsState.lifetime = lifetimeNum;
    latestRatingsState.customerRating = parseFloat(customerRating) || 5.0;
    latestRatingsState.overallRating = parseInt(String(overallRating).replace(/[^0-9]/g, ''), 10) || 100;
    latestRatingsState.stars5 = fiveStars;
    latestRatingsState.stars4 = fourStars;
    latestRatingsState.stars3 = threeStars;
    latestRatingsState.stars2 = twoStars;
    latestRatingsState.stars1 = oneStar;
    
    const totalRated = (fiveStars + fourStars + threeStars + twoStars + oneStar) || 1;

    const starsData = [
        { label: '5 Stars', count: fiveStars, pct: (fiveStars / totalRated) * 100 },
        { label: '4 Stars', count: fourStars, pct: (fourStars / totalRated) * 100 },
        { label: '3 Stars', count: threeStars, pct: (threeStars / totalRated) * 100 },
        { label: '2 Stars', count: twoStars, pct: (twoStars / totalRated) * 100 },
        { label: '1 Star', count: oneStar, pct: (oneStar / totalRated) * 100 }
    ];

    if (starContainer) {
        starContainer.innerHTML = starsData.map(s => `
            <div class="star-bar-row">
                <span class="star-label">${escapeHtml(s.label)}</span>
                <div class="star-track">
                    <div class="star-fill" style="width: ${Math.max(0, Math.min(100, Number(s.pct) || 0))}%;"></div>
                </div>
                <span class="star-num">${Number(s.count || 0)}</span>
            </div>
        `).join('');
    }
}

function formatTitle(title) {
    if (!title) return '';
    let clean = title.replace(/^"|"$/g, '').replace(/\\"/g, '"').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
    const lower = clean.toLowerCase();
    if (lower.includes("communication")) return "Great Communication";
    if (lower.includes("order handling")) return "Careful Handling";
    if (lower.includes("instuctions") || lower.includes("instructions")) return "Followed Instructions";
    if (lower.includes("friendliness")) return "Friendliness";
    if (lower.includes("above") && lower.includes("beyond")) return "Above & Beyond";
    return clean;
}

function renderFeedback(headers, values) {
    const grid = document.getElementById('feedbackGrid');
    if (!grid || !headers || !values) return;

    const cleanHeaders = headers.map(h => (h || '').trim()).filter(h => h !== '');
    const cleanValues = values.map(v => (v || '').trim()).filter(v => v !== '');

    let html = '';
    for (let i = 0; i < cleanHeaders.length; i++) {
        const rawTitle = cleanHeaders[i];
        const val = cleanValues[i] || '0';
        if (!rawTitle) continue;

        const title = formatTitle(rawTitle);
        const lower = title.toLowerCase();
        const numVal = parseInt(val.replace(/[^0-9]/g, ''), 10) || 0;
        
        let icon = '⭐';
        if (lower.includes('communication')) { icon = '💬'; latestRatingsState.communication = numVal; }
        else if (lower.includes('handling')) { icon = '🛍️'; latestRatingsState.orderHandling = numVal; }
        else if (lower.includes('instructions')) { icon = '📝'; latestRatingsState.instructions = numVal; }
        else if (lower.includes('friendliness')) { icon = '😊'; latestRatingsState.friendliness = numVal; }
        else if (lower.includes('above')) { icon = '🚀'; latestRatingsState.aboveBeyond = numVal; }

        html += `
            <div class="feedback-chip">
                <div class="feedback-left">
                    <span class="feedback-icon">${icon}</span>
                    <span class="feedback-name">${escapeHtml(title)}</span>
                </div>
                <span class="feedback-count-badge">${escapeHtml(val)}</span>
            </div>
        `;
    }
    grid.innerHTML = html;
}

/* ==========================================================================
   MONTHLY DATA TABLE & CLICK-TO-EXPAND VAULT DRILL-DOWN
   ========================================================================== */
function getVaultRecordsForMonth(monthName) {
    const mLower = String(monthName || '').toLowerCase().trim();
    const shifts = (liveVaultData.shifts || []).filter(s => {
        const matchM = String(s.month || '').toLowerCase().trim() === mLower;
        const matchY = (currentVaultYear === 'all') || (Number(s.year) === Number(currentVaultYear));
        return matchM && matchY;
    });
    const gas = (liveVaultData.gas || []).filter(g => {
        const matchM = String(g.month || '').toLowerCase().trim() === mLower;
        const matchY = (currentVaultYear === 'all') || (Number(g.year) === Number(currentVaultYear));
        return matchM && matchY;
    });
    return { shifts, gas };
}

let currentMonthlyViewMode = 'spotlight'; // 'spotlight' | 'table' | 'cards'
let currentSpotlightMonth = '';
let lastRenderedMonthlyRows = [];
let lastRenderedTotalInfo = null;

function parseMoneyVal(v) {
    return parseFloat(String(v || '0').replace(/[^0-9.-]/g, '')) || 0;
}

function fmtMoneyVal(n) {
    return `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function switchMonthlyViewMode(mode) {
    currentMonthlyViewMode = (mode === 'table' || mode === 'cards') ? mode : 'spotlight';
    const spotWrap = document.getElementById('monthlySpotlightViewWrap');
    const tblWrap = document.getElementById('monthlyTableViewWrap');
    const cardsEl = document.getElementById('monthlyCardsGrid');
    const btnSpot = document.getElementById('monthlyViewBtnSpotlight');
    const btnTbl = document.getElementById('monthlyViewBtnTable');
    const btnCards = document.getElementById('monthlyViewBtnCards');
    if (btnSpot) btnSpot.classList.toggle('active', currentMonthlyViewMode === 'spotlight');
    if (btnTbl) btnTbl.classList.toggle('active', currentMonthlyViewMode === 'table');
    if (btnCards) btnCards.classList.toggle('active', currentMonthlyViewMode === 'cards');
    if (spotWrap) spotWrap.style.display = currentMonthlyViewMode === 'spotlight' ? 'flex' : 'none';
    if (tblWrap) tblWrap.style.display = currentMonthlyViewMode === 'table' ? '' : 'none';
    if (cardsEl) cardsEl.style.display = currentMonthlyViewMode === 'cards' ? 'grid' : 'none';

    // Lazy rendering: build ONLY the newly active view!
    if (currentMonthlyViewMode === 'spotlight') {
        renderMonthlySpotlight();
    } else if (currentMonthlyViewMode === 'table') {
        if (lastRenderedMonthlyRows.length > 0) renderMonthlyTableDom(lastRenderedMonthlyRows);
        if (lastRenderedTotalInfo) renderTotalRowDom();
    } else if (currentMonthlyViewMode === 'cards' && lastRenderedMonthlyRows.length > 0) {
        renderMonthlyCards(lastRenderedMonthlyRows);
    }
}

function getSpotlightMonthPool() {
    const active = lastRenderedMonthlyRows.filter(r =>
        (r.totalPayNum || 0) > 0 || (r.deliveries || 0) > 0 || (r.gasNum || 0) > 0 || getVaultRecordsForMonth(r.month).shifts.length > 0
    );
    return active.length > 0 ? active : lastRenderedMonthlyRows;
}

function selectSpotlightMonth(monthVal) {
    currentSpotlightMonth = String(monthVal || '').trim();
    renderMonthlySpotlight();
}

function stepSpotlightMonth(delta) {
    const pool = getSpotlightMonthPool();
    if (pool.length === 0) return;
    if (currentSpotlightMonth === 'ALL_TOTAL') {
        currentSpotlightMonth = delta < 0 ? pool[pool.length - 1].month : pool[0].month;
        renderMonthlySpotlight();
        return;
    }
    const idx = pool.findIndex(r => r.month === currentSpotlightMonth);
    const cur = idx !== -1 ? idx : pool.length - 1;
    const nextIdx = Math.max(0, Math.min(pool.length - 1, cur + delta));
    currentSpotlightMonth = pool[nextIdx].month;
    renderMonthlySpotlight();
}

function renderMonthlySpotlight() {
    const selEl = document.getElementById('monthlySpotlightSelect');
    const badgesEl = document.getElementById('msBadgesRow');
    const bodyEl = document.getElementById('msContentBody');
    const prevBtn = document.getElementById('msPrevMonthBtn');
    const nextBtn = document.getElementById('msNextMonthBtn');
    const totalBtn = document.getElementById('msYearTotalBtn');
    if (!selEl || !bodyEl) return;

    const pool = getSpotlightMonthPool();
    if (pool.length === 0 && !lastRenderedTotalInfo) {
        bodyEl.innerHTML = '<div class="ms-total-hint-banner">No monthly data loaded yet.</div>';
        return;
    }

    if (currentSpotlightMonth !== 'ALL_TOTAL') {
        const exists = pool.some(r => r.month === currentSpotlightMonth);
        if (!exists && pool.length > 0) {
            currentSpotlightMonth = pool[pool.length - 1].month;
        }
    }

    let maxPay = 0;
    let maxRate = 0;
    pool.forEach(r => {
        if ((r.totalPayNum || 0) > maxPay) maxPay = r.totalPayNum;
        if ((r.hourlyRateNum || 0) > maxRate) maxRate = r.hourlyRateNum;
    });

    selEl.innerHTML = pool.map(r => {
        const { shifts } = getVaultRecordsForMonth(r.month);
        const sTxt = shifts.length > 0 ? `${shifts.length} shifts — ` : '';
        return `<option value="${escapeHtml(r.month)}">${escapeHtml(r.month)} (${sTxt}${escapeHtml(r.totalPay)})</option>`;
    }).join('') + `<option value="ALL_TOTAL">📊 Full Year Total</option>`;

    selEl.value = currentSpotlightMonth || (pool[pool.length - 1] && pool[pool.length - 1].month) || 'ALL_TOTAL';
    if (totalBtn) totalBtn.classList.toggle('active', currentSpotlightMonth === 'ALL_TOTAL');

    const curIdx = pool.findIndex(r => r.month === currentSpotlightMonth);
    if (prevBtn) prevBtn.disabled = (currentSpotlightMonth !== 'ALL_TOTAL' && curIdx <= 0) || pool.length === 0;
    if (nextBtn) nextBtn.disabled = (currentSpotlightMonth !== 'ALL_TOTAL' && curIdx >= pool.length - 1) || pool.length === 0;

    let vm = null;
    let badgesHtml = '';
    let logsHtml = '';

    if (currentSpotlightMonth === 'ALL_TOTAL' && lastRenderedTotalInfo && lastRenderedTotalInfo.row) {
        const tr = lastRenderedTotalInfo.row;
        const fin = lastRenderedTotalInfo.finSummary || lastFinancialSummary || computeFinancialSummary({
            totalEarnings: parseMoneyVal(tr[9]),
            totalGas: parseMoneyVal(tr[13]),
            totalMiles: lastRenderedTotalInfo.totalMiles || parseMoneyVal(tr[3]) || 0
        });
        const delivNum = Math.round(parseMoneyVal(tr[4]));
        const noTipNum = Math.round(parseMoneyVal(tr[11]));
        const tippedNum = Math.max(0, delivNum - noTipNum);
        const pctTipped = delivNum > 0 ? ((tippedNum / delivNum) * 100).toFixed(1) : '0.0';
        const tipsComb = parseMoneyVal(tr[6]) + parseMoneyVal(tr[7]);

        const allVaultShifts = Array.isArray(liveVaultData && liveVaultData.shifts) ? liveVaultData.shifts : [];
        const scopedVaultShifts = (currentVaultYear && currentVaultYear !== 'all')
            ? allVaultShifts.filter(s => Number(s.year) === Number(currentVaultYear))
            : allVaultShifts;

        const rateDisplay = currentVaultYear === 'all'
            ? `${formatIrsRateShort(fin.effectiveRate)}/mi (weighted)`
            : `${formatIrsRateShort(getIrsMileageRate(currentVaultYear))}/mi`;

        vm = {
            gross: tr[9] || '$0.00',
            net: fmtMoneyVal(fin.trueNetKeep),
            hourly: tr[10] || '$0.00',
            actHrs: tr[2] || '0:00',
            dashHrs: tr[1] || '0:00',
            irs: fmtMoneyVal(fin.irsDeduction),
            irsRateSub: `${tr[3] || '0'} miles @ ${rateDisplay}`,
            miles: tr[3] || '0',
            deliv: delivNum.toLocaleString('en-US'),
            tipped: `${tippedNum.toLocaleString('en-US')} (${pctTipped}%)`,
            noTip: `${noTipNum.toLocaleString('en-US')} (${tr[12] || '0%'})`,
            base: tr[5] || '$0.00',
            tips: tr[6] || '$0.00',
            cash: tr[7] || '$0.00',
            offAppItems: aggregateOffAppTipsFromShifts(scopedVaultShifts),
            tipsComb: fmtMoneyVal(tipsComb),
            tax: fmtMoneyVal(fin.estTaxReserve),
            gas: tr[13] || '$0.00'
        };
        badgesHtml = `<span class="badge-tag" style="background:rgba(56,189,248,0.14);color:#38bdf8;border:1px solid rgba(56,189,248,0.3);">${pool.length} Active Months</span><span class="mcell-rate-pill">${escapeHtml(vm.hourly)}/hr</span>`;
        logsHtml = `<div class="ms-total-hint-banner">Select any individual month from the dropdown above to inspect its Shift &amp; Gas logs.</div>`;
    } else {
        const r = pool.find(x => x.month === currentSpotlightMonth) || pool[pool.length - 1];
        if (!r) return;
        const { shifts } = getVaultRecordsForMonth(r.month);
        const mFin = computeFinancialSummary({
            totalEarnings: r.totalPayNum || 0,
            totalGas: r.gasNum !== undefined ? r.gasNum : parseMoneyVal(r.gas),
            totalMiles: r.milesNum || 0,
            shifts,
            year: currentVaultYear,
            includeExpenses: false
        });
        const delivNum = Number(r.deliveries || 0);
        const noTipNum = Number(r.noTipCount !== undefined ? r.noTipCount : parseMoneyVal(r.noTipping));
        const tippedNum = Math.max(0, delivNum - noTipNum);
        const pctTipped = delivNum > 0 ? ((tippedNum / delivNum) * 100).toFixed(1) : '0.0';
        const tipsComb = parseMoneyVal(r.tips) + parseMoneyVal(r.cashTips);
        const rateDisplay = `${formatIrsRateShort(mFin.effectiveRate)}/mi`;

        vm = {
            gross: r.totalPay,
            net: fmtMoneyVal(r.netKeepNum !== undefined ? r.netKeepNum : mFin.trueNetKeep),
            hourly: r.hourlyRate,
            actHrs: r.activeHours,
            dashHrs: r.hours,
            irs: fmtMoneyVal(r.irsDeductionNum !== undefined ? r.irsDeductionNum : mFin.irsDeduction),
            irsRateSub: `${r.miles} miles @ ${rateDisplay}`,
            miles: r.miles,
            deliv: delivNum.toLocaleString('en-US'),
            tipped: `${tippedNum.toLocaleString('en-US')} (${pctTipped}%)`,
            noTip: `${r.noTipping} (${r.pctNoTipping})`,
            base: r.basePay,
            tips: r.tips,
            cash: r.cashTips,
            offAppItems: aggregateOffAppTipsFromShifts(shifts),
            tipsComb: fmtMoneyVal(tipsComb),
            tax: fmtMoneyVal(r.taxesNum !== undefined ? r.taxesNum : mFin.estTaxReserve),
            gas: r.gas
        };

        if (shifts.length > 0) badgesHtml += `<span class="badge-tag" style="background:rgba(56,189,248,0.14);color:#38bdf8;border:1px solid rgba(56,189,248,0.3);">${shifts.length} shifts</span>`;
        badgesHtml += buildMonthlyGoalBadgeHtml(r);
        if ((r.totalPayNum || 0) > 0 && r.totalPayNum === maxPay) badgesHtml += `<span class="badge-tag badge-best-income">🏆 Top Pay</span>`;
        if ((r.hourlyRateNum || 0) > 0 && r.hourlyRateNum === maxRate) badgesHtml += `<span class="badge-tag badge-best-rate">⚡ Peak Rate</span>`;
        badgesHtml += `<span class="mcell-rate-pill">${escapeHtml(r.hourlyRate)}/hr</span>`;

        logsHtml = `<div class="ms-logs-section">${buildDrilldownInnerHtml(r.month).html}</div>`;
    }

    if (badgesEl) badgesEl.innerHTML = badgesHtml;

    bodyEl.innerHTML = `
        <div class="ms-hero-grid">
            <div class="ms-hero-card accent-emerald">
                <span class="ms-hero-label">💰 Gross Earnings</span>
                <span class="ms-hero-val emerald">${escapeHtml(vm.gross)}</span>
                <span class="ms-hero-sub">Base ${escapeHtml(vm.base)} + Tips ${escapeHtml(vm.tipsComb)}</span>
            </div>
            <div class="ms-hero-card">
                <span class="ms-hero-label">🏦 True Net Keep</span>
                <span class="ms-hero-val">${escapeHtml(vm.net)}</span>
                <span class="ms-hero-sub">After ${escapeHtml(vm.tax)} est. tax &amp; ${escapeHtml(vm.gas)} gas</span>
            </div>
            <div class="ms-hero-card accent-cyan">
                <span class="ms-hero-label">⚡ Active Hourly Rate</span>
                <span class="ms-hero-val cyan">${escapeHtml(vm.hourly)} / hr</span>
                <span class="ms-hero-sub">${escapeHtml(vm.actHrs)} active (${escapeHtml(vm.dashHrs)} dash)</span>
            </div>
            <div class="ms-hero-card accent-purple">
                <span class="ms-hero-label">🛡️ IRS Mileage Write-Off</span>
                <span class="ms-hero-val purple">${escapeHtml(vm.irs)}</span>
                <span class="ms-hero-sub">${escapeHtml(vm.irsRateSub)}</span>
            </div>
        </div>
        <div class="ms-detail-grid">
            <div class="ms-detail-card">
                <div class="ms-detail-title">🛍️ Orders &amp; Tip Quality</div>
                <div class="ms-kv-row"><span class="ms-kv-label">Total Deliveries</span><span class="ms-kv-val">${escapeHtml(vm.deliv)} orders</span></div>
                <div class="ms-kv-row"><span class="ms-kv-label">Tipped Orders</span><span class="ms-kv-val positive-val">${escapeHtml(vm.tipped)}</span></div>
                <div class="ms-kv-row"><span class="ms-kv-label">No-Tip Orders</span><span class="ms-kv-val">${escapeHtml(vm.noTip)}</span></div>
            </div>
            <div class="ms-detail-card">
                <div class="ms-detail-title">💵 Pay Breakdown</div>
                <div class="ms-kv-row"><span class="ms-kv-label">DoorDash Base Pay</span><span class="ms-kv-val">${escapeHtml(vm.base)}</span></div>
                <div class="ms-kv-row"><span class="ms-kv-label">In-App Tips</span><span class="ms-kv-val positive-val">${escapeHtml(vm.tips)}</span></div>
                <div class="ms-kv-row"><span class="ms-kv-label">Off-App Tips</span><span class="ms-kv-val">${escapeHtml(vm.cash)}</span></div>
                ${vm.offAppItems && vm.offAppItems.length > 0 ? `<div class="ms-offapp-breakdown">${renderOffAppPillsHtml(vm.offAppItems)}</div>` : ''}
            </div>
            <div class="ms-detail-card">
                <div class="ms-detail-title">⛽ Schedule C Tax &amp; Fuel</div>
                <div class="ms-kv-row"><span class="ms-kv-label">Est. Tax Reserve</span><span class="ms-kv-val">${escapeHtml(vm.tax)}</span></div>
                <div class="ms-kv-row"><span class="ms-kv-label">Gas Fill-Ups Total</span><span class="ms-kv-val gas-val">${escapeHtml(vm.gas)}</span></div>
                <div class="ms-kv-row"><span class="ms-kv-label">True Net Keep</span><span class="ms-kv-val positive-val">${escapeHtml(vm.net)}</span></div>
            </div>
        </div>
        ${logsHtml}
    `;
}

function renderMonthDrilldown() {
    if (lastRenderedMonthlyRows.length > 0) renderTable(lastRenderedMonthlyRows);
}

function toggleMonthDrilldown(monthName) {
    const key = String(monthName || '').trim();
    expandedMonths[key] = !expandedMonths[key];
    const rowEl = document.querySelector(`tr.month-clickable-row[data-month="${key}"]`);
    const drawerEl = document.getElementById(`drilldown-${key}`);
    if (rowEl && drawerEl) {
        rowEl.classList.toggle('expanded', !!expandedMonths[key]);
        drawerEl.style.display = expandedMonths[key] ? 'table-row' : 'none';
    }
}

function buildDrilldownInnerHtml(monthName) {
    const { shifts, gas } = getVaultRecordsForMonth(monthName);
    const isAdmin = isAdminUiUnlocked();
    const allGasArr = Array.isArray(liveVaultData.gas) ? liveVaultData.gas : [];

    let shiftsHtml = '';
    if (shifts.length === 0) {
        shiftsHtml = `<div style="padding:0.75rem; color:#64748b; font-size:0.8rem;">No individual shifts logged in Vault for ${escapeHtml(monthName)} yet. Use <strong>＋ End-of-Shift Log</strong> to add one!</div>`;
    } else {
        shiftsHtml = `
            <div class="drilldown-mini-table-wrap">
                <table class="drilldown-mini-table">
                    <thead>
                        <tr>
                            <th>Date &amp; Time</th>
                            <th>Hours</th>
                            <th>Miles &amp; Orders</th>
                            <th>Base &amp; Tips</th>
                            <th>Reimb. &amp; Notes</th>
                            <th>Total &amp; Rate</th>
                            ${isAdmin ? '<th>Action</th>' : ''}
                        </tr>
                    </thead>
                    <tbody>
                        ${shifts.map(s => {
                            const miscAmt = Number(s.miscAmount || 0);
                            const miscBadge = s.miscCategory ? `<span class="misc-pill-badge">${escapeHtml(s.miscCategory)}</span>` : '';
                            const { cleanMiscNote } = splitMiscAndOffAppNote(s.miscNote);
                            const noteText = cleanMiscNote ? escapeHtml(cleanMiscNote) : (miscAmt > 0 ? 'Bonus / Extra Pay' : '—');
                            const sId = escapeHtml(s.id || '');
                            const sStart = escapeHtml(s.start || '');
                            const offAppItems = parseOffAppTipsFromShift(s);
                            const offAppPills = renderOffAppPillsHtml(offAppItems);
                            const chkHtml = isAdmin
                                ? `<input type="checkbox" class="shift-merge-chk" data-month="${escapeHtml(monthName)}" data-shift-id="${sId}" data-shift-start="${sStart}" aria-label="Select shift to merge">`
                                : '';
                            const actionTd = isAdmin ? `
                                <td>
                                    <div class="crud-action-cluster">
                                        <button type="button" class="btn-shift-edit btn-shift-edit-sm" data-action="edit-shift" data-shift-id="${sId}" data-shift-start="${sStart}" title="Edit Shift &amp; Reimbursements">✏️ Edit</button>
                                        <button type="button" class="btn-shift-delete btn-crud-mini" data-action="delete-shift" data-shift-id="${sId}" data-shift-start="${sStart}" title="Delete Shift" aria-label="Delete Shift">🗑️</button>
                                    </div>
                                </td>` : '';
                            return `
                                <tr>
                                    <td>
                                        <div class="shift-select-cell">
                                            ${chkHtml}
                                            <div class="mcell-stack">
                                                <span class="mcell-primary">${escapeHtml(s.start)}</span>
                                                <span class="mcell-sub">→ ${escapeHtml(s.end)}</span>
                                            </div>
                                        </div>
                                    </td>
                                    <td>
                                        <div class="mcell-stack">
                                            <span class="mcell-primary">${escapeHtml(s.activeHours)} act</span>
                                            <span class="mcell-sub">${escapeHtml(s.hours)} dash</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div class="mcell-stack">
                                            <span class="mcell-primary">${Number(s.miles || 0).toFixed(1)} mi</span>
                                            <span class="mcell-sub">${Number(s.deliveries || 0)} ord • ${Number(s.noTips || 0)} no-tip</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div class="mcell-stack">
                                            <span class="mcell-primary">Base $${Number(s.basePay || 0).toFixed(2)}</span>
                                            <span class="mcell-sub positive-val">Tips $${Number(s.tips || 0).toFixed(2)}</span>
                                            ${offAppPills}
                                        </div>
                                    </td>
                                    <td>
                                        <div class="mcell-stack">
                                            <span>${miscAmt > 0 ? `<strong style="color:#fbbf24;">+$${miscAmt.toFixed(2)}</strong> ` : ''}${miscBadge}</span>
                                            <span class="mcell-sub">${noteText}</span>
                                        </div>
                                    </td>
                                    <td>
                                        <div class="mcell-stack">
                                            <span class="mcell-primary positive-val">$${Number(s.total || 0).toFixed(2)}</span>
                                            <span class="mcell-sub" style="color:#38bdf8;">$${Number(s.hourlyRate || 0).toFixed(2)}/hr • Tax $${Number(s.taxes || 0).toFixed(2)}</span>
                                        </div>
                                    </td>
                                    ${actionTd}
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    let gasHtml = '';
    if (gas.length === 0) {
        gasHtml = `<div style="padding:0.75rem; color:#64748b; font-size:0.8rem;">No gas fill-ups logged in Vault for ${escapeHtml(monthName)}.</div>`;
    } else {
        gasHtml = `
            <div class="drilldown-mini-table-wrap">
                <table class="drilldown-mini-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Station</th>
                            <th>$/Gal &amp; Gal</th>
                            <th>Total $</th>
                            ${isAdmin ? '<th>Action</th>' : ''}
                        </tr>
                    </thead>
                    <tbody>
                        ${gas.map(g => {
                            const gIdx = allGasArr.indexOf(g);
                            const gasActionTd = isAdmin ? `
                                <td>
                                    <div class="crud-action-cluster">
                                        <button type="button" class="btn-shift-edit btn-crud-mini" data-action="edit-gas" data-gas-idx="${gIdx}" title="Edit Gas Fill-Up" aria-label="Edit Gas">✏️</button>
                                        <button type="button" class="btn-shift-delete btn-crud-mini" data-action="delete-gas" data-gas-idx="${gIdx}" title="Delete Gas Fill-Up" aria-label="Delete Gas">🗑️</button>
                                    </div>
                                </td>` : '';
                            return `
                                <tr>
                                    <td>${escapeHtml(g.date)}</td>
                                    <td><strong>${escapeHtml(g.station)}</strong></td>
                                    <td>$${Number(g.price || 0).toFixed(2)} • ${Number(g.gallons || 0).toFixed(3)} gal</td>
                                    <td class="gas-val"><strong>$${Number(g.total || 0).toFixed(2)}</strong></td>
                                    ${gasActionTd}
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    const mergeBtnHtml = isAdmin
        ? `<button type="button" id="mergeShiftsBtn-${escapeHtml(monthName)}" class="btn-merge-shifts" style="display: none;" data-action="merge-shifts" data-month="${escapeHtml(monthName)}">🔀 Merge Selected (0)</button>`
        : '';

    return { shiftsCount: shifts.length, gasCount: gas.length, html: `
        <div class="drilldown-drawer-grid">
            <div class="drilldown-subcard">
                <div class="drilldown-subcard-header">
                    <h4>🚗 ${escapeHtml(monthName)} Shift Vault Log</h4>
                    <div class="drilldown-header-actions">
                        ${mergeBtnHtml}
                        <span class="drilldown-count-pill">${shifts.length} Shifts</span>
                    </div>
                </div>
                ${shiftsHtml}
            </div>
            <div class="drilldown-subcard">
                <div class="drilldown-subcard-header">
                    <h4>⛽ ${escapeHtml(monthName)} Gas Fill-Ups</h4>
                    <span class="drilldown-count-pill">${gas.length} Fill-Ups</span>
                </div>
                ${gasHtml}
            </div>
        </div>
    ` };
}

function buildDrilldownDrawerHtml(monthName) {
    const inner = buildDrilldownInnerHtml(monthName);
    return `
        <tr id="drilldown-${escapeHtml(monthName)}" class="month-drilldown-row" style="display: ${expandedMonths[monthName] ? 'table-row' : 'none'};">
            <td colspan="8" class="month-drilldown-cell">
                ${inner.html}
            </td>
        </tr>
    `;
}

function renderMonthlyCards(rows) {
    const grid = document.getElementById('monthlyCardsGrid');
    if (!grid) return;

    let maxPay = 0;
    let maxRate = 0;
    rows.forEach(r => {
        if (r.totalPayNum > maxPay) maxPay = r.totalPayNum;
        if (r.hourlyRateNum > maxRate) maxRate = r.hourlyRateNum;
    });

    const activeRate = getIrsMileageRate(currentVaultYear === 'all' ? 2026 : currentVaultYear);

    grid.innerHTML = rows.map(r => {
        const irsVal = fmtMoneyVal(r.irsDeductionNum !== undefined ? r.irsDeductionNum : ((r.milesNum || 0) * activeRate));
        const taxNum = r.taxesNum !== undefined ? r.taxesNum : parseMoneyVal(r.taxes);
        const gasNum = r.gasNum !== undefined ? r.gasNum : parseMoneyVal(r.gas);
        const netVal = fmtMoneyVal(r.netKeepNum !== undefined ? r.netKeepNum : Math.max(0, (r.totalPayNum || 0) - taxNum - gasNum));
        const { shifts } = getVaultRecordsForMonth(r.month);

        let badges = '';
        if (shifts.length > 0) badges += `<span class="badge-tag" style="background:rgba(56,189,248,0.14);color:#38bdf8;border:1px solid rgba(56,189,248,0.3);">${shifts.length} shifts</span>`;
        badges += buildMonthlyGoalBadgeHtml(r);
        if (r.totalPayNum > 0 && r.totalPayNum === maxPay) badges += `<span class="badge-tag badge-best-income">🏆 Top Pay</span>`;
        if (r.hourlyRateNum > 0 && r.hourlyRateNum === maxRate) badges += `<span class="badge-tag badge-best-rate">⚡ Peak Rate</span>`;

        return `
            <article class="month-bento-card" data-month="${escapeHtml(r.month)}">
                <div class="mbc-header">
                    <div class="mbc-title-row">
                        <div class="mbc-title">${escapeHtml(r.month)}</div>
                        <div style="display:flex;gap:0.25rem;flex-wrap:wrap;">${badges}</div>
                    </div>
                    <span class="mcell-rate-pill">${escapeHtml(r.hourlyRate)}/hr</span>
                </div>
                <div class="mbc-hero">
                    <span class="mbc-hero-gross">${escapeHtml(r.totalPay)}</span>
                    <span class="mbc-hero-net">Net ${escapeHtml(netVal)}</span>
                </div>
                <div class="mbc-grid">
                    <div class="mbc-stat">
                        <div class="mbc-stat-label">Hours</div>
                        <div class="mcell-stack">
                            <span class="mcell-primary">${escapeHtml(r.activeHours)} act</span>
                            <span class="mcell-sub">${escapeHtml(r.hours)} dash</span>
                        </div>
                    </div>
                    <div class="mbc-stat">
                        <div class="mbc-stat-label">Miles &amp; IRS</div>
                        <div class="mcell-stack">
                            <span class="mcell-primary">${escapeHtml(r.miles)} mi</span>
                            <span class="mcell-sub deduction-val">${escapeHtml(irsVal)} IRS</span>
                        </div>
                    </div>
                    <div class="mbc-stat">
                        <div class="mbc-stat-label">Orders &amp; No-Tip</div>
                        <div class="mcell-stack">
                            <span class="mcell-primary">${Number(r.deliveries || 0).toLocaleString('en-US')} ord</span>
                            <span class="mcell-sub">${escapeHtml(r.noTipping)} no-tip (${escapeHtml(r.pctNoTipping)})</span>
                        </div>
                    </div>
                    <div class="mbc-stat">
                        <div class="mbc-stat-label">Pay Split</div>
                        <div class="mcell-stack">
                            <span class="mcell-primary">Base ${escapeHtml(r.basePay)}</span>
                            <span class="mcell-sub positive-val">Tips ${escapeHtml(r.tips)} • Cash ${escapeHtml(r.cashTips)}</span>
                        </div>
                    </div>
                    <div class="mbc-stat" style="grid-column: 1 / -1;">
                        <div class="mbc-stat-label">Est. Tax &amp; Gas</div>
                        <div style="display:flex;justify-content:space-between;gap:0.5rem;">
                            <span class="mcell-sub">Tax ${escapeHtml(r.taxes)}</span>
                            <span class="mcell-sub gas-val">Gas ${escapeHtml(r.gas)}</span>
                        </div>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

function renderMonthlyTableDom(rows) {
    const tbody = document.getElementById('dashTableBody');
    if (!tbody) return;
    let html = '';

    let maxPay = 0;
    let maxRate = 0;
    rows.forEach(r => {
        if (r.totalPayNum > maxPay) maxPay = r.totalPayNum;
        if (r.hourlyRateNum > maxRate) maxRate = r.hourlyRateNum;
    });

    const activeRate = getIrsMileageRate(currentVaultYear === 'all' ? 2026 : currentVaultYear);

    rows.forEach(r => {
        let monthBadge = '';
        if (r.totalPayNum > 0 && r.totalPayNum === maxPay) {
            monthBadge += `<span class="badge-tag badge-best-income">🏆 Top Pay</span>`;
        }
        if (r.hourlyRateNum > 0 && r.hourlyRateNum === maxRate) {
            monthBadge += `<span class="badge-tag badge-best-rate">⚡ Peak Rate</span>`;
        }

        const isExp = !!expandedMonths[r.month];
        const { shifts } = getVaultRecordsForMonth(r.month);
        const shiftCountTag = shifts.length > 0 ? `<span class="badge-tag" style="background:rgba(56,189,248,0.14);color:#38bdf8;border:1px solid rgba(56,189,248,0.3);">${shifts.length} shifts</span>` : '';
        const goalBadgeTag = buildMonthlyGoalBadgeHtml(r);

        const irsVal = fmtMoneyVal(r.irsDeductionNum !== undefined ? r.irsDeductionNum : ((r.milesNum || 0) * activeRate));
        const taxNum = r.taxesNum !== undefined ? r.taxesNum : parseMoneyVal(r.taxes);
        const gasNum = r.gasNum !== undefined ? r.gasNum : parseMoneyVal(r.gas);
        const netVal = fmtMoneyVal(r.netKeepNum !== undefined ? r.netKeepNum : Math.max(0, (r.totalPayNum || 0) - taxNum - gasNum));

        html += `
            <tr class="month-clickable-row ${isExp ? 'expanded' : ''}" data-action="toggle-month" data-month="${escapeHtml(r.month)}">
                <td>
                    <div class="mcell-month-wrap">
                        <div class="mcell-month-top">
                            <span class="month-expand-chevron">▶</span>
                            <strong>${escapeHtml(r.month)}</strong>
                            ${shiftCountTag}
                            ${goalBadgeTag}
                        </div>
                        ${monthBadge ? `<div class="mcell-badges">${monthBadge}</div>` : ''}
                    </div>
                </td>
                <td>
                    <div class="mcell-stack">
                        <span class="mcell-primary">${escapeHtml(r.activeHours)} act</span>
                        <span class="mcell-sub">${escapeHtml(r.hours)} dash</span>
                    </div>
                </td>
                <td>
                    <div class="mcell-stack">
                        <span class="mcell-primary">${escapeHtml(r.miles)} mi</span>
                        <span class="mcell-sub deduction-val">${escapeHtml(irsVal)} IRS</span>
                    </div>
                </td>
                <td>
                    <div class="mcell-stack">
                        <span class="mcell-primary">${Number(r.deliveries || 0).toLocaleString('en-US')} ord</span>
                        <span class="mcell-sub">${escapeHtml(r.noTipping)} no-tip (${escapeHtml(r.pctNoTipping)})</span>
                    </div>
                </td>
                <td>
                    <div class="mcell-stack">
                        <span class="mcell-primary">Base ${escapeHtml(r.basePay)}</span>
                        <span class="mcell-sub positive-val">Tips ${escapeHtml(r.tips)} • Cash ${escapeHtml(r.cashTips)}</span>
                    </div>
                </td>
                <td>
                    <div class="mcell-stack">
                        <span class="mcell-primary">Tax ${escapeHtml(r.taxes)}</span>
                        <span class="mcell-sub gas-val">Gas ${escapeHtml(r.gas)}</span>
                    </div>
                </td>
                <td>
                    <div class="mcell-stack">
                        <span class="mcell-primary positive-val">${escapeHtml(r.totalPay)}</span>
                        <span class="mcell-sub">Net ${escapeHtml(netVal)}</span>
                    </div>
                </td>
                <td><span class="mcell-rate-pill">${escapeHtml(r.hourlyRate)}/hr</span></td>
            </tr>
            ${buildDrilldownDrawerHtml(r.month)}
        `;
    });

    tbody.innerHTML = html;
}

function renderTable(rows) {
    lastRenderedMonthlyRows = Array.isArray(rows) ? rows : [];
    // Lazy Monthly Modes: ONLY render the currently active view!
    if (currentMonthlyViewMode === 'spotlight') {
        renderMonthlySpotlight();
    } else if (currentMonthlyViewMode === 'table') {
        renderMonthlyTableDom(lastRenderedMonthlyRows);
        if (lastRenderedTotalInfo) renderTotalRowDom();
    } else if (currentMonthlyViewMode === 'cards') {
        renderMonthlyCards(lastRenderedMonthlyRows);
    }
}

function renderTotalRowDom() {
    const tfoot = document.getElementById('dashTableFoot');
    if (!tfoot || !lastRenderedTotalInfo || !lastRenderedTotalInfo.row) return;

    const { row, totalMiles, finSummary } = lastRenderedTotalInfo;
    const fin = finSummary || lastFinancialSummary || computeFinancialSummary({
        totalEarnings: parseMoneyVal(row[9]),
        totalGas: parseMoneyVal(row[13]),
        totalMiles: totalMiles || parseMoneyVal(row[3]) || 0
    });
    const totalDeductionVal = fmtMoneyVal(fin.irsDeduction);
    const netTotalVal = fmtMoneyVal(fin.trueNetKeep);

    tfoot.innerHTML = `
        <tr>
            <td><strong>${escapeHtml(row[0] || 'Total')}</strong></td>
            <td>
                <div class="mcell-stack">
                    <span class="mcell-primary">${escapeHtml(row[2] || '0')} act</span>
                    <span class="mcell-sub">${escapeHtml(row[1] || '0')} dash</span>
                </div>
            </td>
            <td>
                <div class="mcell-stack">
                    <span class="mcell-primary">${escapeHtml(row[3] || '0')} mi</span>
                    <span class="mcell-sub deduction-val">${escapeHtml(totalDeductionVal)} IRS</span>
                </div>
            </td>
            <td>
                <div class="mcell-stack">
                    <span class="mcell-primary">${escapeHtml(row[4] || '0')} ord</span>
                    <span class="mcell-sub">${escapeHtml(row[11] || '0')} no-tip (${escapeHtml(row[12] || '0%')})</span>
                </div>
            </td>
            <td>
                <div class="mcell-stack">
                    <span class="mcell-primary">Base ${escapeHtml(row[5] || '$0')}</span>
                    <span class="mcell-sub positive-val">Tips ${escapeHtml(row[6] || '$0')} • Cash ${escapeHtml(row[7] || '$0')}</span>
                </div>
            </td>
            <td>
                <div class="mcell-stack">
                    <span class="mcell-primary">Tax ${escapeHtml(row[8] || '$0')}</span>
                    <span class="mcell-sub gas-val">Gas ${escapeHtml(row[13] || '$0.00')}</span>
                </div>
            </td>
            <td>
                <div class="mcell-stack">
                    <span class="mcell-primary positive-val">${escapeHtml(row[9] || '$0')}</span>
                    <span class="mcell-sub">Net ${escapeHtml(netTotalVal)}</span>
                </div>
            </td>
            <td><span class="mcell-rate-pill">${escapeHtml(row[10] || '$0')}/hr</span></td>
        </tr>
    `;
}

function renderTotalRow(row, totalMiles, finSummary) {
    lastRenderedTotalInfo = { row, totalMiles, finSummary };
    if (currentMonthlyViewMode === 'table') {
        renderTotalRowDom();
    } else if (currentMonthlyViewMode === 'spotlight' && lastRenderedMonthlyRows.length > 0) {
        renderMonthlySpotlight();
    }
}

/* ==========================================================================
   ADVANCED CHART.JS VISUALIZER
   ========================================================================== */
function switchChart(type) {
    currentChartType = type;

    ['line', 'bar', 'tipSplit', 'donut', 'efficiency', 'heatmap'].forEach(t => {
        const btn = document.getElementById('chartBtn' + t.charAt(0).toUpperCase() + t.slice(1));
        if (btn) {
            if (t === type) btn.classList.add('active');
            else btn.classList.remove('active');
        }
    });

    const badge = document.getElementById('chartSubtitleBadge');
    if (badge) {
        if (type === 'line') badge.textContent = 'Earnings Trend Over Time';
        else if (type === 'bar') badge.textContent = 'Monthly Pay vs. Gas Expenses';
        else if (type === 'tipSplit') badge.textContent = 'Monthly Tipped vs. No-Tip Deliveries';
        else if (type === 'donut') badge.textContent = 'Revenue & Expense Distribution';
        else if (type === 'efficiency') badge.textContent = 'Earnings Generated Per Mile Driven';
        else if (type === 'heatmap') badge.textContent = 'Best Days of Week ($/hr)';
    }

    if (cachedChartData) {
        renderChart(type);
    }
}

function renderChart(type = 'line') {
    if (!cachedChartData) return;
    const canvas = document.getElementById('earningsChart');
    if (!canvas) return;

    try {
        if (typeof Chart === 'undefined') {
            console.warn("Chart.js is not loaded.");
            return;
        }

        const ctx = canvas.getContext('2d');
        if (earningsChartInstance) {
            earningsChartInstance.destroy();
        }

        const { labels, earnings, gas, efficiency, tippedOrders, noTipOrders, breakdown } = cachedChartData;

        const crimsonGradient = ctx.createLinearGradient(0, 0, 0, 320);
        crimsonGradient.addColorStop(0, 'rgba(255, 48, 8, 0.45)');
        crimsonGradient.addColorStop(0.6, 'rgba(255, 48, 8, 0.12)');
        crimsonGradient.addColorStop(1, 'rgba(255, 48, 8, 0.0)');

        const cyanGradient = ctx.createLinearGradient(0, 0, 0, 320);
        cyanGradient.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
        cyanGradient.addColorStop(1, 'rgba(56, 189, 248, 0.0)');

        let chartConfig = {};

        if (type === 'line') {
            chartConfig = {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label: 'Gross Earnings ($)',
                        data: earnings,
                        borderColor: '#ff3008',
                        backgroundColor: crimsonGradient,
                        borderWidth: 3.5,
                        fill: true,
                        tension: 0.38,
                        pointBackgroundColor: '#ff6542',
                        pointBorderColor: '#090d16',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 8
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: 'rgba(15, 23, 42, 0.95)',
                            titleFont: { family: 'Plus Jakarta Sans', size: 13, weight: '700' },
                            bodyFont: { family: 'Outfit', size: 13 },
                            borderColor: 'rgba(255, 48, 8, 0.4)',
                            borderWidth: 1,
                            padding: 12,
                            displayColors: false,
                            callbacks: {
                                label: (ctx) => `Earnings: $${ctx.parsed.y.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                            }
                        }
                    },
                    scales: {
                        x: { ticks: { color: '#94a3b8', font: { family: 'Plus Jakarta Sans', size: 11 } }, grid: { color: 'rgba(255,255,255,0.04)' } },
                        y: { 
                            ticks: { 
                                color: '#94a3b8', 
                                font: { family: 'Outfit', size: 11 },
                                callback: (v) => '$' + v.toLocaleString()
                            }, 
                            grid: { color: 'rgba(255,255,255,0.04)' } 
                        }
                    }
                }
            };
        } else if (type === 'bar') {
            chartConfig = {
                type: 'bar',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'Total Pay ($)',
                            data: earnings,
                            backgroundColor: 'rgba(16, 185, 129, 0.85)',
                            borderColor: '#10b981',
                            borderWidth: 1,
                            borderRadius: 8
                        },
                        {
                            label: 'Gas Spent ($)',
                            data: gas,
                            backgroundColor: 'rgba(244, 63, 94, 0.85)',
                            borderColor: '#f43f5e',
                            borderWidth: 1,
                            borderRadius: 8
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: '#cbd5e1', font: { family: 'Plus Jakarta Sans', weight: '600' } } },
                        tooltip: {
                            backgroundColor: 'rgba(15, 23, 42, 0.95)',
                            borderColor: 'rgba(255, 255, 255, 0.1)',
                            borderWidth: 1,
                            padding: 12
                        }
                    },
                    scales: {
                        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.04)' } },
                        y: { 
                            ticks: { 
                                color: '#94a3b8',
                                callback: (v) => '$' + v.toLocaleString()
                            }, 
                            grid: { color: 'rgba(255,255,255,0.04)' } 
                        }
                    }
                }
            };
        } else if (type === 'tipSplit') {
            chartConfig = {
                type: 'bar',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'Tipped Orders',
                            data: tippedOrders,
                            backgroundColor: 'rgba(16, 185, 129, 0.85)',
                            borderColor: '#10b981',
                            borderWidth: 1,
                            borderRadius: 8
                        },
                        {
                            label: 'No-Tip Orders',
                            data: noTipOrders,
                            backgroundColor: 'rgba(244, 63, 94, 0.85)',
                            borderColor: '#f43f5e',
                            borderWidth: 1,
                            borderRadius: 8
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: '#cbd5e1', font: { family: 'Plus Jakarta Sans', weight: '600' } } },
                        tooltip: {
                            backgroundColor: 'rgba(15, 23, 42, 0.95)',
                            borderColor: 'rgba(255, 255, 255, 0.1)',
                            borderWidth: 1,
                            padding: 12,
                            callbacks: {
                                label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw} orders`
                            }
                        }
                    },
                    scales: {
                        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.04)' } },
                        y: { 
                            ticks: { 
                                color: '#94a3b8',
                                stepSize: 20
                            }, 
                            grid: { color: 'rgba(255,255,255,0.04)' } 
                        }
                    }
                }
            };
        } else if (type === 'donut') {
            chartConfig = {
                type: 'doughnut',
                data: {
                    labels: ['Base Pay', 'App Tips', 'Cash Tips', 'Gas Spent', 'Taxes'],
                    datasets: [{
                        data: [
                            breakdown.basePay,
                            breakdown.tips,
                            breakdown.cashTips,
                            breakdown.gas,
                            breakdown.taxes
                        ],
                        backgroundColor: [
                            '#38bdf8', // Base Pay
                            '#10b981', // Tips
                            '#f59e0b', // Cash Tips
                            '#f43f5e', // Gas
                            '#a855f7'  // Taxes
                        ],
                        borderWidth: 2,
                        borderColor: '#080c14'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '65%',
                    plugins: {
                        legend: {
                            position: window.innerWidth < 768 ? 'bottom' : 'right',
                            labels: { color: '#cbd5e1', font: { family: 'Plus Jakarta Sans', size: 12, weight: '500' }, padding: 14 }
                        },
                        tooltip: {
                            backgroundColor: 'rgba(15, 23, 42, 0.95)',
                            borderColor: 'rgba(255, 255, 255, 0.1)',
                            borderWidth: 1,
                            padding: 12,
                            callbacks: {
                                label: (ctx) => ` ${ctx.label}: $${ctx.raw.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                            }
                        }
                    }
                }
            };
        } else if (type === 'efficiency') {
            chartConfig = {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label: 'Earnings Per Mile ($/mi)',
                        data: efficiency,
                        borderColor: '#38bdf8',
                        backgroundColor: cyanGradient,
                        borderWidth: 3.5,
                        fill: true,
                        tension: 0.38,
                        pointBackgroundColor: '#38bdf8',
                        pointBorderColor: '#090d16',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 8
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: 'rgba(15, 23, 42, 0.95)',
                            borderColor: 'rgba(56, 189, 248, 0.4)',
                            borderWidth: 1,
                            padding: 12,
                            callbacks: {
                                label: (ctx) => `Efficiency: $${ctx.parsed.y.toFixed(2)} per mile`
                            }
                        }
                    },
                    scales: {
                        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.04)' } },
                        y: { 
                            ticks: { 
                                color: '#94a3b8',
                                callback: (v) => '$' + v.toFixed(2) + '/mi'
                            }, 
                            grid: { color: 'rgba(255,255,255,0.04)' } 
                        }
                    }
                }
            };
        } else if (type === 'heatmap') {
            const peakDays = Array.isArray(cachedChartData.peakDays) ? cachedChartData.peakDays : [];
            const dayLabels = peakDays.length > 0 ? peakDays.map(d => d.label) : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
            const dayRates = peakDays.length > 0 ? peakDays.map(d => parseFloat(d.rate.toFixed(2))) : [0, 0, 0, 0, 0, 0, 0];
            const maxDayRate = Math.max(...dayRates, 1);
            const barColors = dayRates.map(r => {
                if (r <= 0) return 'rgba(100, 116, 139, 0.35)';
                const ratio = r / maxDayRate;
                if (ratio >= 0.85) return 'rgba(16, 185, 129, 0.9)';
                if (ratio >= 0.65) return 'rgba(56, 189, 248, 0.85)';
                return 'rgba(251, 146, 60, 0.85)';
            });
            chartConfig = {
                type: 'bar',
                data: {
                    labels: dayLabels,
                    datasets: [{
                        label: 'Avg Active $/hr',
                        data: dayRates,
                        backgroundColor: barColors,
                        borderColor: '#38bdf8',
                        borderWidth: 1,
                        borderRadius: 8
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: 'rgba(15, 23, 42, 0.95)',
                            borderColor: 'rgba(16, 185, 129, 0.4)',
                            borderWidth: 1,
                            padding: 12,
                            callbacks: {
                                label: (ctx) => {
                                    const d = peakDays[ctx.dataIndex];
                                    const extra = d ? ` (${d.shifts} shifts • ${fmtMoneyVal(d.earnings)})` : '';
                                    return ` $${Number(ctx.parsed.y || 0).toFixed(2)}/hr${extra}`;
                                }
                            }
                        }
                    },
                    scales: {
                        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.04)' } },
                        y: {
                            ticks: {
                                color: '#94a3b8',
                                callback: (v) => '$' + Number(v).toFixed(0) + '/hr'
                            },
                            grid: { color: 'rgba(255,255,255,0.04)' }
                        }
                    }
                }
            };
        }

        earningsChartInstance = new Chart(ctx, chartConfig);
    } catch (chartErr) {
        console.error("Error building Chart:", chartErr);
    }
}

/* ==========================================================================
   DASHER TRACKER HQ (v4.0.0) — MULTI-YEAR VAULT, ADMIN GATE & MODAL LOGIC
   ========================================================================== */
function showHqToast(message, isError = false) {
    const container = document.getElementById('hqToastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `hq-toast ${isError ? 'error' : ''}`;
    toast.innerHTML = `<span>${isError ? '⚠️' : '✅'}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 4500);
}

/* --- 1. Multi-Year Vault Selector --- */
function renderVaultYearSelectorPills() {
    const pillsContainer = document.getElementById('vaultYearPills');
    if (!pillsContainer) return;

    const yearSet = new Set([2026, 2027]);
    if (Array.isArray(liveVaultData.years)) {
        liveVaultData.years.forEach(y => { if (y) yearSet.add(Number(y)); });
    }
    (liveVaultData.shifts || []).forEach(s => { if (s.year) yearSet.add(Number(s.year)); });
    (liveVaultData.gas || []).forEach(g => { if (g.year) yearSet.add(Number(g.year)); });

    const sortedYears = Array.from(yearSet).sort((a, b) => a - b);

    let html = `<button type="button" class="vault-year-btn ${currentVaultYear === 'all' ? 'active' : ''}" data-year="all" onclick="selectVaultYear('all')">All-Time</button>`;
    sortedYears.forEach(yr => {
        const isActive = Number(currentVaultYear) === Number(yr);
        html += `<button type="button" class="vault-year-btn ${isActive ? 'active' : ''}" data-year="${yr}" onclick="selectVaultYear(${yr})">${yr}</button>`;
    });
    pillsContainer.innerHTML = html;
}

function formatHrsMinsFromFloat(hrsFloat) {
    const totalMins = Math.round((hrsFloat || 0) * 60);
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    return `${h}:${m < 10 ? '0' + m : m}`;
}

function selectVaultYear(yearVal) {
    currentVaultYear = yearVal === 'all' ? 'all' : Number(yearVal);
    renderVaultYearSelectorPills();
    processData(cachedRawCsvData || []);
}

function renderVaultYearFromRecords(targetYear) {
    currentVaultYear = targetYear === 'all' ? 'all' : Number(targetYear);
    processData(cachedRawCsvData || []);
}

/* --- 1b. Clean 4-Tab Workspace Navigation & Recent Shift Snapshot (v5.0.0) --- */
let currentWorkspaceTab = 'overview';

function switchWorkspaceTab(tabName) {
    currentWorkspaceTab = tabName || 'overview';
    document.querySelectorAll('#workspaceNavDock .workspace-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-ws-tab') === currentWorkspaceTab);
    });
    document.querySelectorAll('.workspace-view-pane').forEach(pane => {
        const isMatch = pane.getAttribute('data-ws-pane') === currentWorkspaceTab;
        pane.style.display = isMatch ? 'block' : 'none';
        pane.classList.toggle('active', isMatch);
    });
    if (currentWorkspaceTab === 'overview' && earningsChartInstance) {
        setTimeout(() => {
            try { earningsChartInstance.resize(); } catch (e) {}
        }, 60);
    }
}

function renderRecentShiftsSnapshot() {
    const listEl = document.getElementById('recentShiftsMiniList');
    const badgeEl = document.getElementById('recentShiftsCountBadge');
    if (!listEl) return;

    const allShifts = Array.isArray(liveVaultData.shifts) ? liveVaultData.shifts : [];
    const filteredShifts = currentVaultYear === 'all'
        ? allShifts
        : allShifts.filter(s => Number(s.year || 2026) === Number(currentVaultYear));

    if (badgeEl) {
        badgeEl.textContent = `${filteredShifts.length} Logged Shifts`;
    }

    if (filteredShifts.length === 0) {
        listEl.innerHTML = `
            <div class="recent-shift-mini-row">
                <div class="rs-mini-left">
                    <span class="rs-mini-date">No shifts logged for this year yet</span>
                    <span class="rs-mini-meta">Click "+ Log Shift / Add Data" to record a shift</span>
                </div>
            </div>
        `;
        return;
    }

    const isAdmin = isAdminUiUnlocked();
    const latestFive = filteredShifts.slice(-5).reverse();
    listEl.innerHTML = latestFive.map(s => {
        const pay = Number(s.total || 0);
        const rate = Number(s.hourlyRate || 0);
        const deliv = Number(s.deliveries || 0);
        const miles = Number(s.miles || 0);
        const startLabel = escapeHtml(String(s.start || s.month || 'Shift').replace(/:00$/, ''));
        const sId = escapeHtml(s.id || '');
        const sStart = escapeHtml(s.start || '');
        const adminBtns = isAdmin ? `
            <div class="crud-action-cluster">
                <button type="button" class="btn-shift-edit" data-action="edit-shift" data-shift-id="${sId}" data-shift-start="${sStart}" title="Edit Shift &amp; Reimbursements">✏️ Edit</button>
                <button type="button" class="btn-shift-delete btn-crud-mini" data-action="delete-shift" data-shift-id="${sId}" data-shift-start="${sStart}" title="Delete Shift" aria-label="Delete Shift">🗑️</button>
            </div>
        ` : '';
        return `
            <div class="recent-shift-mini-row">
                <div class="rs-mini-left">
                    <span class="rs-mini-date">${startLabel}</span>
                    <span class="rs-mini-meta">🛍️ ${deliv} orders • 🚗 ${miles} mi • ⏱️ ${escapeHtml(String(s.activeHours || s.hours || '0:00'))}</span>
                </div>
                <div class="rs-mini-right">
                    <span class="rs-mini-pay">$${pay.toFixed(2)}</span>
                    <span class="rs-mini-rate">$${rate.toFixed(2)}/hr</span>
                </div>
                ${adminBtns}
            </div>
        `;
    }).join('');
}

/* --- 2. Cryptographic Admin Auth & POST-Only Mutation Gateway (v7.0.0) --- */
function isAdminUiUnlocked() {
    return !!(currentAdminUser && currentAdminUser.email);
}

function saveGisToken(accessToken, expiresInSec, email) {
    if (!accessToken) return;
    const ttlMs = Math.max(60, Number(expiresInSec) || 3500) * 1000;
    gisTokenState = {
        accessToken: String(accessToken),
        expiresAt: Date.now() + ttlMs - 30000,
        email: String(email || '').toLowerCase().trim()
    };
    try {
        sessionStorage.setItem(GIS_TOKEN_STORAGE_KEY, JSON.stringify(gisTokenState));
    } catch (e) {}
}

function getStoredGisToken() {
    if (gisTokenState && gisTokenState.accessToken && gisTokenState.expiresAt > Date.now()) {
        return gisTokenState;
    }
    try {
        const raw = sessionStorage.getItem(GIS_TOKEN_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.accessToken && Number(parsed.expiresAt) > Date.now()) {
                gisTokenState = parsed;
                return gisTokenState;
            }
            sessionStorage.removeItem(GIS_TOKEN_STORAGE_KEY);
        }
    } catch (e) {}
    gisTokenState = null;
    return null;
}

function clearGisToken() {
    gisTokenState = null;
    try {
        sessionStorage.removeItem(GIS_TOKEN_STORAGE_KEY);
    } catch (e) {}
}

async function getAdminAuthPayload() {
    try {
        const authInst = getDasherAuthInstance();
        if (authInst && authInst.currentUser) {
            const idToken = await authInst.currentUser.getIdToken();
            if (idToken) {
                return {
                    idToken,
                    adminEmail: String(authInst.currentUser.email || (currentAdminUser && currentAdminUser.email) || '').toLowerCase().trim()
                };
            }
        }
    } catch (e) {
        console.warn('Could not fetch Firebase ID token, checking GIS token fallback:', e);
    }

    const gis = getStoredGisToken();
    if (gis && gis.accessToken && currentAdminUser && currentAdminUser.email) {
        return {
            accessToken: gis.accessToken,
            adminEmail: String(currentAdminUser.email).toLowerCase().trim()
        };
    }

    return null;
}

async function postApiSilent(action, payloadObj = {}) {
    try {
        const authPayload = await getAdminAuthPayload();
        if (!authPayload) return null;
        const res = await fetch(API_BASE_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action, ...authPayload, ...payloadObj })
        });
        return await res.json();
    } catch (e) {
        return null;
    }
}

async function postApiMutation(action, payloadObj = {}) {
    const authPayload = await getAdminAuthPayload();
    if (!authPayload) {
        showHqToast('Admin session expired — please sign in with Google.', true);
        openAdminAuthModal();
        return null;
    }

    const res = await fetch(API_BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, ...authPayload, ...payloadObj })
    });
    const json = await res.json();
    if (json && !json.success && /unauthorized|token|expired/i.test(String(json.error || ''))) {
        showHqToast(json.error || 'Admin session expired — please sign in with Google.', true);
        openAdminAuthModal();
    }
    return json;
}

function refreshAdminGatedViews() {
    renderRecentShiftsSnapshot();
    if (lastRenderedMonthlyRows.length > 0) {
        renderTable(lastRenderedMonthlyRows);
    }
    if (cachedSummaryEarnings !== null && cachedSummaryGas !== null) {
        renderItemizedLedger(cachedSummaryEarnings, cachedSummaryGas, lastFinancialSummary);
    }
}

async function computeSha256Hex(text) {
    const clean = String(text || '').toLowerCase().trim();
    if (!clean) return '';
    if (window.crypto && window.crypto.subtle) {
        const msgBuffer = new TextEncoder().encode(clean);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return '';
}

async function isAuthorizedAdminEmail(email) {
    if (!email) return false;
    const h = await computeSha256Hex(email);
    return h === ADMIN_IDENTITY_HASH;
}

function isValidLifetimeValue(val) {
    return val !== undefined && val !== null && val !== '' && Number.isFinite(Number(val)) && Number(val) > 0;
}

async function initAdminAuthState() {
    let restoredFromLocal = false;
    try {
        const saved = localStorage.getItem(ADMIN_AUTH_STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed && parsed.email && (await isAuthorizedAdminEmail(parsed.email))) {
                applyAdminUnlockedState(parsed.email, false);
                restoredFromLocal = true;
            }
        }
    } catch (e) {}

    // Always attach Firebase OAuth session & redirect listeners (even when restored from localStorage)
    try {
        const authInst = getDasherAuthInstance();
        if (authInst) {
            authInst.getRedirectResult().then(async (res) => {
                if (res && res.user && res.user.email) {
                    if (await isAuthorizedAdminEmail(res.user.email)) {
                        applyAdminUnlockedState(res.user.email, true);
                    } else {
                        authInst.signOut().catch(() => {});
                    }
                }
            }).catch(() => {});

            authInst.onAuthStateChanged(async (user) => {
                if (user && user.email) {
                    if (await isAuthorizedAdminEmail(user.email)) {
                        applyAdminUnlockedState(user.email, false);
                    }
                }
            });
        }
    } catch (e) {}

    if (!restoredFromLocal) {
        applyAdminLockedState();
    }
}

function applyAdminUnlockedState(email, showToastFlag = true) {
    currentAdminUser = { email: String(email).toLowerCase().trim(), verifiedAt: Date.now() };
    try {
        localStorage.setItem(ADMIN_AUTH_STORAGE_KEY, JSON.stringify(currentAdminUser));
    } catch (e) {}

    const lockBtn = document.getElementById('adminLockBtn');
    const unlockedWrap = document.getElementById('adminUnlockedControls');
    const emailLabel = document.getElementById('adminVerifiedEmailLabel');

    if (lockBtn) lockBtn.style.display = 'none';
    if (unlockedWrap) unlockedWrap.style.display = 'flex';
    if (emailLabel) emailLabel.textContent = '🔓 Admin Verified';

    closeAdminAuthModal();
    refreshAdminGatedViews();
    if (showToastFlag) {
        showHqToast('Admin HQ Unlocked');
    }
    syncCloudEosDraft(false);
}

function applyAdminLockedState() {
    currentAdminUser = null;
    clearGisToken();
    try {
        localStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
        const authInst = getDasherAuthInstance();
        if (authInst) {
            authInst.signOut().catch(() => {});
        }
    } catch (e) {}

    const lockBtn = document.getElementById('adminLockBtn');
    const unlockedWrap = document.getElementById('adminUnlockedControls');
    if (lockBtn) lockBtn.style.display = 'inline-flex';
    if (unlockedWrap) unlockedWrap.style.display = 'none';
    refreshAdminGatedViews();
}

function signOutAdmin() {
    applyAdminLockedState();
    closeAddDataModal();
    showHqToast('Admin HQ Locked');
}

function openAdminAuthModal() {
    const overlay = document.getElementById('adminAuthModalOverlay');
    const errEl = document.getElementById('adminAuthErrorMsg');
    if (errEl) errEl.style.display = 'none';
    if (overlay) overlay.style.display = 'flex';
}

function closeAdminAuthModal() {
    const overlay = document.getElementById('adminAuthModalOverlay');
    if (overlay) overlay.style.display = 'none';
}

function signInWithGisTokenFallback(errEl) {
    return new Promise((resolve) => {
        if (window.google && window.google.accounts && window.google.accounts.oauth2) {
            const tokenClient = window.google.accounts.oauth2.initTokenClient({
                client_id: GOOGLE_OAUTH_CLIENT_ID,
                scope: 'email profile openid',
                prompt: 'select_account',
                callback: async (tokenResponse) => {
                    if (tokenResponse && tokenResponse.access_token) {
                        try {
                            const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                                headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                            });
                            const info = await r.json();
                            const email = (info && info.email) ? info.email : '';
                            if (await isAuthorizedAdminEmail(email)) {
                                saveGisToken(tokenResponse.access_token, tokenResponse.expires_in, email);
                                applyAdminUnlockedState(email, true);
                                resolve(true);
                                return;
                            } else {
                                if (errEl) {
                                    errEl.textContent = '🚫 Access Denied: Unauthorized Google account.';
                                    errEl.style.display = 'block';
                                }
                                resolve(false);
                                return;
                            }
                        } catch (e) {}
                    }
                    resolve(false);
                }
            });
            tokenClient.requestAccessToken();
        } else {
            resolve(false);
        }
    });
}

async function handleAdminGoogleSignIn(event) {
    if (event) event.preventDefault();
    const errEl = document.getElementById('adminAuthErrorMsg');
    if (errEl) errEl.style.display = 'none';

    const authInst = getDasherAuthInstance();
    try {
        if (authInst && typeof firebase !== 'undefined' && firebase.auth) {
            const provider = new firebase.auth.GoogleAuthProvider();
            provider.setCustomParameters({ prompt: 'select_account' });
            const result = await authInst.signInWithPopup(provider);
            const email = (result && result.user && result.user.email) ? result.user.email : '';
            if (await isAuthorizedAdminEmail(email)) {
                applyAdminUnlockedState(email, true);
                return;
            } else {
                await authInst.signOut().catch(() => {});
                if (errEl) {
                    errEl.textContent = '🚫 Access Denied: Unauthorized Google account.';
                    errEl.style.display = 'block';
                }
                return;
            }
        }
    } catch (popupErr) {
        if (popupErr && (popupErr.code === 'auth/popup-closed-by-user' || popupErr.code === 'auth/cancelled-popup-request')) {
            return;
        }
        // Fallback 1: Google Identity Services OAuth2 popup if Firebase popup is blocked
        const gisHandled = await signInWithGisTokenFallback(errEl);
        if (gisHandled) return;

        // Fallback 2: Full-page Google OAuth redirect if browser blocks all popups
        if (authInst && popupErr && (popupErr.code === 'auth/popup-blocked' || popupErr.code === 'auth/operation-not-supported-in-this-environment')) {
            try {
                const provider = new firebase.auth.GoogleAuthProvider();
                provider.setCustomParameters({ prompt: 'select_account' });
                await authInst.signInWithRedirect(provider);
                return;
            } catch (e) {}
        }

        console.warn('Google Auth popup notice:', popupErr);
        if (errEl) {
            errEl.textContent = '🚫 Google Sign-In failed or was blocked by browser popup settings.';
            errEl.style.display = 'block';
        }
    }
}

/* --- 3. + Add Data to Vault Modal, Clean Resets & Live Bulk Calculators --- */
let activeGasStationInputEl = null;

function getCurrentLocalDateAndIso() {
    const now = new Date();
    const tzOffsetMs = now.getTimezoneOffset() * 60000;
    const localIso = new Date(now.getTime() - tzOffsetMs).toISOString().slice(0, 16);
    const localDate = localIso.slice(0, 10);
    return { localIso, localDate };
}

function resetShiftFormClean() {
    const form = document.getElementById('hqFormShift');
    if (form && typeof form.reset === 'function') form.reset();

    const { localIso } = getCurrentLocalDateAndIso();
    const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el) el.value = v;
    };
    setVal('shiftStartInput', localIso);
    setVal('shiftEndInput', localIso);
    setVal('shiftActiveHoursInput', '');
    setVal('shiftMilesInput', '');
    setVal('shiftDeliveriesInput', '');
    setVal('shiftNoTipsInput', '0');
    setVal('shiftBasePayInput', '');
    setVal('shiftTipsInput', '');
    setVal('shiftCashTipsInput', '0.00');
    const allowLongChk = document.getElementById('shiftAllowLongDurationChk');
    if (allowLongChk) allowLongChk.checked = false;
    const durWarnBanner = document.getElementById('shiftDurationWarningBanner');
    if (durWarnBanner) durWarnBanner.style.display = 'none';

    // Reset Off-App Tips rows back to 1 clean row
    const offAppContainer = document.getElementById('offAppTipsRowsContainer');
    if (offAppContainer) {
        offAppContainer.innerHTML = '';
        addOffAppTipRow('Cash', 0, '');
    }

    // Reset Misc Pay rows back to 1 clean row
    const miscContainer = document.getElementById('miscPayRowsContainer');
    if (miscContainer) {
        const rows = Array.from(miscContainer.querySelectorAll('.misc-pay-row'));
        rows.forEach((r, idx) => {
            if (idx === 0) {
                const sel = r.querySelector('.misc-type-select');
                const amt = r.querySelector('.misc-amount-input');
                const note = r.querySelector('.misc-note-input');
                const dateEl = r.querySelector('.misc-date-input');
                if (sel) sel.value = '';
                if (amt) amt.value = '0.00';
                if (note) note.value = '';
                if (dateEl) { delete dateEl.dataset.touched; dateEl.value = getShiftFormDefaultIsoDate(); }
            } else {
                r.remove();
            }
        });
    }
    recalcShiftPreview();
}

function resetGasFormClean() {
    const form = document.getElementById('hqFormGas');
    if (form && typeof form.reset === 'function') form.reset();

    const { localDate } = getCurrentLocalDateAndIso();
    const container = document.getElementById('gasRowsContainer');
    if (container) {
        const rows = Array.from(container.querySelectorAll('.gas-entry-row'));
        rows.forEach((r, idx) => {
            if (idx === 0) {
                const d = r.querySelector('.gas-date-input');
                const s = r.querySelector('.gas-station-input');
                const p = r.querySelector('.gas-price-input');
                const g = r.querySelector('.gas-gallons-input');
                const t = r.querySelector('.gas-total-input');
                if (d) d.value = localDate;
                if (s) s.value = '';
                if (p) p.value = '';
                if (g) g.value = '';
                if (t) t.value = '';
            } else {
                r.remove();
            }
        });
    }
    activeGasStationInputEl = null;
    recalcGasPreview();
}

function resetExpenseFormClean() {
    const form = document.getElementById('hqFormExpense');
    if (form && typeof form.reset === 'function') form.reset();

    const { localDate } = getCurrentLocalDateAndIso();
    const container = document.getElementById('expenseRowsContainer');
    if (container) {
        const rows = Array.from(container.querySelectorAll('.expense-entry-row'));
        rows.forEach((r, idx) => {
            if (idx === 0) {
                const d = r.querySelector('.exp-date-input');
                const c = r.querySelector('.exp-category-input');
                const n = r.querySelector('.exp-name-input');
                const desc = r.querySelector('.exp-desc-input');
                const cost = r.querySelector('.exp-cost-input');
                if (d) d.value = localDate;
                if (c) c.value = 'Gear';
                if (n) n.value = '';
                if (desc) desc.value = '';
                if (cost) cost.value = '';
            } else {
                r.remove();
            }
        });
    }
    recalcExpensePreview();
}

let currentEosMode = 'shift'; // 'shift' | 'gas' | 'edit'
let isRestoringEosDraft = false;
const EOS_DRAFT_KEY = 'dasher_eos_draft_v6';

const EOS_LIGHTNING_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>';
const EOS_GAS_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 22V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"></path><path d="M13 10h2a2 2 0 0 1 2 2v5a2 2 0 0 0 4 0v-7l-3-3"></path><line x1="2" y1="22" x2="14" y2="22"></line><line x1="6" y1="9" x2="10" y2="9"></line></svg>';
const EOS_EDIT_SVG = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>';

function setEosMode(mode) {
    currentEosMode = mode || 'shift';
    const card = document.querySelector('.eos-modal-card');
    if (card) card.setAttribute('data-eos-mode', currentEosMode);

    const titleEl = document.getElementById('addDataModalTitle');
    const subEl = document.getElementById('eosModalSub');
    const vaultBadge = document.getElementById('shiftVaultTargetBadge');
    const iconEl = document.getElementById('eosModalIcon');
    const submitBtn = document.getElementById('submitShiftBtn');
    const draftBtn = document.getElementById('saveDraftBtn');
    const clearBtn = document.getElementById('clearShiftFormBtn');
    const badgeEl = document.getElementById('eosModeBadge');
    const shiftGrid = document.getElementById('hqFormShift');
    const optBar = document.getElementById('eosOptionalBar');
    const gasSec = document.getElementById('eosSecGas');
    const expSec = document.getElementById('eosSecExpense');
    const ratSec = document.getElementById('eosSecRatings');
    const hideGasBtn = document.getElementById('eosHideGasBtn');
    const draftPill = document.getElementById('eosDraftPill');

    if (currentEosMode === 'gas') {
        if (titleEl) titleEl.textContent = 'Log Gas Fill-Up(s)';
        if (subEl) { subEl.textContent = 'Quick gas entry for non-shift days'; subEl.style.display = ''; }
        if (vaultBadge) vaultBadge.style.display = 'none';
        if (draftPill) draftPill.style.display = 'none';
        if (iconEl) iconEl.innerHTML = EOS_GAS_SVG;
        if (submitBtn) submitBtn.textContent = '⛽ Save Gas Fill-Up(s)';
        if (draftBtn) draftBtn.style.display = 'none';
        if (clearBtn) clearBtn.style.display = '';
        if (badgeEl) { badgeEl.textContent = 'Gas Quick Log'; badgeEl.style.display = ''; }
        if (shiftGrid) shiftGrid.style.display = 'none';
        if (optBar) optBar.style.display = 'none';
        if (expSec) expSec.style.display = 'none';
        if (ratSec) ratSec.style.display = 'none';
        if (hideGasBtn) hideGasBtn.style.display = 'none';
        if (gasSec) gasSec.style.display = '';
        onEosToggleSection('gas', true);
    } else if (currentEosMode === 'edit') {
        if (titleEl) titleEl.textContent = 'Edit Shift & Reimbursements';
        if (subEl) { subEl.textContent = 'Update shift details & sync to Vault'; subEl.style.display = ''; }
        if (vaultBadge) vaultBadge.style.display = 'none';
        if (draftPill) draftPill.style.display = 'none';
        if (iconEl) iconEl.innerHTML = EOS_EDIT_SVG;
        if (submitBtn) submitBtn.textContent = '💾 Save Shift Changes';
        if (draftBtn) draftBtn.style.display = 'none';
        if (clearBtn) clearBtn.style.display = 'none';
        if (badgeEl) { badgeEl.textContent = 'Edit Shift'; badgeEl.style.display = ''; }
        if (shiftGrid) shiftGrid.style.display = 'grid';
        if (optBar) optBar.style.display = 'none';
        if (hideGasBtn) hideGasBtn.style.display = '';
        if (gasSec) gasSec.style.display = 'none';
        if (expSec) expSec.style.display = 'none';
        if (ratSec) ratSec.style.display = 'none';
    } else {
        if (titleEl) titleEl.textContent = 'End-of-Shift Log';
        if (subEl) { subEl.textContent = ''; subEl.style.display = 'none'; }
        if (vaultBadge) vaultBadge.style.display = '';
        if (iconEl) iconEl.innerHTML = EOS_LIGHTNING_SVG;
        if (submitBtn) submitBtn.textContent = 'Save Shift';
        if (draftBtn) draftBtn.style.display = '';
        if (clearBtn) clearBtn.style.display = '';
        if (badgeEl) badgeEl.style.display = 'none';
        if (shiftGrid) shiftGrid.style.display = 'grid';
        if (optBar) optBar.style.display = 'flex';
        if (hideGasBtn) hideGasBtn.style.display = '';
        syncOptionalSectionVisibility();
    }
    const body = document.getElementById('eosBody');
    if (body) body.scrollTop = 0;
}

function eosSectionId(sec) {
    const map = { time: 'eosSecTime', earn: 'eosSecEarn', misc: 'eosSecMisc', gas: 'eosSecGas', expense: 'eosSecExpense', ratings: 'eosSecRatings' };
    return map[sec] || '';
}

function syncOptionalSectionVisibility() {
    if (currentEosMode === 'gas') {
        const gs = document.getElementById('eosSecGas');
        if (gs) gs.style.display = '';
        return;
    }
    if (currentEosMode === 'edit') {
        ['gas', 'expense', 'ratings'].forEach(sec => {
            const el = document.getElementById(eosSectionId(sec));
            if (el) el.style.display = 'none';
        });
        return;
    }
    const map = [
        ['gas', 'eosToggleGas', 'eosPillGas'],
        ['expense', 'eosToggleExpense', 'eosPillExpense'],
        ['ratings', 'eosToggleRatings', 'eosPillRatings']
    ];
    map.forEach(([sec, chkId, pillId]) => {
        const on = !!(document.getElementById(chkId) || {}).checked;
        const secEl = document.getElementById(eosSectionId(sec));
        if (secEl) secEl.style.display = on ? '' : 'none';
        const pill = document.getElementById(pillId);
        if (pill) {
            pill.classList.toggle('active', on);
            pill.setAttribute('aria-pressed', on ? 'true' : 'false');
        }
    });
}

function toggleEosSubpanel(which, forceOpen) {
    const id = which === 'offapp' ? 'offAppTipsSubcard' : 'eosSecMisc';
    const btnId = which === 'offapp' ? 'eosToggleOffAppBtn' : 'eosToggleMiscBtn';
    const panel = document.getElementById(id);
    const btn = document.getElementById(btnId);
    if (!panel) return;
    const isCurrentlyOpen = panel.style.display !== 'none';
    const open = (typeof forceOpen === 'boolean') ? forceOpen : !isCurrentlyOpen;
    panel.style.display = open ? '' : 'none';
    if (btn) btn.classList.toggle('active', open);
    if (open && typeof forceOpen !== 'boolean') {
        const focusEl = panel.querySelector('input[type="number"], select, input[type="text"]');
        if (focusEl && focusEl.offsetParent !== null) focusEl.focus();
    }
}

function eosHasOffAppData() {
    return Array.from(document.querySelectorAll('#offAppTipsRowsContainer .offapp-tip-row')).some(r => {
        const a = parseFloat((r.querySelector('.offapp-amount-input') || {}).value) || 0;
        const n = ((r.querySelector('.offapp-note-input') || {}).value || '').trim();
        return a > 0 || n.length > 0;
    });
}

function eosHasMiscData() {
    return Array.from(document.querySelectorAll('#miscPayRowsContainer .misc-pay-row')).some(r => {
        const a = parseFloat((r.querySelector('.misc-amount-input') || {}).value) || 0;
        const n = ((r.querySelector('.misc-note-input') || {}).value || '').trim();
        return a > 0 || n.length > 0;
    });
}

function toggleEosOptionalPill(sec, forceState) {
    const chkId = sec === 'gas' ? 'eosToggleGas' : (sec === 'expense' ? 'eosToggleExpense' : 'eosToggleRatings');
    const cb = document.getElementById(chkId);
    const nextState = (typeof forceState === 'boolean') ? forceState : !(cb && cb.checked);
    onEosToggleSection(sec, nextState);
    if (nextState) {
        const secEl = document.getElementById(eosSectionId(sec));
        if (secEl) secEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function renderEosExtrasChips() {
    const wrap = document.getElementById('eosExtrasSummaryChips');
    if (!wrap) return;
    const chips = [];

    const offAppRows = document.querySelectorAll('#offAppTipsRowsContainer .offapp-tip-row');
    offAppRows.forEach((r, idx) => {
        const method = normalizeOffAppMethod((r.querySelector('.offapp-method-select') || {}).value || 'Cash');
        const amt = parseFloat((r.querySelector('.offapp-amount-input') || {}).value) || 0;
        if (amt > 0) {
            const meta = getOffAppMethodMeta(method);
            const label = method === 'Cash' ? 'Cash Tip' : `${method} Tip`;
            chips.push(
                `<span class="eos-extra-chip is-offapp">${meta.icon} ${escapeHtml(label)} +$${amt.toFixed(2)} <button type="button" class="eos-extra-chip-x" aria-label="Remove ${escapeHtml(label)}" onclick="removeEosExtraChip('offapp', ${idx})">&times;</button></span>`
            );
        }
    });

    const miscRows = document.querySelectorAll('#miscPayRowsContainer .misc-pay-row');
    miscRows.forEach((r, idx) => {
        const rawType = ((r.querySelector('.misc-type-select') || {}).value || '').trim();
        const amt = parseFloat((r.querySelector('.misc-amount-input') || {}).value) || 0;
        if (amt > 0) {
            const shortLabel = rawType
                ? rawType.replace(/\s*\(.*?\)\s*/g, '').replace(' / Bonus', '').trim()
                : 'Bonus / Misc';
            chips.push(
                `<span class="eos-extra-chip is-misc">${escapeHtml(shortLabel)} +$${amt.toFixed(2)} <button type="button" class="eos-extra-chip-x" aria-label="Remove ${escapeHtml(shortLabel)}" onclick="removeEosExtraChip('misc', ${idx})">&times;</button></span>`
            );
        }
    });

    if (chips.length > 0) {
        wrap.innerHTML = chips.join('');
        wrap.style.display = 'flex';
    } else {
        wrap.innerHTML = '';
        wrap.style.display = 'none';
    }
}

function removeEosExtraChip(kind, rowIdx) {
    if (kind === 'offapp') {
        const container = document.getElementById('offAppTipsRowsContainer');
        if (!container) return;
        const rows = container.querySelectorAll('.offapp-tip-row');
        const target = rows[rowIdx];
        if (!target) return;
        if (rows.length > 1) {
            target.remove();
        } else {
            const sel = target.querySelector('.offapp-method-select');
            const amt = target.querySelector('.offapp-amount-input');
            const note = target.querySelector('.offapp-note-input');
            if (sel) sel.value = 'Cash';
            if (amt) amt.value = '0.00';
            if (note) note.value = '';
        }
        if (!eosHasOffAppData()) toggleEosSubpanel('offapp', false);
    } else if (kind === 'misc') {
        const container = document.getElementById('miscPayRowsContainer');
        if (!container) return;
        const rows = container.querySelectorAll('.misc-pay-row');
        const target = rows[rowIdx];
        if (!target) return;
        if (rows.length > 1) {
            target.remove();
        } else {
            const sel = target.querySelector('.misc-type-select');
            const amt = target.querySelector('.misc-amount-input');
            const note = target.querySelector('.misc-note-input');
            if (sel) sel.value = '';
            if (amt) amt.value = '0.00';
            if (note) note.value = '';
        }
        if (!eosHasMiscData()) toggleEosSubpanel('misc', false);
    }
    recalcShiftPreview();
    if (currentEosMode === 'shift') saveEosDraft(false);
}

function eosJumpTo(sec, focusFirst) {
    if (sec === 'misc') {
        toggleEosSubpanel('misc', true);
    } else if ((sec === 'gas' || sec === 'expense' || sec === 'ratings') && currentEosMode !== 'edit') {
        onEosToggleSection(sec, true);
    }
    const target = sec === 'all' ? document.getElementById('eosBody') : document.getElementById(eosSectionId(sec));
    if (target) {
        if (sec !== 'all' && typeof target.scrollIntoView === 'function') {
            target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        if (focusFirst) {
            const firstField = Array.from(target.querySelectorAll('input, select')).find(f =>
                f.type !== 'hidden' && f.type !== 'checkbox' && !f.disabled && f.offsetParent !== null
            );
            if (firstField) firstField.focus();
        }
    }
}

function onEosFormKeyDown(event) {
    if (!event || event.key !== 'Enter') return;
    const t = event.target;
    if (!t || !t.closest || !t.closest('#eosBody')) return;
    if (t.tagName === 'BUTTON' || t.tagName === 'TEXTAREA') return;

    event.preventDefault();
    const scope = document.getElementById('eosBody');
    if (!scope) return;

    const fields = Array.from(scope.querySelectorAll('input, select')).filter(f =>
        f.type !== 'hidden' && f.type !== 'checkbox' && !f.disabled && f.offsetParent !== null
    );
    const pos = fields.indexOf(t);
    if (pos !== -1 && pos < fields.length - 1) {
        fields[pos + 1].focus();
    }
}

function onEosToggleSection(sec, checked) {
    const toggleId = sec === 'gas' ? 'eosToggleGas' : (sec === 'expense' ? 'eosToggleExpense' : 'eosToggleRatings');
    const cb = document.getElementById(toggleId);
    if (cb) cb.checked = !!checked;
    syncOptionalSectionVisibility();
    if (checked) {
        const defDate = getShiftFormDefaultIsoDate();
        if (sec === 'gas') {
            document.querySelectorAll('#gasRowsContainer .gas-date-input').forEach(el => { if (!el.value) el.value = defDate; });
        } else if (sec === 'expense') {
            document.querySelectorAll('#expenseRowsContainer .exp-date-input').forEach(el => { if (!el.value) el.value = defDate; });
        }
    }
    recalcShiftPreview();
    if (!isRestoringEosDraft && currentEosMode === 'shift') {
        const ov = document.getElementById('addDataModalOverlay');
        if (ov && ov.style.display === 'flex') saveEosDraft(false);
    }
}

async function openAddDataModal(defaultTab = 'shift') {
    if (!currentAdminUser || !(await isAuthorizedAdminEmail(currentAdminUser.email))) {
        openAdminAuthModal();
        return;
    }

    const overlay = document.getElementById('addDataModalOverlay');
    if (overlay) overlay.style.display = 'flex';

    isRestoringEosDraft = true;
    try {
        clearEosValidation();
        resetShiftFormClean();
        resetGasFormClean();
        resetExpenseFormClean();
        prefillRatingsFormInputs();

        const gasCb = document.getElementById('eosToggleGas');
        const expCb = document.getElementById('eosToggleExpense');
        const ratCb = document.getElementById('eosToggleRatings');
        if (gasCb) gasCb.checked = false;
        if (expCb) expCb.checked = false;
        if (ratCb) ratCb.checked = false;

        toggleEosSubpanel('offapp', false);
        toggleEosSubpanel('misc', false);
    } finally {
        isRestoringEosDraft = false;
    }

    if (defaultTab === 'gas') {
        setEosMode('gas');
    } else {
        setEosMode('shift');
        restoreEosDraft();
        syncCloudEosDraft(true);
        if (defaultTab === 'expense') {
            toggleEosOptionalPill('expense', true);
        } else if (defaultTab === 'ratings') {
            toggleEosOptionalPill('ratings', true);
        }
    }
    recalcShiftPreview();
}

function closeAddDataModal() {
    const overlay = document.getElementById('addDataModalOverlay');
    if (overlay) overlay.style.display = 'none';
}

function switchAddDataTab(tabName) {
    if (tabName === 'gas') {
        setEosMode('gas');
    } else {
        setEosMode('shift');
        if (tabName === 'expense' || tabName === 'ratings') {
            toggleEosOptionalPill(tabName, true);
        }
    }
}

/* --- v6.3.0: Multi-Method Off-App Tips Helpers --- */
const OFFAPP_METHODS = [
    { key: 'Cash',      label: '💵 Cash',      icon: '💵', cls: 'offapp-cash' },
    { key: 'Cash App',  label: '💚 Cash App',  icon: '💚', cls: 'offapp-cashapp' },
    { key: 'Venmo',     label: '💙 Venmo',     icon: '💙', cls: 'offapp-venmo' },
    { key: 'Apple Pay', label: '🍎 Apple Pay', icon: '🍎', cls: 'offapp-applepay' },
    { key: 'Zelle',     label: '💜 Zelle',     icon: '💜', cls: 'offapp-zelle' },
    { key: 'PayPal',    label: '🅿️ PayPal',    icon: '🅿️', cls: 'offapp-paypal' },
    { key: 'Other',     label: '✨ Other',     icon: '✨', cls: 'offapp-other' }
];

function normalizeOffAppMethod(raw) {
    const s = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (s === 'cashapp') return 'Cash App';
    if (s === 'venmo') return 'Venmo';
    if (s === 'applepay') return 'Apple Pay';
    if (s === 'zelle') return 'Zelle';
    if (s === 'paypal') return 'PayPal';
    if (s === 'cash') return 'Cash';
    return 'Other';
}

function getOffAppMethodMeta(method) {
    const norm = normalizeOffAppMethod(method);
    return OFFAPP_METHODS.find(m => m.key === norm) || OFFAPP_METHODS[OFFAPP_METHODS.length - 1];
}

function removeDynamicRow(btn, containerSelector, onAfter) {
    const container = document.querySelector(containerSelector);
    const row = btn ? btn.closest('.offapp-tip-row, .misc-pay-row') : null;
    if (!container || !row) return;
    if (container.children.length > 1) {
        row.remove();
    } else {
        const sel = row.querySelector('select');
        const num = row.querySelector('input[type="number"]');
        const txt = row.querySelector('input[type="text"]');
        if (sel) sel.value = sel.classList.contains('offapp-method-select') ? 'Cash' : '';
        if (num) num.value = '0.00';
        if (txt) txt.value = '';
    }
    if (typeof onAfter === 'function') onAfter();
    if (typeof saveEosDraft === 'function') saveEosDraft(false);
}

function addOffAppTipRow(method = 'Cash', amount = 0, note = '') {
    const container = document.getElementById('offAppTipsRowsContainer');
    if (!container) return;
    const normMethod = normalizeOffAppMethod(method);
    const amtNum = Number(amount || 0);
    const amtStr = (!isNaN(amtNum) && amtNum >= 0) ? amtNum.toFixed(2) : '0.00';
    const row = document.createElement('div');
    row.className = 'offapp-tip-row';
    const optsHtml = OFFAPP_METHODS.map(m =>
        `<option value="${m.key}" ${m.key === normMethod ? 'selected' : ''}>${m.label}</option>`
    ).join('');
    row.innerHTML = `
        <select class="hq-input offapp-method-select" aria-label="Off-App Tip Method" onchange="recalcShiftPreview()">${optsHtml}</select>
        <input type="number" step="0.01" min="0" inputmode="decimal" class="hq-input offapp-amount-input" aria-label="Off-App Tip Amount" value="${amtStr}" placeholder="0.00" oninput="recalcShiftPreview()">
        <button type="button" class="hq-row-remove-btn" title="Remove row" onclick="removeDynamicRow(this, '#offAppTipsRowsContainer', recalcShiftPreview)">✕</button>
        <input type="text" class="hq-input offapp-note-input" aria-label="Off-App Tip Note" value="${escapeHtml(String(note || ''))}" placeholder="Optional note (e.g. $cashtag)" oninput="recalcShiftPreview()">
    `;
    container.appendChild(row);
    recalcShiftPreview();
}

function collectOffAppTipsSummary() {
    const domRows = document.querySelectorAll('#offAppTipsRowsContainer .offapp-tip-row');
    let totalOffApp = 0;
    const rows = [];
    const parts = [];
    domRows.forEach(r => {
        const method = normalizeOffAppMethod((r.querySelector('.offapp-method-select') || {}).value || 'Cash');
        const amt = parseFloat((r.querySelector('.offapp-amount-input') || {}).value) || 0;
        const note = ((r.querySelector('.offapp-note-input') || {}).value || '').trim();
        if (amt > 0 || note) {
            totalOffApp += Math.max(0, amt);
            rows.push({ method, amount: parseFloat(Math.max(0, amt).toFixed(2)), note });
            const safeNote = note.replace(/[;|]/g, ',');
            parts.push(`${method}=$${Math.max(0, amt).toFixed(2)}${safeNote ? ` (${safeNote})` : ''}`);
        }
    });
    totalOffApp = parseFloat(totalOffApp.toFixed(2));
    const hiddenEl = document.getElementById('shiftCashTipsInput');
    if (hiddenEl) hiddenEl.value = totalOffApp.toFixed(2);
    const chipEl = document.getElementById('offAppTipsSubtotalChip');
    if (chipEl) chipEl.textContent = `$${totalOffApp.toFixed(2)}`;
    const offAppTag = parts.length > 0 ? `OFFAPP: ${parts.join(' ; ')}` : '';
    return { totalOffApp, rows, offAppTag };
}

function splitMiscAndOffAppNote(rawMiscNote) {
    const raw = String(rawMiscNote || '').trim();
    if (!raw) return { cleanMiscNote: '', offAppRows: [] };
    const segments = raw.split(/\s*\|\|\s*/);
    const cleanSegments = [];
    let offAppTag = '';
    segments.forEach(seg => {
        const t = seg.trim();
        if (!t) return;
        if (/^OFFAPP:/i.test(t)) {
            offAppTag = t;
        } else {
            cleanSegments.push(t);
        }
    });
    const offAppRows = [];
    if (offAppTag) {
        const body = offAppTag.replace(/^OFFAPP:\s*/i, '');
        body.split(/\s*;\s*/).forEach(item => {
            const m = item.trim().match(/^([^=]+)=\$([\d.]+)(?:\s*\((.*)\))?$/);
            if (m) {
                offAppRows.push({
                    method: normalizeOffAppMethod(m[1]),
                    amount: parseFloat(m[2]) || 0,
                    note: (m[3] || '').trim()
                });
            }
        });
    }
    return { cleanMiscNote: cleanSegments.join(' || '), offAppRows };
}

function combineMiscAndOffAppNote(cleanMiscNote, offAppTag) {
    return [String(cleanMiscNote || '').trim(), String(offAppTag || '').trim()].filter(Boolean).join(' || ');
}

function parseOffAppTipsFromShift(s) {
    if (!s) return [];
    const { offAppRows } = splitMiscAndOffAppNote(s.miscNote);
    if (offAppRows.length > 0) return offAppRows;
    const cashVal = Number(s.cashTips || 0);
    if (cashVal > 0) return [{ method: 'Cash', amount: cashVal, note: '' }];
    return [];
}

function aggregateOffAppTipsFromShifts(shifts) {
    if (!Array.isArray(shifts) || shifts.length === 0) return [];
    const totals = {};
    shifts.forEach(s => {
        parseOffAppTipsFromShift(s).forEach(item => {
            const k = normalizeOffAppMethod(item.method);
            totals[k] = (totals[k] || 0) + (Number(item.amount) || 0);
        });
    });
    return OFFAPP_METHODS
        .filter(m => (totals[m.key] || 0) > 0.0001)
        .map(m => ({ method: m.key, amount: parseFloat(totals[m.key].toFixed(2)), note: '' }));
}

function renderOffAppPillsHtml(items) {
    if (!Array.isArray(items) || items.length === 0) return '';
    const pills = items
        .filter(it => Number(it.amount || 0) > 0)
        .map(it => {
            const meta = getOffAppMethodMeta(it.method);
            const titleAttr = it.note ? ` title="${escapeHtml(it.note)}"` : '';
            return `<span class="offapp-pill ${meta.cls}"${titleAttr}>${meta.icon} ${escapeHtml(meta.key)} $${Number(it.amount).toFixed(2)}</span>`;
        });
    return pills.length > 0 ? `<div class="offapp-pills-wrap">${pills.join('')}</div>` : '';
}

function addMiscPayRow(initialType = '', initialAmount = 0, initialNote = '', initialIsoDate = '') {
    const container = document.getElementById('miscPayRowsContainer');
    if (!container) return;
    const idx = container.children.length;
    const row = document.createElement('div');
    row.className = 'misc-pay-row';
    row.setAttribute('data-row-idx', idx);
    const typeVal = String(initialType || '');
    const amtNum = Number(initialAmount || 0);
    const amtVal = (initialAmount !== undefined && initialAmount !== null && !isNaN(amtNum)) ? amtNum.toFixed(2) : '0.00';
    const noteVal = String(initialNote || '');
    const hasOwnDate = /^\d{4}-\d{2}-\d{2}$/.test(String(initialIsoDate || ''));
    const dateVal = hasOwnDate ? initialIsoDate : getShiftFormDefaultIsoDate();

    const selReimb = typeVal.indexOf('Reimbursement') !== -1 ? 'selected' : '';
    const selPeak = (typeVal.indexOf('Peak') !== -1 || typeVal.indexOf('Bonus') !== -1) ? 'selected' : '';
    const selExtra = typeVal.indexOf('Extra') !== -1 ? 'selected' : '';
    const selOther = typeVal.indexOf('Other') !== -1 ? 'selected' : '';

    row.innerHTML = `
        <div class="hq-field-group">
            <label>Type</label>
            <select class="hq-select misc-type-select" onchange="recalcShiftPreview()">
                <option value="">None ($0.00)</option>
                <option value="💵 Reimbursement" ${selReimb}>💵 Reimbursement (Closed Store / Half-Pay)</option>
                <option value="⚡ Peak Pay / Bonus" ${selPeak}>⚡ Peak Pay / Challenge Bonus</option>
                <option value="📦 Extra Delivery Fee" ${selExtra}>📦 Extra Delivery Fee</option>
                <option value="🎉 Other Misc Pay" ${selOther}>🎉 Other Misc Pay</option>
            </select>
        </div>
        <div class="hq-field-group">
            <label>Date</label>
            <input type="date" class="hq-input misc-date-input" value="${dateVal}" ${hasOwnDate ? 'data-touched="1"' : ''} oninput="this.dataset.touched='1'; recalcShiftPreview()">
        </div>
        <div class="hq-field-group">
            <label>Amount ($)</label>
            <input type="number" step="0.01" min="0" inputmode="decimal" class="hq-input misc-amount-input" value="${amtVal}" placeholder="0.00" oninput="recalcShiftPreview()">
        </div>
        <div class="hq-field-group misc-note-group">
            <label>Reason / Note</label>
            <input type="text" class="hq-input misc-note-input" value="${escapeHtml(noteVal)}" placeholder="e.g. Extra delivery fee ($3.78)" oninput="recalcShiftPreview()">
        </div>
        <button type="button" class="remove-misc-row-btn" onclick="this.parentElement.remove(); recalcShiftPreview(); saveEosDraft(false);" title="Remove Misc Row">&times;</button>
    `;
    container.appendChild(row);
    recalcShiftPreview();
}

function collectMiscPaySummary() {
    return collectMiscRowsSummary('#miscPayRowsContainer', 'Misc Pay');
}

/* --- v5.2.0: Dated Reimbursement / Bonus Helpers --- */
function isoDateToDisplay(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? `${parseInt(m[2], 10)}/${parseInt(m[3], 10)}/${m[1]}` : '';
}

function displayDateToIso(disp) {
    const m = String(disp || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : '';
}

function todayIsoDate() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getShiftFormDefaultIsoDate() {
    const el = document.getElementById('shiftStartInput');
    const v = el ? String(el.value || '') : '';
    return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : todayIsoDate();
}

function getEditFormDefaultIsoDate() {
    const el = document.getElementById('editShiftStartInput');
    const v = el ? String(el.value || '') : '';
    return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : todayIsoDate();
}

// Keeps untouched misc date pickers synced with the shift start date
function syncUntouchedMiscDates(containerSelector, isoDate) {
    if (!isoDate) return;
    document.querySelectorAll(`${containerSelector} .misc-date-input`).forEach(el => {
        if (el.dataset.touched !== '1') el.value = isoDate;
    });
}

function collectMiscRowsSummary(containerSelector, fallbackCat) {
    const rows = document.querySelectorAll(`${containerSelector} .misc-pay-row`);
    let totalMiscAmount = 0;
    const categories = [];
    const notesParts = [];

    rows.forEach(r => {
        const typeEl = r.querySelector('.misc-type-select');
        const amtEl = r.querySelector('.misc-amount-input');
        const noteEl = r.querySelector('.misc-note-input');
        const dateEl = r.querySelector('.misc-date-input');

        const typeVal = typeEl ? typeEl.value.trim() : '';
        const amtVal = amtEl ? (parseFloat(amtEl.value) || 0) : 0;
        const noteVal = noteEl ? noteEl.value.trim() : '';
        const dateDisp = dateEl ? isoDateToDisplay(dateEl.value) : '';
        const datePrefix = dateDisp ? `[${dateDisp}] ` : '';

        if (amtVal > 0 || noteVal) {
            totalMiscAmount += amtVal;
            const cleanCat = typeVal ? typeVal.replace(/^[^\w]+/, '').trim() : fallbackCat;
            if (cleanCat && !categories.includes(cleanCat)) {
                categories.push(cleanCat);
            }
            if (noteVal && amtVal > 0) {
                notesParts.push(`${datePrefix}${cleanCat} ($${amtVal.toFixed(2)}): ${noteVal}`);
            } else if (noteVal) {
                notesParts.push(`${datePrefix}${cleanCat}: ${noteVal}`);
            } else if (amtVal > 0) {
                notesParts.push(`${datePrefix}${cleanCat}: $${amtVal.toFixed(2)}`);
            }
        }
    });

    return {
        miscAmount: parseFloat(totalMiscAmount.toFixed(2)),
        miscCategory: categories.join(' + '),
        miscNote: notesParts.join(' | ')
    };
}

// Parses stored miscNote back into structured rows (date, category, amount, note)
function parseMiscNoteToRows(miscNote, miscCategory, miscAmount) {
    const note = String(miscNote || '').trim();
    const total = Number(miscAmount || 0);
    if (!note) {
        return (total > 0 || miscCategory) ? [{ date: '', cat: String(miscCategory || ''), amount: total, note: '' }] : [];
    }
    const re = /^(?:\[(\d{1,2}\/\d{1,2}\/\d{4})\]\s*)?(?:([A-Za-z][A-Za-z /+&-]*?)\s*(?:\(\$([\d.]+)\))?:\s*)?(.*)$/;
    const parts = note.split(' | ').map(p => {
        const m = p.trim().match(re) || [];
        let txt = (m[4] || '').trim();
        let amt = m[3] !== undefined ? parseFloat(m[3]) : null;
        // "Category: $12.00" form (amount only, no note)
        const amtOnly = txt.match(/^\$([\d.]+)$/);
        if (amtOnly && m[2]) { amt = parseFloat(amtOnly[1]); txt = ''; }
        return { date: m[1] || '', cat: (m[2] || '').trim(), amount: amt, note: txt };
    });
    // If only one part, or amounts don't itemize, put the full total on the first row
    const itemized = parts.every(p => p.amount !== null);
    if (!itemized || parts.length === 1) {
        parts.forEach((p, i) => { p.amount = (i === 0) ? total : (p.amount || 0); });
        if (parts.length > 1 && !itemized) {
            parts[0].note = parts.map(p => p.note).filter(Boolean).join(' | ');
            parts[0].cat = parts[0].cat || String(miscCategory || '');
            return [parts[0]];
        }
    }
    if (!parts[0].cat) parts[0].cat = String(miscCategory || '');
    return parts;
}

function recalcShiftPreview() {
    const startVal = (document.getElementById('shiftStartInput') || {}).value || '';
    const endVal = (document.getElementById('shiftEndInput') || {}).value || '';
    const activeStr = (document.getElementById('shiftActiveHoursInput') || {}).value || '';
    const miles = parseFloat((document.getElementById('shiftMilesInput') || {}).value) || 0;
    const basePay = parseFloat((document.getElementById('shiftBasePayInput') || {}).value) || 0;
    const tips = parseFloat((document.getElementById('shiftTipsInput') || {}).value) || 0;
    const { totalOffApp: cashTips } = collectOffAppTipsSummary();

    let calcHoursFormatted = '0:00';
    let totalHrsFloat = 0;
    const nowDate = new Date();
    let targetYear = nowDate.getFullYear();
    let targetMonth = MONTH_ORDER[nowDate.getMonth()] || 'January';
    let durationMs = 0;

    if (startVal) {
        const sDate = new Date(startVal);
        if (!isNaN(sDate.getTime())) {
            targetYear = sDate.getFullYear();
            targetMonth = MONTH_ORDER[sDate.getMonth()] || targetMonth;
            if (endVal) {
                const eDate = new Date(endVal);
                if (!isNaN(eDate.getTime()) && eDate > sDate) {
                    durationMs = eDate.getTime() - sDate.getTime();
                    totalHrsFloat = durationMs / 3600000;
                    calcHoursFormatted = formatHrsMinsFromFloat(totalHrsFloat);
                }
            }
        }
    }

    // >24h Shift Duration Typo Guardrail
    const durWarnBanner = document.getElementById('shiftDurationWarningBanner');
    const durWarnText = document.getElementById('shiftDurationWarningText');
    const allowLongChk = document.getElementById('shiftAllowLongDurationChk');
    if (durationMs > 24 * 3600000) {
        if (durWarnText) {
            durWarnText.textContent = `⚠️ Shift duration is ${totalHrsFloat.toFixed(1)} hours (>24h). Check AM/PM or dates — or confirm below if intentional.`;
        }
        if (durWarnBanner) durWarnBanner.style.display = 'flex';
    } else {
        if (durWarnBanner) durWarnBanner.style.display = 'none';
        if (allowLongChk) allowLongChk.checked = false;
    }

    const hintEl = document.getElementById('shiftTotalHrsHint');
    if (hintEl) hintEl.textContent = `Total ${calcHoursFormatted}`;
    syncUntouchedMiscDates('#miscPayRowsContainer', getShiftFormDefaultIsoDate());

    const targetBadge = document.getElementById('shiftVaultTargetBadge');
    if (targetBadge) targetBadge.textContent = `${targetMonth} ${targetYear} Vault`;
    updateSameDayMilesHint(startVal);

    const { miscAmount } = collectMiscPaySummary();
    const grossTotal = basePay + tips + cashTips + miscAmount;
    const activeHrsFloat = parseHoursToNumber(activeStr) || totalHrsFloat || 0;
    const hourlyRate = activeHrsFloat > 0 ? (grossTotal / activeHrsFloat) : 0;
    const shiftRate = getIrsMileageRate(targetYear);
    const irsDeduction = miles * shiftRate;
    const shiftScheduleCNet = Math.max(0, grossTotal - irsDeduction);
    const taxSetAside = shiftScheduleCNet * (0.9235 * 0.153 + 0.10);

    const pTotal = document.getElementById('previewShiftTotal');
    const pHourly = document.getElementById('previewShiftHourly');
    const pTaxes = document.getElementById('previewShiftTaxes');
    const pDed = document.getElementById('previewShiftDeduction');

    if (pTotal) pTotal.textContent = `$${grossTotal.toFixed(2)}`;
    if (pHourly) pHourly.textContent = `$${hourlyRate.toFixed(2)}`;
    if (pTaxes) pTaxes.textContent = `$${taxSetAside.toFixed(2)}`;
    if (pDed) pDed.textContent = `$${irsDeduction.toFixed(2)}`;

    updateEosChipsAndFooter({
        startVal, endVal, activeStr, miles, grossTotal, taxSetAside, irsDeduction, basePay, tips, cashTips, miscAmount
    });

    return {
        year: targetYear,
        month: targetMonth,
        hours: calcHoursFormatted,
        grossTotal,
        hourlyRate,
        taxSetAside
    };
}

function getGasRowsSummaryFromDom() {
    const rows = document.querySelectorAll('#gasRowsContainer .gas-entry-row');
    let totalCost = 0;
    let validCount = 0;
    rows.forEach(r => {
        const g = parseFloat((r.querySelector('.gas-gallons-input') || {}).value) || 0;
        const t = parseFloat((r.querySelector('.gas-total-input') || {}).value) || 0;
        const s = ((r.querySelector('.gas-station-input') || {}).value || '').trim();
        totalCost += t;
        if (s && (t > 0 || g > 0)) validCount++;
    });
    return { totalCost, validCount, rowCount: rows.length };
}

function getExpenseRowsSummaryFromDom() {
    const rows = document.querySelectorAll('#expenseRowsContainer .expense-entry-row');
    let totalCost = 0;
    let validCount = 0;
    rows.forEach(r => {
        const name = ((r.querySelector('.exp-name-input') || {}).value || '').trim();
        const cost = parseFloat((r.querySelector('.exp-cost-input') || {}).value) || 0;
        totalCost += cost;
        if (name && cost >= 0) validCount++;
    });
    return { totalCost, validCount, rowCount: rows.length };
}

function fmtShortChipTime(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function fmtShortChipDate(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function updateEosChipsAndFooter(shiftInfo) {
    const info = shiftInfo || (() => {
        const basePay = parseFloat((document.getElementById('shiftBasePayInput') || {}).value) || 0;
        const tips = parseFloat((document.getElementById('shiftTipsInput') || {}).value) || 0;
        const cashTips = parseFloat((document.getElementById('shiftCashTipsInput') || {}).value) || 0;
        const miles = parseFloat((document.getElementById('shiftMilesInput') || {}).value) || 0;
        const { miscAmount } = collectMiscPaySummary();
        const grossTotal = basePay + tips + cashTips + miscAmount;
        const startVal = (document.getElementById('shiftStartInput') || {}).value || '';
        const yr = startVal && !isNaN(new Date(startVal).getTime()) ? new Date(startVal).getFullYear() : new Date().getFullYear();
        const irsDeduction = miles * getIrsMileageRate(yr);
        const schedCNet = Math.max(0, grossTotal - irsDeduction);
        return {
            startVal,
            endVal: (document.getElementById('shiftEndInput') || {}).value || '',
            activeStr: (document.getElementById('shiftActiveHoursInput') || {}).value || '',
            miles,
            grossTotal,
            taxSetAside: schedCNet * (0.9235 * 0.153 + 0.10),
            irsDeduction,
            basePay, tips, cashTips, miscAmount
        };
    })();

    const gasOn = currentEosMode === 'gas' || !!(document.getElementById('eosToggleGas') || {}).checked;
    const expOn = !!(document.getElementById('eosToggleExpense') || {}).checked;
    const ratOn = !!(document.getElementById('eosToggleRatings') || {}).checked;

    const gasSum = getGasRowsSummaryFromDom();
    const expSum = getExpenseRowsSummaryFromDom();
    const activeGasCost = gasOn ? gasSum.totalCost : 0;
    const irsDed = Number(info.irsDeduction || 0);
    const taxPlusGas = info.taxSetAside + activeGasCost;
    const netKeep = info.grossTotal - info.taxSetAside - activeGasCost;

    const fGas = document.getElementById('eosFooterGas');
    const fNet = document.getElementById('eosFooterNet');
    const fTaxGas = document.getElementById('eosFooterTaxAndGas');
    if (fGas) fGas.textContent = activeGasCost > 0 ? `-$${activeGasCost.toFixed(2)}` : '$0.00';
    if (fNet) fNet.textContent = `$${netKeep.toFixed(2)}`;
    if (fTaxGas) {
        fTaxGas.textContent = taxPlusGas > 0.004 ? `-$${taxPlusGas.toFixed(2)}` : '$0.00';
        fTaxGas.classList.toggle('has-deduction', taxPlusGas > 0.004);
        fTaxGas.title = `Est. Tax $${info.taxSetAside.toFixed(2)} · Gas $${activeGasCost.toFixed(2)} · IRS Mileage $${irsDed.toFixed(2)}`;
    }

    // Optional pill badges & active states
    const setPillBadge = (pillId, badgeId, on, text) => {
        const pill = document.getElementById(pillId);
        const badge = document.getElementById(badgeId);
        if (pill) {
            pill.classList.toggle('active', !!on);
            pill.setAttribute('aria-pressed', on ? 'true' : 'false');
        }
        if (badge) {
            if (on && text) {
                badge.textContent = text;
                badge.style.display = 'inline-flex';
            } else {
                badge.textContent = '';
                badge.style.display = 'none';
            }
        }
    };
    setPillBadge('eosPillGas', 'eosPillGasBadge', gasOn && currentEosMode !== 'gas', gasSum.totalCost > 0 ? `$${gasSum.totalCost.toFixed(2)}` : 'On');
    setPillBadge('eosPillExpense', 'eosPillExpenseBadge', expOn, expSum.totalCost > 0 ? `$${expSum.totalCost.toFixed(2)}` : 'On');
    setPillBadge('eosPillRatings', 'eosPillRatingsBadge', ratOn, 'Included');

    renderEosExtrasChips();
}

/* --- Multi-Row Bulk Gas Entry Builders & Calculators --- */
function setActiveGasRow(inputEl) {
    activeGasStationInputEl = inputEl;
}

function setGasStation(name) {
    if (activeGasStationInputEl && document.body.contains(activeGasStationInputEl)) {
        activeGasStationInputEl.value = name;
        recalcGasPreview();
        return;
    }
    const allStationInputs = document.querySelectorAll('#gasRowsContainer .gas-station-input');
    for (let i = 0; i < allStationInputs.length; i++) {
        if (!allStationInputs[i].value.trim()) {
            allStationInputs[i].value = name;
            recalcGasPreview();
            return;
        }
    }
    if (allStationInputs.length > 0) {
        allStationInputs[allStationInputs.length - 1].value = name;
        recalcGasPreview();
    }
}

function addGasEntryRow() {
    const container = document.getElementById('gasRowsContainer');
    if (!container) return;
    const idx = container.children.length;
    const { localDate } = getCurrentLocalDateAndIso();
    // Inherit date from previous row if available
    const prevDateInputs = container.querySelectorAll('.gas-date-input');
    const defaultDate = (prevDateInputs.length > 0 && prevDateInputs[prevDateInputs.length - 1].value)
        ? prevDateInputs[prevDateInputs.length - 1].value
        : localDate;

    const row = document.createElement('div');
    row.className = 'bulk-entry-row gas-entry-row';
    row.setAttribute('data-row-idx', idx);
    row.innerHTML = `
        <div class="hq-field-group">
            <label>Fill-Up Date</label>
            <input type="date" class="hq-input gas-date-input" value="${defaultDate}" required oninput="recalcGasPreview()">
        </div>
        <div class="hq-field-group">
            <label>Station / Where</label>
            <input type="text" class="hq-input gas-station-input" placeholder="e.g. Costco, Astro 239" required onfocus="setActiveGasRow(this)">
        </div>
        <div class="hq-field-group">
            <label>Price / Gal ($)</label>
            <input type="number" step="0.001" min="0" class="hq-input gas-price-input" placeholder="e.g. 4.50" required oninput="recalcGasRow(this, 'price')">
        </div>
        <div class="hq-field-group">
            <label>Gallons (#)</label>
            <input type="number" step="0.001" min="0" class="hq-input gas-gallons-input" placeholder="e.g. 13.672" required oninput="recalcGasRow(this, 'gallons')">
        </div>
        <div class="hq-field-group">
            <label>Total Cost ($)</label>
            <input type="number" step="0.01" min="0" class="hq-input gas-total-input" placeholder="Auto-calc" required oninput="recalcGasRow(this, 'total')">
        </div>
        <button type="button" class="remove-misc-row-btn" onclick="this.parentElement.remove(); recalcGasPreview();" title="Remove Gas Row">&times;</button>
    `;
    container.appendChild(row);
    recalcGasPreview();
}

function addBulkGasRows(count = 5) {
    for (let i = 0; i < count; i++) {
        addGasEntryRow();
    }
}

function recalcGasRow(inputEl, changedField) {
    const row = inputEl ? inputEl.closest('.gas-entry-row') : document.querySelector('#gasRowsContainer .gas-entry-row');
    if (row) {
        const priceEl = row.querySelector('.gas-price-input');
        const galsEl = row.querySelector('.gas-gallons-input');
        const totalEl = row.querySelector('.gas-total-input');
        if (priceEl && galsEl && totalEl) {
            const price = parseFloat(priceEl.value) || 0;
            const gals = parseFloat(galsEl.value) || 0;
            const total = parseFloat(totalEl.value) || 0;

            if ((changedField === 'price' || changedField === 'gallons') && price > 0 && gals > 0) {
                totalEl.value = (price * gals).toFixed(2);
            } else if (changedField === 'total' && total > 0 && price > 0 && gals === 0) {
                galsEl.value = (total / price).toFixed(3);
            }
        }
    }
    recalcGasPreview();
}

function recalcGasPreview(changedField) {
    // Support legacy single-row call if changedField passed directly
    if (changedField) {
        const firstRow = document.querySelector('#gasRowsContainer .gas-entry-row');
        if (firstRow) {
            const targetInput = firstRow.querySelector(`.gas-${changedField}-input`);
            if (targetInput) {
                recalcGasRow(targetInput, changedField);
                return;
            }
        }
    }

    const rows = document.querySelectorAll('#gasRowsContainer .gas-entry-row');
    let totalGallons = 0;
    let totalCost = 0;
    let validCount = 0;

    rows.forEach(r => {
        const g = parseFloat((r.querySelector('.gas-gallons-input') || {}).value) || 0;
        const t = parseFloat((r.querySelector('.gas-total-input') || {}).value) || 0;
        const s = ((r.querySelector('.gas-station-input') || {}).value || '').trim();
        totalGallons += g;
        totalCost += t;
        if (t > 0 || g > 0 || s) validCount++;
    });

    const displayCount = Math.max(rows.length, validCount);
    const countEl = document.getElementById('previewGasCount');
    const galsEl = document.getElementById('previewGasGallons');
    const costEl = document.getElementById('previewGasTotalCost');

    if (countEl) countEl.textContent = `${displayCount} Fill-Up${displayCount === 1 ? '' : 's'}`;
    if (galsEl) galsEl.textContent = `${totalGallons.toFixed(3)} gal`;
    if (costEl) costEl.textContent = `$${totalCost.toFixed(2)}`;
    if (!isRestoringEosDraft && (totalCost > 0 || totalGallons > 0)) {
        const gCb = document.getElementById('eosToggleGas');
        if (gCb && !gCb.checked) gCb.checked = true;
    }
    updateEosChipsAndFooter();
    if (!isRestoringEosDraft && currentEosMode === 'shift') {
        const ov = document.getElementById('addDataModalOverlay');
        if (ov && ov.style.display === 'flex') saveEosDraft(false);
    }
}

/* --- Multi-Row Bulk Expense Entry Builders & Calculators --- */
function addExpenseEntryRow() {
    const container = document.getElementById('expenseRowsContainer');
    if (!container) return;
    const idx = container.children.length;
    const { localDate } = getCurrentLocalDateAndIso();
    const prevDateInputs = container.querySelectorAll('.exp-date-input');
    const defaultDate = (prevDateInputs.length > 0 && prevDateInputs[prevDateInputs.length - 1].value)
        ? prevDateInputs[prevDateInputs.length - 1].value
        : localDate;

    const row = document.createElement('div');
    row.className = 'bulk-entry-row expense-entry-row';
    row.setAttribute('data-row-idx', idx);
    row.innerHTML = `
        <div class="hq-field-group">
            <label>Date</label>
            <input type="date" class="hq-input exp-date-input" value="${defaultDate}" required oninput="recalcExpensePreview()">
        </div>
        <div class="hq-field-group">
            <label>Category (Col B)</label>
            <select class="hq-select exp-category-input" required onchange="recalcExpensePreview()">
                <option value="Gear">🎒 Gear & Supplies</option>
                <option value="Vehicle Maintenance">🛞 Vehicle Maintenance</option>
            </select>
        </div>
        <div class="hq-field-group">
            <label>Item / Service Name</label>
            <input type="text" class="hq-input exp-name-input" placeholder="e.g. Insulated Bag or Oil Change" required oninput="recalcExpensePreview()">
        </div>
        <div class="hq-field-group">
            <label>Description / Notes</label>
            <input type="text" class="hq-input exp-desc-input" placeholder="e.g. Mobil 1 0W-20 & filter" oninput="recalcExpensePreview()">
        </div>
        <div class="hq-field-group">
            <label>Cost ($)</label>
            <input type="number" step="0.01" min="0" class="hq-input exp-cost-input" placeholder="e.g. 45.00" required oninput="recalcExpensePreview()">
        </div>
        <button type="button" class="remove-misc-row-btn" onclick="this.parentElement.remove(); recalcExpensePreview();" title="Remove Expense Row">&times;</button>
    `;
    container.appendChild(row);
    recalcExpensePreview();
}

function addBulkExpenseRows(count = 5) {
    for (let i = 0; i < count; i++) {
        addExpenseEntryRow();
    }
}

function recalcExpensePreview() {
    const rows = document.querySelectorAll('#expenseRowsContainer .expense-entry-row');
    let gearSub = 0;
    let maintSub = 0;

    let hasNamedItem = false;
    rows.forEach(r => {
        const cat = ((r.querySelector('.exp-category-input') || {}).value || 'Gear').trim();
        const cost = parseFloat((r.querySelector('.exp-cost-input') || {}).value) || 0;
        const nm = ((r.querySelector('.exp-name-input') || {}).value || '').trim();
        if (nm) hasNamedItem = true;
        if (cat.toLowerCase().includes('maint')) {
            maintSub += cost;
        } else {
            gearSub += cost;
        }
    });

    const combined = gearSub + maintSub;
    const count = rows.length;

    const gearEl = document.getElementById('previewExpGearTotal');
    const maintEl = document.getElementById('previewExpMaintTotal');
    const combEl = document.getElementById('previewExpCombinedTotal');

    if (gearEl) gearEl.textContent = `$${gearSub.toFixed(2)}`;
    if (maintEl) maintEl.textContent = `$${maintSub.toFixed(2)}`;
    if (combEl) combEl.textContent = `$${combined.toFixed(2)} (${count} Item${count === 1 ? '' : 's'})`;
    if (!isRestoringEosDraft && (hasNamedItem || combined > 0)) {
        const eCb = document.getElementById('eosToggleExpense');
        if (eCb && !eCb.checked) eCb.checked = true;
    }
    updateEosChipsAndFooter();
    if (!isRestoringEosDraft && currentEosMode === 'shift') {
        const ov = document.getElementById('addDataModalOverlay');
        if (ov && ov.style.display === 'flex') saveEosDraft(false);
    }
}

function prefillRatingsFormInputs() {
    const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (el && v !== undefined) el.value = v;
    };
    setVal('ratLifetimeInput', latestRatingsState.lifetime);
    setVal('ratCustomerInput', latestRatingsState.customerRating);
    setVal('ratOverallInput', latestRatingsState.overallRating);
    setVal('rat5StarInput', latestRatingsState.stars5);
    setVal('rat4StarInput', latestRatingsState.stars4);
    setVal('rat3StarInput', latestRatingsState.stars3);
    setVal('rat2StarInput', latestRatingsState.stars2);
    setVal('rat1StarInput', latestRatingsState.stars1);
    setVal('compCommInput', latestRatingsState.communication);
    setVal('compHandlingInput', latestRatingsState.orderHandling);
    setVal('compInstrInput', latestRatingsState.instructions);
    setVal('compFriendlyInput', latestRatingsState.friendliness);
    setVal('compAboveInput', latestRatingsState.aboveBeyond);
}

/* --- 4. Unified End-of-Shift Draft, Validation & Bundle Submit (v6.0.0) --- */

function onEosFormInput(evt) {
    if (evt && evt.target && evt.target.classList) {
        evt.target.classList.remove('eos-invalid');
    } else {
        document.querySelectorAll('#eosForm .eos-invalid').forEach(el => {
            if (String(el.value || '').trim() !== '') el.classList.remove('eos-invalid');
        });
    }
    const banner = document.getElementById('eosValidationBanner');
    if (banner && banner.style.display !== 'none') banner.style.display = 'none';
    if (currentEosMode === 'shift') saveEosDraft(false);
}

let cloudDraftSaveTimer = null;
let cloudDraftSyncInFlight = false;

function setEosDraftPillText(label, show = true) {
    const pill = document.getElementById('eosDraftPill');
    if (!pill) return;
    if (label) pill.textContent = label;
    pill.style.display = show ? 'inline-flex' : 'none';
}

function collectEosDraftObject() {
    const g = id => (document.getElementById(id) || {}).value || '';
    const chk = id => !!(document.getElementById(id) || {}).checked;
    const offAppRows = Array.from(document.querySelectorAll('#offAppTipsRowsContainer .offapp-tip-row')).map(r => ({
        method: (r.querySelector('.offapp-method-select') || {}).value || 'Cash',
        amount: (r.querySelector('.offapp-amount-input') || {}).value || '0.00',
        note: (r.querySelector('.offapp-note-input') || {}).value || ''
    }));
    const miscRows = Array.from(document.querySelectorAll('#miscPayRowsContainer .misc-pay-row')).map(r => ({
        type: (r.querySelector('.misc-type-select') || {}).value || '',
        date: (r.querySelector('.misc-date-input') || {}).value || '',
        amount: (r.querySelector('.misc-amount-input') || {}).value || '0.00',
        note: (r.querySelector('.misc-note-input') || {}).value || ''
    }));
    const gasRows = Array.from(document.querySelectorAll('#gasRowsContainer .gas-entry-row')).map(r => ({
        date: (r.querySelector('.gas-date-input') || {}).value || '',
        station: (r.querySelector('.gas-station-input') || {}).value || '',
        price: (r.querySelector('.gas-price-input') || {}).value || '',
        gallons: (r.querySelector('.gas-gallons-input') || {}).value || '',
        total: (r.querySelector('.gas-total-input') || {}).value || ''
    }));
    const expRows = Array.from(document.querySelectorAll('#expenseRowsContainer .expense-entry-row')).map(r => ({
        date: (r.querySelector('.exp-date-input') || {}).value || '',
        category: (r.querySelector('.exp-category-input') || {}).value || 'Gear',
        name: (r.querySelector('.exp-name-input') || {}).value || '',
        desc: (r.querySelector('.exp-desc-input') || {}).value || '',
        cost: (r.querySelector('.exp-cost-input') || {}).value || ''
    }));
    return {
        savedAt: Date.now(),
        shift: {
            start: g('shiftStartInput'), end: g('shiftEndInput'), activeHours: g('shiftActiveHoursInput'),
            miles: g('shiftMilesInput'), deliveries: g('shiftDeliveriesInput'), noTips: g('shiftNoTipsInput'),
            basePay: g('shiftBasePayInput'), tips: g('shiftTipsInput'), cashTips: g('shiftCashTipsInput')
        },
        offAppRows,
        miscRows,
        gasOn: chk('eosToggleGas'), gasRows,
        expOn: chk('eosToggleExpense'), expRows,
        ratOn: chk('eosToggleRatings'),
        ratings: {
            lifetime: g('ratLifetimeInput'), customerRating: g('ratCustomerInput'), overallRating: g('ratOverallInput'),
            stars5: g('rat5StarInput'), stars4: g('rat4StarInput'), stars3: g('rat3StarInput'), stars2: g('rat2StarInput'), stars1: g('rat1StarInput'),
            communication: g('compCommInput'), orderHandling: g('compHandlingInput'), instructions: g('compInstrInput'),
            friendliness: g('compFriendlyInput'), aboveBeyond: g('compAboveInput')
        }
    };
}

function readLocalEosDraft() {
    try {
        const raw = localStorage.getItem(EOS_DRAFT_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return (parsed && typeof parsed === 'object') ? parsed : null;
    } catch (e) { return null; }
}

function resolveNewestDraft(localDraft, cloudDraft) {
    const lTs = localDraft ? (Number(localDraft.savedAt) || 0) : 0;
    const cTs = cloudDraft ? (Number(cloudDraft.savedAt) || Number(cloudDraft.cloudSavedAt) || 0) : 0;
    if (cloudDraft && (!localDraft || cTs > lTs)) return { winner: 'cloud', draft: cloudDraft };
    if (localDraft && (!cloudDraft || lTs > cTs)) return { winner: 'local', draft: localDraft };
    return { winner: 'none', draft: null };
}

async function syncCloudEosDraft(applyToFormIfOpen = false) {
    if (cloudDraftSyncInFlight) return false;
    cloudDraftSyncInFlight = true;
    try {
        const res = await postApiSilent('getShiftDraft', {});
        if (!res || !res.success) return false;
        const cloudDraft = (res.draft && typeof res.draft === 'object') ? res.draft : null;
        const localDraft = readLocalEosDraft();
        const decision = resolveNewestDraft(localDraft, cloudDraft);

        if (decision.winner === 'cloud') {
            try { localStorage.setItem(EOS_DRAFT_KEY, JSON.stringify(decision.draft)); } catch (e) {}
            setEosDraftPillText('☁️ Cloud draft synced', true);
            const overlay = document.getElementById('addDataModalOverlay');
            if (applyToFormIfOpen && overlay && overlay.style.display === 'flex' && currentEosMode === 'shift') {
                restoreEosDraft();
                setEosDraftPillText('☁️ Cloud draft synced', true);
            }
            return true;
        }
        if (decision.winner === 'local') {
            setEosDraftPillText('☁️ Syncing local draft...', true);
            const up = await postApiSilent('saveShiftDraft', { draftJson: JSON.stringify(decision.draft) });
            if (up && up.success) setEosDraftPillText('☁️ Saved to cloud', true);
            else setEosDraftPillText('💾 Draft saved locally', true);
            return true;
        }
        return false;
    } finally {
        cloudDraftSyncInFlight = false;
    }
}

async function saveEosDraft(showToast = false) {
    if (currentEosMode !== 'shift') return;
    try {
        const draft = collectEosDraftObject();
        const draftJson = JSON.stringify(draft);
        localStorage.setItem(EOS_DRAFT_KEY, draftJson);
        setEosDraftPillText(showToast ? '☁️ Saving to cloud...' : '☁️ Syncing...', true);

        if (cloudDraftSaveTimer) {
            clearTimeout(cloudDraftSaveTimer);
            cloudDraftSaveTimer = null;
        }

        if (showToast) {
            const btn = document.getElementById('saveDraftBtn');
            const lbl = document.getElementById('saveDraftBtnText');
            const origText = lbl ? lbl.textContent : 'Save Draft';
            if (btn) btn.disabled = true;
            if (lbl) lbl.textContent = 'Saving...';
            try {
                const res = await postApiMutation('saveShiftDraft', { draftJson });
                if (res && res.success) {
                    setEosDraftPillText('Cloud Draft Saved', true);
                    showHqToast('Draft saved to cloud — finish from any device!');
                } else {
                    setEosDraftPillText('Draft Saved Locally', true);
                    showHqToast('Saved locally (cloud sync failed — will retry).', true);
                }
            } catch (err) {
                setEosDraftPillText('Draft Saved Locally', true);
                showHqToast('Saved locally (offline — will sync when back online).');
            } finally {
                if (btn) btn.disabled = false;
                if (lbl) lbl.textContent = origText;
            }
            return;
        }

        cloudDraftSaveTimer = setTimeout(async () => {
            cloudDraftSaveTimer = null;
            const res = await postApiSilent('saveShiftDraft', { draftJson });
            if (res && res.success) {
                setEosDraftPillText('Cloud Draft Saved', true);
            } else {
                setEosDraftPillText('Draft Saved Locally', true);
            }
        }, 3000);
    } catch (e) {}
}

function restoreEosDraft() {
    isRestoringEosDraft = true;
    try {
        const raw = localStorage.getItem(EOS_DRAFT_KEY);
        if (!raw) {
            const pill = document.getElementById('eosDraftPill');
            if (pill) pill.style.display = 'none';
            return false;
        }
        const d = JSON.parse(raw);
        if (!d || typeof d !== 'object') return false;
        const setVal = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined) el.value = v; };
        if (d.shift) {
            setVal('shiftStartInput', d.shift.start); setVal('shiftEndInput', d.shift.end);
            setVal('shiftActiveHoursInput', d.shift.activeHours); setVal('shiftMilesInput', d.shift.miles);
            setVal('shiftDeliveriesInput', d.shift.deliveries); setVal('shiftNoTipsInput', d.shift.noTips);
            setVal('shiftBasePayInput', d.shift.basePay); setVal('shiftTipsInput', d.shift.tips);
            setVal('shiftCashTipsInput', d.shift.cashTips);
        }
        const oc = document.getElementById('offAppTipsRowsContainer');
        if (oc) {
            if (Array.isArray(d.offAppRows) && d.offAppRows.length > 0) {
                oc.innerHTML = '';
                d.offAppRows.forEach(o => addOffAppTipRow(o.method || 'Cash', parseFloat(o.amount) || 0, o.note || ''));
            } else if (d.shift && parseFloat(d.shift.cashTips) > 0) {
                oc.innerHTML = '';
                addOffAppTipRow('Cash', parseFloat(d.shift.cashTips) || 0, '');
            }
        }
        if (Array.isArray(d.miscRows) && d.miscRows.length > 0) {
            const mc = document.getElementById('miscPayRowsContainer');
            if (mc) {
                mc.innerHTML = '';
                d.miscRows.forEach(m => addMiscPayRow(m.type || '', parseFloat(m.amount) || 0, m.note || '', m.date || ''));
            }
        }
        if (Array.isArray(d.gasRows) && d.gasRows.length > 0) {
            const gc = document.getElementById('gasRowsContainer');
            if (gc) {
                while (gc.children.length < d.gasRows.length) addGasEntryRow();
                const domRows = gc.querySelectorAll('.gas-entry-row');
                d.gasRows.forEach((g, i) => {
                    if (!domRows[i]) return;
                    domRows[i].querySelector('.gas-date-input').value = g.date || '';
                    domRows[i].querySelector('.gas-station-input').value = g.station || '';
                    domRows[i].querySelector('.gas-price-input').value = g.price || '';
                    domRows[i].querySelector('.gas-gallons-input').value = g.gallons || '';
                    domRows[i].querySelector('.gas-total-input').value = g.total || '';
                });
                recalcGasPreview();
            }
        }
        if (Array.isArray(d.expRows) && d.expRows.length > 0) {
            const ec = document.getElementById('expenseRowsContainer');
            if (ec) {
                while (ec.children.length < d.expRows.length) addExpenseEntryRow();
                const domRows = ec.querySelectorAll('.expense-entry-row');
                d.expRows.forEach((ex, i) => {
                    if (!domRows[i]) return;
                    domRows[i].querySelector('.exp-date-input').value = ex.date || '';
                    domRows[i].querySelector('.exp-category-input').value = ex.category || 'Gear';
                    domRows[i].querySelector('.exp-name-input').value = ex.name || '';
                    domRows[i].querySelector('.exp-desc-input').value = ex.desc || '';
                    domRows[i].querySelector('.exp-cost-input').value = ex.cost || '';
                });
                recalcExpensePreview();
            }
        }
        if (d.ratings && d.ratOn) {
            setVal('ratLifetimeInput', d.ratings.lifetime); setVal('ratCustomerInput', d.ratings.customerRating);
            setVal('ratOverallInput', d.ratings.overallRating); setVal('rat5StarInput', d.ratings.stars5);
            setVal('rat4StarInput', d.ratings.stars4); setVal('rat3StarInput', d.ratings.stars3);
            setVal('rat2StarInput', d.ratings.stars2); setVal('rat1StarInput', d.ratings.stars1);
            setVal('compCommInput', d.ratings.communication); setVal('compHandlingInput', d.ratings.orderHandling);
            setVal('compInstrInput', d.ratings.instructions); setVal('compFriendlyInput', d.ratings.friendliness);
            setVal('compAboveInput', d.ratings.aboveBeyond);
        }
        onEosToggleSection('gas', !!d.gasOn);
        onEosToggleSection('expense', !!d.expOn);
        onEosToggleSection('ratings', !!d.ratOn);
        toggleEosSubpanel('offapp', eosHasOffAppData());
        toggleEosSubpanel('misc', eosHasMiscData());
        setEosDraftPillText('Cloud Draft Saved', true);
        recalcShiftPreview();
        return true;
    } catch (e) { return false; }
    finally { isRestoringEosDraft = false; }
}

function clearEosDraft(syncCloud = true) {
    if (cloudDraftSaveTimer) {
        clearTimeout(cloudDraftSaveTimer);
        cloudDraftSaveTimer = null;
    }
    try { localStorage.removeItem(EOS_DRAFT_KEY); } catch (e) {}
    setEosDraftPillText('', false);
    if (syncCloud) {
        postApiSilent('clearShiftDraft', {});
    }
}

function resetEndOfShiftAll(clearDraft = true) {
    clearEosValidation();
    resetShiftFormClean();
    resetGasFormClean();
    resetExpenseFormClean();
    if (currentEosMode !== 'gas') {
        onEosToggleSection('gas', false);
        onEosToggleSection('expense', false);
        onEosToggleSection('ratings', false);
    }
    toggleEosSubpanel('offapp', false);
    toggleEosSubpanel('misc', false);
    if (clearDraft) clearEosDraft();
    recalcShiftPreview();
}

function clearEosValidation() {
    document.querySelectorAll('#eosForm .eos-invalid').forEach(el => el.classList.remove('eos-invalid'));
    const banner = document.getElementById('eosValidationBanner');
    if (banner) { banner.style.display = 'none'; banner.textContent = ''; }
}

function validateEosForm() {
    clearEosValidation();
    const errors = [];
    let firstInvalidSec = null;
    const markInvalid = (el, msg, sec) => {
        if (el) el.classList.add('eos-invalid');
        errors.push(msg);
        if (!firstInvalidSec) firstInvalidSec = sec;
    };

    if (currentEosMode === 'shift' || currentEosMode === 'edit') {
        const reqShift = [
            ['shiftStartInput', 'Start Date & Time', 'time'],
            ['shiftEndInput', 'End Date & Time', 'time'],
            ['shiftActiveHoursInput', 'Active Hours', 'time'],
            ['shiftMilesInput', 'Miles Driven', 'time'],
            ['shiftDeliveriesInput', 'Deliveries', 'time'],
            ['shiftBasePayInput', 'Base Pay', 'earn'],
            ['shiftTipsInput', 'In-App Tips', 'earn']
        ];
        reqShift.forEach(([id, label, sec]) => {
            const el = document.getElementById(id);
            if (!el || String(el.value || '').trim() === '') markInvalid(el, `${label} is required`, sec);
        });
        const sEl = document.getElementById('shiftStartInput');
        const eEl = document.getElementById('shiftEndInput');
        if (sEl && eEl && sEl.value && eEl.value) {
            const sDt = new Date(sEl.value);
            const eDt = new Date(eEl.value);
            if (eDt <= sDt) {
                markInvalid(eEl, 'End time must be after Start time', 'time');
            } else if ((eDt.getTime() - sDt.getTime()) > 24 * 3600000) {
                const durWarnBanner = document.getElementById('shiftDurationWarningBanner');
                const durWarnText = document.getElementById('shiftDurationWarningText');
                const allowChk = document.getElementById('shiftAllowLongDurationChk');
                const hrsDiff = ((eDt.getTime() - sDt.getTime()) / 3600000).toFixed(1);
                if (durWarnText) {
                    durWarnText.textContent = `⚠️ Shift duration is ${hrsDiff} hours (>24h). Check AM/PM or dates — or confirm below if intentional.`;
                }
                if (durWarnBanner) durWarnBanner.style.display = 'flex';
                if (!allowChk || !allowChk.checked) {
                    markInvalid(eEl, 'Shift exceeds 24 hours — check dates or confirm intentional checkbox', 'time');
                }
            }
        }
    }

    const gasActive = currentEosMode === 'gas' || !!(document.getElementById('eosToggleGas') || {}).checked;
    if (gasActive) {
        const gRows = Array.from(document.querySelectorAll('#gasRowsContainer .gas-entry-row'));
        let hasValidGas = false;
        gRows.forEach(r => {
            const st = r.querySelector('.gas-station-input');
            const tot = r.querySelector('.gas-total-input');
            const gal = r.querySelector('.gas-gallons-input');
            const stVal = ((st || {}).value || '').trim();
            const totVal = parseFloat((tot || {}).value) || 0;
            const galVal = parseFloat((gal || {}).value) || 0;
            if (stVal && (totVal > 0 || galVal > 0)) {
                hasValidGas = true;
            } else if (stVal || totVal > 0 || galVal > 0) {
                if (!stVal) markInvalid(st, 'Gas station name is required', 'gas');
                if (!(totVal > 0 || galVal > 0)) markInvalid(tot, 'Gas total or gallons is required', 'gas');
            }
        });
        if (!hasValidGas && gRows.length > 0) {
            const r0 = gRows[0];
            if (errors.every(m => !m.includes('Gas'))) {
                markInvalid(r0.querySelector('.gas-station-input'), 'Enter at least one Gas station and cost', 'gas');
            }
        }
    }

    const expActive = currentEosMode === 'shift' && !!(document.getElementById('eosToggleExpense') || {}).checked;
    if (expActive) {
        const eRows = Array.from(document.querySelectorAll('#expenseRowsContainer .expense-entry-row'));
        let hasValidExp = false;
        eRows.forEach(r => {
            const nm = r.querySelector('.exp-name-input');
            const cs = r.querySelector('.exp-cost-input');
            const nmVal = ((nm || {}).value || '').trim();
            const csRaw = String((cs || {}).value || '').trim();
            if (nmVal && csRaw !== '' && parseFloat(csRaw) >= 0) {
                hasValidExp = true;
            } else if (nmVal || csRaw !== '') {
                if (!nmVal) markInvalid(nm, 'Expense item name is required', 'expense');
                if (csRaw === '' || parseFloat(csRaw) < 0) markInvalid(cs, 'Valid expense cost is required', 'expense');
            }
        });
        if (!hasValidExp && eRows.length > 0 && errors.every(m => !m.includes('Expense'))) {
            markInvalid(eRows[0].querySelector('.exp-name-input'), 'Enter at least one Expense item and cost', 'expense');
        }
    }

    if (errors.length > 0) {
        if (firstInvalidSec) eosJumpTo(firstInvalidSec);
        const banner = document.getElementById('eosValidationBanner');
        if (banner) {
            banner.textContent = `⚠️ Please fix: ${errors.slice(0, 3).join(' • ')}${errors.length > 3 ? ` (+${errors.length - 3} more)` : ''}`;
            banner.style.display = 'block';
        }
        return { valid: false, errors };
    }
    return { valid: true, errors: [] };
}

function collectGasEntriesFromDom() {
    return Array.from(document.querySelectorAll('#gasRowsContainer .gas-entry-row')).map(r => ({
        date: (r.querySelector('.gas-date-input') || {}).value || '',
        station: ((r.querySelector('.gas-station-input') || {}).value || '').trim(),
        price: (r.querySelector('.gas-price-input') || {}).value || '0',
        gallons: (r.querySelector('.gas-gallons-input') || {}).value || '0',
        total: (r.querySelector('.gas-total-input') || {}).value || '0'
    })).filter(e => e.station && (parseFloat(e.total) > 0 || parseFloat(e.gallons) > 0));
}

function collectExpenseEntriesFromDom() {
    return Array.from(document.querySelectorAll('#expenseRowsContainer .expense-entry-row')).map(r => ({
        date: (r.querySelector('.exp-date-input') || {}).value || '',
        category: (r.querySelector('.exp-category-input') || {}).value || 'Gear',
        name: ((r.querySelector('.exp-name-input') || {}).value || '').trim(),
        desc: ((r.querySelector('.exp-desc-input') || {}).value || '').trim(),
        cost: (r.querySelector('.exp-cost-input') || {}).value || '0'
    })).filter(e => e.name && parseFloat(e.cost) >= 0);
}

function syncVaultToLocalAndFirebase() {
    // Strictly local cache persistence — zero anonymous browser PUTs to Firebase RTDB!
    try {
        localStorage.setItem(VAULT_CACHE_KEY, JSON.stringify(liveVaultData));
        localStorage.setItem('dasher_vault_synced_at', String(Date.now()));
    } catch (e) {}
}

async function submitEndOfShift(event) {
    if (event) event.preventDefault();
    if (!isAdminUiUnlocked()) {
        showHqToast('Please unlock Admin Access with your Google Account to save.', true);
        return openAdminAuthModal();
    }

    const v = validateEosForm();
    if (!v.valid) return;

    const btn = document.getElementById('submitShiftBtn');
    const prevLabel = btn ? btn.textContent : '🚀 Save Everything';
    if (btn) {
        btn.disabled = true;
        btn.textContent = currentEosMode === 'edit' ? '⏳ Saving Changes...' : '⏳ Saving Everything...';
    }

    try {
        const calc = recalcShiftPreview();
        const { miscAmount, miscCategory, miscNote } = collectMiscPaySummary();
        const { offAppTag } = collectOffAppTipsSummary();
        const combinedMiscNote = combineMiscAndOffAppNote(miscNote, offAppTag);
        const allowOver24h = !!(document.getElementById('shiftAllowLongDurationChk') || {}).checked;

        if (currentEosMode === 'edit') {
            const shiftId = document.getElementById('editShiftIdInput').value;
            const year = (calc && calc.year ? String(calc.year) : '') || document.getElementById('editShiftYearInput').value;
            const month = (calc && calc.month ? calc.month : '') || document.getElementById('editShiftMonthInput').value;
            const oldStart = document.getElementById('editShiftOldStartInput').value;

            const json = await postApiMutation('editShift', {
                id: shiftId,
                oldStart: oldStart,
                year: String(year),
                month: month,
                start: document.getElementById('shiftStartInput').value.replace('T', ' '),
                end: document.getElementById('shiftEndInput').value.replace('T', ' '),
                hours: calc.hours,
                activeHours: document.getElementById('shiftActiveHoursInput').value,
                miles: document.getElementById('shiftMilesInput').value,
                deliveries: document.getElementById('shiftDeliveriesInput').value,
                noTips: document.getElementById('shiftNoTipsInput').value || '0',
                basePay: document.getElementById('shiftBasePayInput').value,
                tips: document.getElementById('shiftTipsInput').value,
                cashTips: document.getElementById('shiftCashTipsInput').value || '0',
                miscAmount: String(miscAmount),
                miscCategory: miscCategory,
                miscNote: combinedMiscNote,
                allowOver24h
            });
            if (!json) return;

            if (json && json.success && json.shift) {
                const updated = json.shift;
                const allShifts = Array.isArray(liveVaultData.shifts) ? liveVaultData.shifts : [];
                const idx = allShifts.findIndex(s =>
                    (shiftId && s.id && String(s.id).trim() === String(shiftId).trim()) ||
                    (oldStart && s.start && String(s.start).trim() === String(oldStart).trim())
                );
                if (idx !== -1) allShifts[idx] = { ...allShifts[idx], ...updated };
                else allShifts.push(updated);

                if (isValidLifetimeValue(json.updatedLifetime)) {
                    if (!liveVaultData.ratings) liveVaultData.ratings = {};
                    liveVaultData.ratings.lifetime = Number(json.updatedLifetime);
                    latestRatingsState.lifetime = Number(json.updatedLifetime);
                }
                syncVaultToLocalAndFirebase();
                processData(cachedRawCsvData || []);
                if (updated.month) {
                    expandedMonths[updated.month] = true;
                    renderMonthDrilldown(updated.month);
                }
                const reimbMsg = miscAmount > 0 ? ` (Reimbursements: $${miscAmount.toFixed(2)})` : '';
                showHqToast(`Shift updated successfully!${reimbMsg}`);
                closeAddDataModal();
            } else {
                showHqToast((json && json.error) || 'Failed to update shift.', true);
            }
            return;
        }

        // NEW END-OF-SHIFT OR GAS-ONLY BUNDLE
        const bundle = {};
        if (currentEosMode === 'shift') {
            bundle.shift = {
                year: String(calc.year),
                month: calc.month,
                start: document.getElementById('shiftStartInput').value,
                end: document.getElementById('shiftEndInput').value,
                hours: calc.hours,
                activeHours: document.getElementById('shiftActiveHoursInput').value,
                miles: document.getElementById('shiftMilesInput').value,
                deliveries: document.getElementById('shiftDeliveriesInput').value,
                noTips: document.getElementById('shiftNoTipsInput').value || '0',
                basePay: document.getElementById('shiftBasePayInput').value,
                tips: document.getElementById('shiftTipsInput').value,
                cashTips: document.getElementById('shiftCashTipsInput').value || '0',
                miscAmount: String(miscAmount),
                miscCategory: miscCategory,
                miscNote: combinedMiscNote,
                allowOver24h
            };
        }
        if (currentEosMode === 'gas' || (document.getElementById('eosToggleGas') || {}).checked) {
            const gEntries = collectGasEntriesFromDom();
            if (gEntries.length > 0) bundle.gas = gEntries;
        }
        if (currentEosMode === 'shift' && (document.getElementById('eosToggleExpense') || {}).checked) {
            const eEntries = collectExpenseEntriesFromDom();
            if (eEntries.length > 0) bundle.expenses = eEntries;
        }
        let ratingsPayload = null;
        if (currentEosMode === 'shift' && (document.getElementById('eosToggleRatings') || {}).checked) {
            ratingsPayload = {
                lifetime: document.getElementById('ratLifetimeInput').value,
                customerRating: document.getElementById('ratCustomerInput').value,
                overallRating: document.getElementById('ratOverallInput').value,
                stars5: document.getElementById('rat5StarInput').value,
                stars4: document.getElementById('rat4StarInput').value,
                stars3: document.getElementById('rat3StarInput').value,
                stars2: document.getElementById('rat2StarInput').value,
                stars1: document.getElementById('rat1StarInput').value,
                communication: document.getElementById('compCommInput').value,
                orderHandling: document.getElementById('compHandlingInput').value,
                instructions: document.getElementById('compInstrInput').value,
                friendliness: document.getElementById('compFriendlyInput').value,
                aboveBeyond: document.getElementById('compAboveInput').value
            };
            bundle.ratings = ratingsPayload;
        }

        const json = await postApiMutation('saveShiftBundle', {
            bundleJson: JSON.stringify(bundle),
            allowOver24h
        });
        if (!json) return;

        const summaryParts = [];
        const failedParts = [];

        if (json && json.shift && json.shift.success && json.shift.shift) {
            const sObj = json.shift.shift;
            liveVaultData.shifts.push(sObj);
            if (!liveVaultData.years.includes(sObj.year)) liveVaultData.years.push(sObj.year);
            expandedMonths[sObj.month] = true;
            if (isValidLifetimeValue(json.shift.updatedLifetime)) {
                if (!liveVaultData.ratings) liveVaultData.ratings = {};
                liveVaultData.ratings.lifetime = Number(json.shift.updatedLifetime);
                latestRatingsState.lifetime = Number(json.shift.updatedLifetime);
            } else if (Number(sObj.deliveries) > 0) {
                const newLife = (latestRatingsState.lifetime || 0) + Number(sObj.deliveries);
                if (!liveVaultData.ratings) liveVaultData.ratings = {};
                liveVaultData.ratings.lifetime = newLife;
                latestRatingsState.lifetime = newLife;
            }
            summaryParts.push(`Shift $${Number(sObj.total).toFixed(2)}`);
        } else if (bundle.shift) {
            failedParts.push('Shift');
        }

        if (json && json.gas && json.gas.success && Array.isArray(json.gas.gasItems)) {
            json.gas.gasItems.forEach(g => {
                liveVaultData.gas.push(g);
                if (!liveVaultData.years.includes(g.year)) liveVaultData.years.push(g.year);
                expandedMonths[g.month] = true;
            });
            summaryParts.push(`${json.gas.gasItems.length} Gas`);
        } else if (bundle.gas) {
            failedParts.push('Gas');
        }

        if (json && json.expenses && json.expenses.success && Array.isArray(json.expenses.items)) {
            if (!Array.isArray(liveExpensesData)) liveExpensesData = [];
            json.expenses.items.forEach(it => liveExpensesData.push(it));
            liveVaultData.expenses = liveExpensesData;
            try { localStorage.setItem('dasher_live_expenses_cache', JSON.stringify(liveExpensesData)); } catch (e) {}
            summaryParts.push(`${json.expenses.items.length} Expense(s)`);
        } else if (bundle.expenses) {
            failedParts.push('Expenses');
        }

        if (json && json.ratings && json.ratings.success && ratingsPayload) {
            renderRatings(
                ['LifeTime Deliveries', 'Customer Rating', 'Overall Dasher Rating', '5 stars', '4 stars', '3 stars', '2 stars', '1 star'],
                [ratingsPayload.lifetime, ratingsPayload.customerRating, ratingsPayload.overallRating, ratingsPayload.stars5, ratingsPayload.stars4, ratingsPayload.stars3, ratingsPayload.stars2, ratingsPayload.stars1]
            );
            renderFeedback(
                ['Communication', 'order handling', 'followed delivery instuctions', 'Friendliness', 'Above & Beyond'],
                [ratingsPayload.communication, ratingsPayload.orderHandling, ratingsPayload.instructions, ratingsPayload.friendliness, ratingsPayload.aboveBeyond]
            );
            summaryParts.push('Ratings');
        } else if (bundle.ratings) {
            failedParts.push('Ratings');
        }

        if (summaryParts.length > 0) {
            syncVaultToLocalAndFirebase();
            renderVaultYearSelectorPills();
            processData(cachedRawCsvData || []);
        }

        if (json && json.success && failedParts.length === 0) {
            showHqToast(`Saved ${summaryParts.join(' + ')} to Vault!`);
            resetEndOfShiftAll(true);
            closeAddDataModal();
        } else {
            const errTxt = (json && json.error) || `Partial or failed save (${failedParts.join(', ')})`;
            showHqToast(errTxt, true);
        }
    } catch (err) {
        console.error('Error saving End-of-Shift bundle:', err);
        showHqToast('Network error while saving.', true);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = prevLabel;
        }
    }
}

/* ==========================================================================
   UNIFIED EDIT SHIFT ENTRYPOINT (v6.0.0) — reuses #addDataModalOverlay
   ========================================================================== */

function parseToIsoDateTimeLocal(str) {
    if (!str) return '';
    const clean = String(str).trim();
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(clean)) return clean.slice(0, 16);
    if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(clean)) return clean.replace(' ', 'T').slice(0, 16);
    const mdy = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?)?/i);
    if (mdy) {
        const month = mdy[1].padStart(2, '0');
        const day = mdy[2].padStart(2, '0');
        const year = mdy[3];
        let hours = parseInt(mdy[4] || '0', 10);
        const minutes = (mdy[5] || '00').padStart(2, '0');
        const ampm = mdy[7] ? mdy[7].toUpperCase() : null;
        if (ampm === 'PM' && hours < 12) hours += 12;
        if (ampm === 'AM' && hours === 12) hours = 0;
        return `${year}-${month}-${day}T${String(hours).padStart(2, '0')}:${minutes}`;
    }
    const d = new Date(clean.replace(' ', 'T'));
    if (!isNaN(d.getTime())) {
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    return '';
}

function collectEditMiscPaySummary() {
    const s = collectMiscRowsSummary('#miscPayRowsContainer', 'Reimbursement');
    if (!s.miscCategory && s.miscAmount > 0) s.miscCategory = 'Reimbursement';
    return s;
}

function closeEditShiftModal() {
    closeAddDataModal();
}

function openEditShiftModal(shiftId, startStr) {
    if (!isAdminUiUnlocked()) {
        showHqToast('Please unlock Admin Access with your Google Account to edit shifts.', true);
        return openAdminAuthModal();
    }
    const allShifts = Array.isArray(liveVaultData.shifts) ? liveVaultData.shifts : [];
    const shift = allShifts.find(s => {
        if (shiftId && s.id && String(s.id).trim() === String(shiftId).trim()) return true;
        if (startStr && s.start && String(s.start).trim() === String(startStr).trim()) return true;
        return false;
    });

    if (!shift) {
        showHqToast('Shift details could not be found in Vault cache.', true);
        return;
    }

    clearEosValidation();
    setEosMode('edit');

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal('editShiftIdInput', shift.id || '');
    setVal('editShiftYearInput', shift.year || 2026);
    setVal('editShiftMonthInput', shift.month || '');
    setVal('editShiftOldStartInput', shift.start || '');

    setVal('shiftStartInput', parseToIsoDateTimeLocal(shift.start));
    setVal('shiftEndInput', parseToIsoDateTimeLocal(shift.end));
    setVal('shiftActiveHoursInput', shift.activeHours || shift.hours || '0:00');
    setVal('shiftMilesInput', shift.miles !== undefined ? Number(shift.miles) : '');
    setVal('shiftDeliveriesInput', shift.deliveries !== undefined ? Number(shift.deliveries) : '');
    setVal('shiftNoTipsInput', shift.noTips !== undefined ? Number(shift.noTips) : 0);

    setVal('shiftBasePayInput', shift.basePay !== undefined ? Number(shift.basePay).toFixed(2) : '');
    setVal('shiftTipsInput', shift.tips !== undefined ? Number(shift.tips).toFixed(2) : '');
    setVal('shiftCashTipsInput', shift.cashTips !== undefined ? Number(shift.cashTips).toFixed(2) : '0.00');

    const { cleanMiscNote, offAppRows } = splitMiscAndOffAppNote(shift.miscNote);
    const offAppContainer = document.getElementById('offAppTipsRowsContainer');
    let hasEditOffApp = false;
    if (offAppContainer) {
        offAppContainer.innerHTML = '';
        if (offAppRows.length > 0) {
            offAppRows.forEach(o => addOffAppTipRow(o.method, o.amount, o.note));
            hasEditOffApp = offAppRows.some(o => Number(o.amount || 0) > 0 || String(o.note || '').trim());
        } else if (Number(shift.cashTips || 0) > 0) {
            addOffAppTipRow('Cash', Number(shift.cashTips), '');
            hasEditOffApp = true;
        } else {
            addOffAppTipRow('Cash', 0, '');
        }
    }

    const container = document.getElementById('miscPayRowsContainer');
    let hasEditMisc = false;
    if (container) {
        container.innerHTML = '';
        const parsedRows = parseMiscNoteToRows(cleanMiscNote, shift.miscCategory, shift.miscAmount);
        if (parsedRows.length > 0) {
            parsedRows.forEach(p => addMiscPayRow(p.cat || '💵 Reimbursement', p.amount || 0, p.note, displayDateToIso(p.date)));
            hasEditMisc = parsedRows.some(p => Number(p.amount || 0) > 0 || String(p.note || '').trim());
        } else {
            addMiscPayRow('💵 Reimbursement', 0, '', '');
        }
    }

    toggleEosSubpanel('offapp', hasEditOffApp);
    toggleEosSubpanel('misc', hasEditMisc);

    const badge = document.getElementById('eosModeBadge');
    if (badge) {
        badge.textContent = shift.id ? `ID: ${shift.id}` : `Date: ${shift.start || ''}`;
        badge.style.display = '';
    }

    recalcShiftPreview();

    const overlay = document.getElementById('addDataModalOverlay');
    if (overlay) overlay.style.display = 'flex';
}

/* ==========================================================================
   v6.4.0 INSTALLABLE WEB APP (PWA) SUPPORT
   ========================================================================== */
let deferredPwaPrompt = null;

function isIosNonStandalone() {
    const ua = window.navigator.userAgent || '';
    const isIos = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    return isIos && !isStandalone;
}

function initPwaSupport() {
    const installBtn = document.getElementById('pwaInstallBtn');
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
        const hadController = !!navigator.serviceWorker.controller;
        navigator.serviceWorker.register('./sw.js').then(reg => {
            if (reg) {
                reg.addEventListener('updatefound', () => {
                    const nw = reg.installing;
                    if (!nw) return;
                    nw.addEventListener('statechange', () => {
                        if (nw.state === 'installed' && hadController) {
                            appSwUpdatePendingReload = true;
                            checkForAppUpdate(false);
                        }
                    });
                });
            }
        }).catch(() => {});
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (appSwUpdatePendingReload || appUpdateDetectedVersion) {
                const lastTs = parseInt(localStorage.getItem(AUTO_RELOAD_TS_KEY) || '0', 10) || 0;
                if ((Date.now() - lastTs) > 60000) {
                    try { localStorage.setItem(AUTO_RELOAD_TS_KEY, String(Date.now())); } catch (e) {}
                    window.location.reload();
                }
            }
        });
    }

    window.addEventListener('beforeinstallprompt', e => {
        e.preventDefault();
        deferredPwaPrompt = e;
        if (installBtn && !isStandalone) {
            installBtn.style.display = 'inline-flex';
        }
    });

    window.addEventListener('appinstalled', () => {
        deferredPwaPrompt = null;
        if (installBtn) installBtn.style.display = 'none';
        if (typeof showHqToast === 'function') {
            showHqToast('Dasher Tracker installed as an app!');
        }
    });

    if (installBtn && isIosNonStandalone()) {
        installBtn.style.display = 'inline-flex';
    }
}

async function triggerPwaInstall() {
    const installBtn = document.getElementById('pwaInstallBtn');
    if (deferredPwaPrompt) {
        deferredPwaPrompt.prompt();
        const choice = await deferredPwaPrompt.userChoice.catch(() => ({ outcome: 'dismissed' }));
        deferredPwaPrompt = null;
        if (choice && choice.outcome === 'accepted' && installBtn) {
            installBtn.style.display = 'none';
        }
        return;
    }
    if (isIosNonStandalone()) {
        if (typeof showHqToast === 'function') {
            showHqToast('On iPhone/iPad: tap Share (⬆️) then "Add to Home Screen".');
        }
        return;
    }
    if (typeof showHqToast === 'function') {
        showHqToast('Use your browser menu to install or add to Home Screen.');
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPwaSupport);
} else {
    initPwaSupport();
}

/* ==========================================================================
   v6.6.0 1-CLICK MERGE SHIFTS & SMART MILEAGE PICKER
   ========================================================================== */
let mergeModalState = {
    month: '',
    year: 2026,
    primaryId: '',
    primaryOldStart: '',
    removeIds: [],
    removeStarts: [],
    sourceShifts: [],
    milesSum: 0,
    mileageMode: 'total',
    cashTips: 0,
    miscAmount: 0,
    miscCategory: '',
    miscNote: ''
};

function getSameDayIsoKey(rawDateStr) {
    if (!rawDateStr) return '';
    const d = new Date(String(rawDateStr).replace(' ', 'T'));
    if (isNaN(d.getTime())) {
        const m = String(rawDateStr).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
        const iso = String(rawDateStr).match(/^(\d{4}-\d{2}-\d{2})/);
        return iso ? iso[1] : '';
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function updateSameDayMilesHint(startVal) {
    const hint = document.getElementById('eosSameDayMilesHint');
    if (!hint) return;
    if (currentEosMode !== 'shift' || !startVal) {
        hint.style.display = 'none';
        return;
    }
    const targetDay = getSameDayIsoKey(startVal);
    if (!targetDay) {
        hint.style.display = 'none';
        return;
    }
    const matches = (liveVaultData.shifts || []).filter(s => getSameDayIsoKey(s.start) === targetDay);
    if (matches.length === 0) {
        hint.style.display = 'none';
        return;
    }
    const existingMiles = matches.reduce((sum, s) => sum + (Number(s.miles) || 0), 0);
    hint.textContent = `ℹ️ ${matches.length} shift${matches.length === 1 ? '' : 's'} already logged this day (${existingMiles.toFixed(1)} mi). Enter 0 here if merging later!`;
    hint.style.display = 'block';
}

function onShiftMergeCheckboxChange(monthName, chkEl) {
    if (chkEl) {
        const tr = chkEl.closest('tr');
        if (tr) tr.classList.toggle('shift-merge-selected', chkEl.checked);
    }
    const chks = Array.from(document.querySelectorAll(`.shift-merge-chk[data-month="${monthName}"]:checked`));
    const btn = document.getElementById(`mergeShiftsBtn-${monthName}`);
    if (btn) {
        btn.style.display = chks.length >= 2 ? 'inline-flex' : 'none';
        btn.textContent = `🔀 Merge Selected (${chks.length})`;
    }
}

function parseShiftDateSafe(str) {
    if (!str) return null;
    const d = new Date(String(str).replace(' ', 'T'));
    return isNaN(d.getTime()) ? null : d;
}

function openMergeShiftsModal(monthName) {
    if (!currentAdminUser || !currentAdminUser.email) {
        showHqToast('Please unlock Admin Access with your Google Account to merge shifts.', true);
        return openAdminAuthModal();
    }
    const checked = Array.from(document.querySelectorAll(`.shift-merge-chk[data-month="${monthName}"]:checked`));
    if (checked.length < 2) {
        showHqToast('Select at least 2 shifts to merge.', true);
        return;
    }
    const allShifts = Array.isArray(liveVaultData.shifts) ? liveVaultData.shifts : [];
    const seen = new Set();
    const selected = [];
    checked.forEach(chk => {
        const id = (chk.getAttribute('data-shift-id') || '').trim();
        const st = (chk.getAttribute('data-shift-start') || '').trim();
        const match = allShifts.find(s =>
            (id && s.id && String(s.id).trim() === id) ||
            (st && s.start && String(s.start).trim() === st)
        );
        if (match) {
            const key = match.id || match.start;
            if (!seen.has(key)) { seen.add(key); selected.push(match); }
        }
    });
    if (selected.length < 2) {
        showHqToast('Could not locate 2 matching shifts in Vault.', true);
        return;
    }

    selected.sort((a, b) => {
        const da = parseShiftDateSafe(a.start);
        const db = parseShiftDateSafe(b.start);
        return (da ? da.getTime() : 0) - (db ? db.getTime() : 0);
    });

    const primary = selected[0];
    const secondary = selected.slice(1);
    const earliestStart = primary.start;
    const latestShift = selected.reduce((best, s) => {
        const db = parseShiftDateSafe(best.end);
        const ds = parseShiftDateSafe(s.end);
        return (ds && (!db || ds > db)) ? s : best;
    }, selected[selected.length - 1]);

    const activeHrsSum = selected.reduce((sum, s) => sum + parseHoursToNumber(s.activeHours || s.hours), 0);
    const milesSum = parseFloat(selected.reduce((sum, s) => sum + (Number(s.miles) || 0), 0).toFixed(2));
    const deliveriesSum = selected.reduce((sum, s) => sum + Math.round(Number(s.deliveries) || 0), 0);
    const noTipsSum = selected.reduce((sum, s) => sum + Math.round(Number(s.noTips) || 0), 0);
    const basePaySum = parseFloat(selected.reduce((sum, s) => sum + (Number(s.basePay) || 0), 0).toFixed(2));
    const tipsSum = parseFloat(selected.reduce((sum, s) => sum + (Number(s.tips) || 0), 0).toFixed(2));
    const cashTipsSum = parseFloat(selected.reduce((sum, s) => sum + (Number(s.cashTips) || 0), 0).toFixed(2));
    const miscAmtSum = parseFloat(selected.reduce((sum, s) => sum + (Number(s.miscAmount) || 0), 0).toFixed(2));

    const cats = [];
    const cleanNotes = [];
    selected.forEach(s => {
        if (s.miscCategory) {
            String(s.miscCategory).split(/\s*\+\s*/).forEach(c => {
                const t = c.trim();
                if (t && !cats.includes(t)) cats.push(t);
            });
        }
        const { cleanMiscNote } = splitMiscAndOffAppNote(s.miscNote);
        if (cleanMiscNote) cleanNotes.push(cleanMiscNote);
    });
    const mergedOffAppItems = aggregateOffAppTipsFromShifts(selected);
    const offAppTag = mergedOffAppItems.length > 0
        ? `OFFAPP: ${mergedOffAppItems.map(it => `${it.method}=$${Number(it.amount).toFixed(2)}`).join(' ; ')}`
        : '';
    const mergedCleanNote = cleanNotes.join(' | ');
    const combinedMiscNote = combineMiscAndOffAppNote(mergedCleanNote, offAppTag);

    mergeModalState = {
        month: primary.month || monthName,
        year: Number(primary.year) || 2026,
        primaryId: String(primary.id || '').trim(),
        primaryOldStart: String(primary.start || '').trim(),
        removeIds: secondary.map(s => String(s.id || '').trim()).filter(Boolean),
        removeStarts: secondary.map(s => String(s.start || '').trim()).filter(Boolean),
        sourceShifts: selected,
        milesSum,
        mileageMode: 'total',
        cashTips: cashTipsSum,
        miscAmount: miscAmtSum,
        miscCategory: cats.join(' + '),
        miscNote: combinedMiscNote
    };

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal('mergeStartInput', parseToIsoDateTimeLocal(earliestStart));
    setVal('mergeEndInput', parseToIsoDateTimeLocal(latestShift.end));
    setVal('mergeActiveHoursInput', formatHrsMinsFromFloat(activeHrsSum));
    setVal('mergeDeliveriesInput', String(deliveriesSum));
    setVal('mergeNoTipsInput', String(noTipsSum));
    setVal('mergeBasePayInput', basePaySum.toFixed(2));
    setVal('mergeTipsInput', tipsSum.toFixed(2));
    setVal('mergeMilesTotalInput', milesSum > 0 ? milesSum.toFixed(2) : '');
    setVal('mergeOdoStartInput', '');
    setVal('mergeOdoEndInput', '');

    const titleEl = document.getElementById('mergeShiftsTitle');
    const subEl = document.getElementById('mergeShiftsSubtitle');
    if (titleEl) titleEl.textContent = `Merge ${selected.length} Shifts`;
    if (subEl) subEl.textContent = `Combining ${selected.length} logs into ${mergeModalState.month} ${mergeModalState.year} Vault`;

    const srcList = document.getElementById('mergeSourceShiftsList');
    if (srcList) {
        srcList.innerHTML = selected.map((s, idx) => `
            <div class="merge-source-chip">
                <span><strong>${idx === 0 ? 'Keep' : 'Merge'}</strong> • ${escapeHtml(s.start)} → ${escapeHtml(s.end)}</span>
                <span>${Number(s.miles || 0).toFixed(1)} mi • ${s.deliveries} ord • Base $${Number(s.basePay || 0).toFixed(2)} • Tips $${Number(s.tips || 0).toFixed(2)}</span>
            </div>
        `).join('');
    }

    const offAppEl = document.getElementById('mergeOffAppPreview');
    if (offAppEl) {
        offAppEl.innerHTML = mergedOffAppItems.length > 0
            ? renderOffAppPillsHtml(mergedOffAppItems)
            : `None ($${cashTipsSum.toFixed(2)})`;
    }
    const miscEl = document.getElementById('mergeMiscPreview');
    if (miscEl) {
        miscEl.textContent = miscAmtSum > 0 || mergedCleanNote
            ? `+$${miscAmtSum.toFixed(2)}${mergedCleanNote ? ` — ${mergedCleanNote}` : ''}`
            : 'None ($0.00)';
    }
    const sumReadout = document.getElementById('mergeMilesSumText');
    if (sumReadout) sumReadout.textContent = `${milesSum.toFixed(2)} mi`;

    setMergeMileageMode('total');
    const overlay = document.getElementById('mergeShiftsModalOverlay');
    if (overlay) overlay.style.display = 'flex';
}

function closeMergeShiftsModal() {
    const overlay = document.getElementById('mergeShiftsModalOverlay');
    if (overlay) overlay.style.display = 'none';
}

function setMergeMileageMode(mode) {
    mergeModalState.mileageMode = (mode === 'odo' || mode === 'sum') ? mode : 'total';
    document.querySelectorAll('.merge-mileage-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-mode') === mergeModalState.mileageMode);
    });
    const tw = document.getElementById('mergeMilesTotalWrap');
    const ow = document.getElementById('mergeMilesOdoWrap');
    const sw = document.getElementById('mergeMilesSumWrap');
    if (tw) tw.style.display = mergeModalState.mileageMode === 'total' ? 'flex' : 'none';
    if (ow) ow.style.display = mergeModalState.mileageMode === 'odo' ? 'flex' : 'none';
    if (sw) sw.style.display = mergeModalState.mileageMode === 'sum' ? 'flex' : 'none';
    recalcMergePreview();
}

function getEffectiveMergeMiles() {
    if (mergeModalState.mileageMode === 'odo') {
        const s = parseFloat((document.getElementById('mergeOdoStartInput') || {}).value);
        const e = parseFloat((document.getElementById('mergeOdoEndInput') || {}).value);
        if (!isNaN(s) && !isNaN(e) && e >= s) return parseFloat((e - s).toFixed(2));
        return 0;
    }
    if (mergeModalState.mileageMode === 'sum') {
        return parseFloat((mergeModalState.milesSum || 0).toFixed(2));
    }
    return parseFloat((parseFloat((document.getElementById('mergeMilesTotalInput') || {}).value) || 0).toFixed(2));
}

function recalcMergePreview() {
    const basePay = parseFloat((document.getElementById('mergeBasePayInput') || {}).value) || 0;
    const tips = parseFloat((document.getElementById('mergeTipsInput') || {}).value) || 0;
    const activeStr = (document.getElementById('mergeActiveHoursInput') || {}).value || '0:00';
    const miles = getEffectiveMergeMiles();

    const odoBadge = document.getElementById('mergeOdoCalcBadge');
    if (odoBadge) odoBadge.textContent = `${miles.toFixed(2)} mi`;

    const gross = basePay + tips + (mergeModalState.cashTips || 0) + (mergeModalState.miscAmount || 0);
    const hrs = parseHoursToNumber(activeStr) || 0;
    const hourly = hrs > 0 ? gross / hrs : 0;
    const irs = miles * getIrsMileageRate(mergeModalState.year || 2026);
    const tax = Math.max(0, gross - irs) * (0.9235 * 0.153 + 0.10);

    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('mergePreviewGross', `$${gross.toFixed(2)}`);
    setT('mergePreviewHourly', `$${hourly.toFixed(2)}/hr`);
    setT('mergePreviewTax', `$${tax.toFixed(2)}`);
    setT('mergePreviewIrs', `$${irs.toFixed(2)}`);
}

async function submitMergeShifts() {
    if (!isAdminUiUnlocked()) {
        showHqToast('Please unlock Admin Access to merge shifts.', true);
        return openAdminAuthModal();
    }
    const startVal = (document.getElementById('mergeStartInput') || {}).value || '';
    const endVal = (document.getElementById('mergeEndInput') || {}).value || '';
    if (!startVal || !endVal || new Date(endVal) <= new Date(startVal)) {
        showHqToast('End time must be after Start time.', true);
        return;
    }

    const btn = document.getElementById('confirmMergeShiftsBtn');
    const prevLbl = btn ? btn.textContent : '🔀 Confirm Merge';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Merging...'; }

    try {
        const miles = getEffectiveMergeMiles();
        const durMs = new Date(endVal).getTime() - new Date(startVal).getTime();
        let allowOver24h = false;
        if (durMs > 24 * 3600000) {
            if (!window.confirm(`Merged shift spans ${(durMs / 3600000).toFixed(1)} hours (>24h). Continue anyway?`)) {
                return;
            }
            allowOver24h = true;
        }
        const mergePayload = {
            primaryId: mergeModalState.primaryId,
            primaryOldStart: mergeModalState.primaryOldStart,
            removeIds: mergeModalState.removeIds,
            removeStarts: mergeModalState.removeStarts,
            year: String(mergeModalState.year),
            month: mergeModalState.month,
            start: startVal.replace('T', ' '),
            end: endVal.replace('T', ' '),
            activeHours: (document.getElementById('mergeActiveHoursInput') || {}).value || '0:00',
            miles: miles,
            deliveries: parseInt((document.getElementById('mergeDeliveriesInput') || {}).value, 10) || 0,
            noTips: parseInt((document.getElementById('mergeNoTipsInput') || {}).value, 10) || 0,
            basePay: parseFloat((document.getElementById('mergeBasePayInput') || {}).value) || 0,
            tips: parseFloat((document.getElementById('mergeTipsInput') || {}).value) || 0,
            cashTips: mergeModalState.cashTips || 0,
            miscAmount: mergeModalState.miscAmount || 0,
            miscCategory: mergeModalState.miscCategory || '',
            miscNote: mergeModalState.miscNote || '',
            allowOver24h
        };

        const json = await postApiMutation('mergeShifts', {
            mergeJson: JSON.stringify(mergePayload),
            allowOver24h
        });
        if (!json) return;

        if (json && json.success && json.shift) {
            const removedIdSet = new Set(mergeModalState.removeIds);
            const removedStartSet = new Set(mergeModalState.removeStarts);
            const allShifts = Array.isArray(liveVaultData.shifts) ? liveVaultData.shifts : [];
            liveVaultData.shifts = allShifts
                .filter(s => !(
                    (s.id && removedIdSet.has(String(s.id).trim())) ||
                    (s.start && removedStartSet.has(String(s.start).trim()) && String(s.id || '').trim() !== mergeModalState.primaryId)
                ))
                .map(s => (String(s.id || '').trim() === mergeModalState.primaryId ? { ...s, ...json.shift } : s));

            if (isValidLifetimeValue(json.updatedLifetime)) {
                if (!liveVaultData.ratings) liveVaultData.ratings = {};
                liveVaultData.ratings.lifetime = Number(json.updatedLifetime);
                latestRatingsState.lifetime = Number(json.updatedLifetime);
            }
            syncVaultToLocalAndFirebase();
            processData(cachedRawCsvData || []);
            closeMergeShiftsModal();
            showHqToast(`Merged ${mergeModalState.sourceShifts.length} shifts into 1 clean record (${miles.toFixed(1)} mi)!`);
        } else {
            showHqToast((json && json.error) || 'Failed to merge shifts.', true);
        }
    } catch (e) {
        showHqToast('Network error while merging shifts.', true);
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = prevLbl; }
    }
}

/* ==========================================================================
   v7.0.0 — LIVE SHIFT COCKPIT ENGINE
   ========================================================================== */
let liveShiftState = { active: false, startMs: 0, deliveries: 0, noTips: 0, cashTips: 0 };
let liveShiftTimerInterval = null;

function formatMsToDatetimeLocal(ms) {
    const d = new Date(ms || Date.now());
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function saveLiveShiftState() {
    try {
        localStorage.setItem(LIVE_SHIFT_KEY, JSON.stringify(liveShiftState));
    } catch (e) {}
}

function renderLiveShiftCockpitDom() {
    const idleRow = document.getElementById('liveShiftIdleRow');
    const activeRow = document.getElementById('liveShiftActiveRow');
    if (idleRow) idleRow.style.display = liveShiftState.active ? 'none' : '';
    if (activeRow) activeRow.style.display = liveShiftState.active ? 'flex' : 'none';

    const delivEl = document.getElementById('liveDelivCount');
    const noTipEl = document.getElementById('liveNoTipCount');
    const cashEl = document.getElementById('liveCashTipTotal');
    if (delivEl) delivEl.textContent = String(Number(liveShiftState.deliveries || 0));
    if (noTipEl) noTipEl.textContent = String(Number(liveShiftState.noTips || 0));
    if (cashEl) {
        const amt = Number(liveShiftState.cashTips || 0);
        cashEl.textContent = amt % 1 === 0 ? `$${amt}` : `$${amt.toFixed(2)}`;
    }
    updateLiveShiftGoalTicker();
}

function tickLiveShiftTimer() {
    const timerEl = document.getElementById('liveShiftTimer');
    if (!timerEl || !liveShiftState.active || !liveShiftState.startMs) return;
    const elapsedSec = Math.max(0, Math.floor((Date.now() - liveShiftState.startMs) / 1000));
    const hrs = Math.floor(elapsedSec / 3600);
    const mins = Math.floor((elapsedSec % 3600) / 60);
    const secs = elapsedSec % 60;
    const pad = n => String(n).padStart(2, '0');
    timerEl.textContent = `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
}

function initLiveShiftCockpit() {
    try {
        const raw = localStorage.getItem(LIVE_SHIFT_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.active && Number(parsed.startMs) > 0) {
                liveShiftState = {
                    active: true,
                    startMs: Number(parsed.startMs),
                    deliveries: Number(parsed.deliveries) || 0,
                    noTips: Number(parsed.noTips) || 0,
                    cashTips: Number(parsed.cashTips) || 0
                };
            }
        }
    } catch (e) {}

    renderLiveShiftCockpitDom();
    if (liveShiftTimerInterval) {
        clearInterval(liveShiftTimerInterval);
        liveShiftTimerInterval = null;
    }
    if (liveShiftState.active) {
        tickLiveShiftTimer();
        liveShiftTimerInterval = setInterval(tickLiveShiftTimer, 1000);
    }
}

function startLiveShift() {
    liveShiftState = {
        active: true,
        startMs: Date.now(),
        deliveries: 0,
        noTips: 0,
        cashTips: 0
    };
    saveLiveShiftState();
    renderLiveShiftCockpitDom();
    tickLiveShiftTimer();
    if (liveShiftTimerInterval) clearInterval(liveShiftTimerInterval);
    liveShiftTimerInterval = setInterval(tickLiveShiftTimer, 1000);
    showHqToast('Live shift started! Tap counters as you dash.');
}

function incrementLiveShiftCounter(field) {
    if (!liveShiftState.active) return;
    if (field === 'deliveries' || field === 'noTips') {
        liveShiftState[field] = (Number(liveShiftState[field]) || 0) + 1;
        saveLiveShiftState();
        renderLiveShiftCockpitDom();
    }
}

function promptLiveShiftCashTip() {
    if (!liveShiftState.active) return;
    const raw = window.prompt('Enter off-app / cash tip amount ($):', '5.00');
    if (raw === null) return;
    const val = parseFloat(String(raw).replace(/[^0-9.]/g, ''));
    if (isNaN(val) || val <= 0) {
        showHqToast('Please enter a positive dollar amount.', true);
        return;
    }
    liveShiftState.cashTips = parseFloat(((Number(liveShiftState.cashTips) || 0) + val).toFixed(2));
    saveLiveShiftState();
    renderLiveShiftCockpitDom();
    showHqToast(`Added $${val.toFixed(2)} off-app tip (Total: $${liveShiftState.cashTips.toFixed(2)})`);
}

function discardLiveShift() {
    if (!liveShiftState.active) return;
    if (!window.confirm('Discard active live shift timer and tap counts?')) return;
    if (liveShiftTimerInterval) {
        clearInterval(liveShiftTimerInterval);
        liveShiftTimerInterval = null;
    }
    liveShiftState = { active: false, startMs: 0, deliveries: 0, noTips: 0, cashTips: 0 };
    try { localStorage.removeItem(LIVE_SHIFT_KEY); } catch (e) {}
    renderLiveShiftCockpitDom();
    showHqToast('Live shift timer discarded.');
}

async function endLiveShiftAndLog() {
    if (!liveShiftState.active) return;
    if (!isAdminUiUnlocked()) {
        showHqToast('Sign in with Google Admin to log your live shift (timer preserved).', true);
        openAdminAuthModal();
        return;
    }

    const snap = { ...liveShiftState };
    const endMs = Date.now();
    if (liveShiftTimerInterval) {
        clearInterval(liveShiftTimerInterval);
        liveShiftTimerInterval = null;
    }
    liveShiftState = { active: false, startMs: 0, deliveries: 0, noTips: 0, cashTips: 0 };
    try { localStorage.removeItem(LIVE_SHIFT_KEY); } catch (e) {}
    renderLiveShiftCockpitDom();

    clearEosDraft();
    await openAddDataModal('shift');

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal('shiftStartInput', formatMsToDatetimeLocal(snap.startMs));
    setVal('shiftEndInput', formatMsToDatetimeLocal(endMs));
    if (snap.deliveries > 0) setVal('shiftDeliveriesInput', String(snap.deliveries));
    setVal('shiftNoTipsInput', String(snap.noTips || 0));

    if (snap.cashTips > 0) {
        const offAppContainer = document.getElementById('offAppTipsRowsContainer');
        if (offAppContainer) {
            offAppContainer.innerHTML = '';
            addOffAppTipRow('Cash', snap.cashTips, 'Live Cockpit');
        }
    }
    recalcShiftPreview();
    saveEosDraft(false);
    showHqToast('Live shift transferred to End-of-Shift Log!');
}

/* ==========================================================================
   v7.0.0 — BEST DAYS & PEAK HOURS HEATMAP INTELLIGENCE
   ========================================================================== */
function parseShiftStartDateObj(rawStr) {
    if (!rawStr) return null;
    const clean = String(rawStr).trim();
    const iso = parseToIsoDateTimeLocal(clean);
    if (iso) {
        const d = new Date(iso);
        if (!isNaN(d.getTime())) return d;
    }
    const d2 = new Date(clean.replace(' ', 'T'));
    return isNaN(d2.getTime()) ? null : d2;
}

function computePeakHoursIntelligence(scopedShifts) {
    const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dayBuckets = dayLabels.map(label => ({ label, earnings: 0, hours: 0, shifts: 0, deliveries: 0, rate: 0 }));

    const windows = [
        { key: 'morning',   label: 'Morning',    range: '6am – 11am', icon: '🌅', earnings: 0, hours: 0, shifts: 0, rate: 0 },
        { key: 'lunch',     label: 'Lunch',      range: '11am – 2pm', icon: '🍔', earnings: 0, hours: 0, shifts: 0, rate: 0 },
        { key: 'afternoon', label: 'Afternoon',  range: '2pm – 5pm',  icon: '☀️', earnings: 0, hours: 0, shifts: 0, rate: 0 },
        { key: 'dinner',    label: 'Dinner',     range: '5pm – 9pm',  icon: '🔥', earnings: 0, hours: 0, shifts: 0, rate: 0 },
        { key: 'latenight', label: 'Late Night', range: '9pm – 6am',  icon: '🌙', earnings: 0, hours: 0, shifts: 0, rate: 0 }
    ];

    (Array.isArray(scopedShifts) ? scopedShifts : []).forEach(s => {
        const dt = parseShiftStartDateObj(s.start);
        if (!dt) return;
        const jsDay = dt.getDay(); // 0=Sun..6=Sat
        const monIdx = (jsDay + 6) % 7; // 0=Mon..6=Sun
        const hrs = parseHoursToNumber(String(s.activeHours || '')) || parseHoursToNumber(String(s.hours || ''));
        const earn = Number(s.total || 0);
        const deliv = Number(s.deliveries || 0);

        const db = dayBuckets[monIdx];
        db.earnings += earn;
        db.hours += hrs;
        db.shifts += 1;
        db.deliveries += deliv;

        const hr = dt.getHours();
        let winIdx = 4; // Late Night 21-6
        if (hr >= 6 && hr < 11) winIdx = 0;
        else if (hr >= 11 && hr < 14) winIdx = 1;
        else if (hr >= 14 && hr < 17) winIdx = 2;
        else if (hr >= 17 && hr < 21) winIdx = 3;

        const wb = windows[winIdx];
        wb.earnings += earn;
        wb.hours += hrs;
        wb.shifts += 1;
    });

    dayBuckets.forEach(d => { d.rate = d.hours > 0 ? (d.earnings / d.hours) : 0; });
    windows.forEach(w => { w.rate = w.hours > 0 ? (w.earnings / w.hours) : 0; });

    const bestDay = dayBuckets.reduce((best, d) => (d.rate > (best ? best.rate : 0) ? d : best), null);
    return { days: dayBuckets, windows, bestDay };
}

function renderPeakHoursIntelligence(scopedShifts, precomputed) {
    const intel = precomputed || computePeakHoursIntelligence(scopedShifts);
    const badgeEl = document.getElementById('bestDayBadge');
    const daysWrap = document.getElementById('bestDaysChartWrap');
    const heatGrid = document.getElementById('peakHoursHeatmapGrid');

    if (badgeEl) {
        if (intel.bestDay && intel.bestDay.rate > 0) {
            badgeEl.textContent = `Top Day: ${intel.bestDay.label} ($${intel.bestDay.rate.toFixed(2)}/hr)`;
        } else {
            badgeEl.textContent = 'Top Day: --';
        }
    }

    if (daysWrap) {
        const hasAnyDay = intel.days.some(d => d.shifts > 0);
        if (!hasAnyDay) {
            daysWrap.innerHTML = `<div class="peak-empty-state">Log shifts with start timestamps to unlock Best Days ranking.</div>`;
        } else {
            const maxRate = Math.max(...intel.days.map(d => d.rate), 1);
            daysWrap.innerHTML = intel.days.map(d => {
                const pct = d.rate > 0 ? Math.max(8, Math.round((d.rate / maxRate) * 100)) : 0;
                const isBest = intel.bestDay && intel.bestDay.label === d.label && d.rate > 0;
                return `
                    <div class="peak-day-row ${isBest ? 'is-best' : ''}">
                        <span class="peak-day-label">${escapeHtml(d.label)}</span>
                        <div class="peak-day-bar-track">
                            <div class="peak-day-bar-fill" style="width:${pct}%;"></div>
                        </div>
                        <span class="peak-day-rate">${d.rate > 0 ? `$${d.rate.toFixed(2)}/hr` : '--'}</span>
                        <span class="peak-day-meta">${d.shifts} sh • ${fmtCompactMoney(d.earnings)}</span>
                    </div>
                `;
            }).join('');
        }
    }

    if (heatGrid) {
        const hasAnyWin = intel.windows.some(w => w.shifts > 0);
        if (!hasAnyWin) {
            heatGrid.innerHTML = `<div class="peak-empty-state">Log shifts across different times of day to build your Peak Hours Heatmap.</div>`;
        } else {
            const rates = intel.windows.filter(w => w.rate > 0).map(w => w.rate);
            const maxR = Math.max(...rates, 1);
            const minR = Math.min(...rates, 0);
            heatGrid.innerHTML = intel.windows.map(w => {
                const norm = (w.rate > 0 && maxR > minR) ? ((w.rate - minR) / (maxR - minR)) : (w.rate > 0 ? 1 : 0);
                let heatCls = 'heat-cold';
                if (w.rate <= 0) heatCls = 'heat-empty';
                else if (norm >= 0.75) heatCls = 'heat-hot';
                else if (norm >= 0.4) heatCls = 'heat-warm';
                return `
                    <div class="peak-heat-tile ${heatCls}">
                        <div class="pht-top">
                            <span class="pht-icon">${w.icon}</span>
                            <span class="pht-name">${escapeHtml(w.label)}</span>
                        </div>
                        <div class="pht-range">${escapeHtml(w.range)}</div>
                        <div class="pht-rate">${w.rate > 0 ? `$${w.rate.toFixed(2)}/hr` : '--'}</div>
                        <div class="pht-sub">${w.shifts} shift${w.shifts === 1 ? '' : 's'} • ${fmtCompactMoney(w.earnings)}</div>
                    </div>
                `;
            }).join('');
        }
    }
}

/* ==========================================================================
   v7.0.0 — 1-CLICK CPA EXPORTS (CSV FORMULA-SAFE + PRINTABLE SUMMARY)
   ========================================================================== */
function csvSafeCell(val) {
    let s = String(val === undefined || val === null ? '' : val);
    if (/^[=+\-@\t\r]/.test(s)) {
        s = "'" + s;
    }
    if (/[",\r\n]/.test(s)) {
        return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
}

function exportCpaCsv() {
    const { shifts, gas, expenses } = getScopedVaultData();
    const totalEarnings = shifts.reduce((s, r) => s + (Number(r.total) || 0), 0);
    const totalGas = gas.reduce((s, r) => s + (Number(r.total) || 0), 0);
    const totalMiles = shifts.reduce((s, r) => s + (Number(r.miles) || 0), 0);
    const fin = lastFinancialSummary || computeFinancialSummary({ totalEarnings, totalGas, totalMiles, shifts, year: currentVaultYear });

    const lines = [];
    const pushRow = (arr) => lines.push(arr.map(csvSafeCell).join(','));

    pushRow(['DASHER TRACKER HQ - CPA TAX & MILEAGE REPORT']);
    pushRow(['Tax Scope', currentVaultYear === 'all' ? 'All-Time' : String(currentVaultYear), 'Generated', new Date().toISOString()]);
    pushRow([]);

    pushRow(['SCHEDULE C SUMMARY', 'Amount ($)']);
    pushRow(['Gross Delivery Income', fin.totalEarnings.toFixed(2)]);
    pushRow(['IRS Standard Mileage Deduction', fin.irsDeduction.toFixed(2)]);
    pushRow(['Deductible Gear & Supplies', fin.gearTotal.toFixed(2)]);
    pushRow(['Schedule C Net Profit', fin.scheduleCNet.toFixed(2)]);
    pushRow(['Estimated Self-Employment Tax (15.3% x 92.35%)', fin.seTax.toFixed(2)]);
    pushRow(['Estimated Federal Income Tax (10% Baseline)', fin.estIncomeTax.toFixed(2)]);
    pushRow(['Total Estimated Tax Reserve', fin.estTaxReserve.toFixed(2)]);
    pushRow(['Estimated Quarterly 1040-ES Share (x4)', (fin.estTaxReserve / 4).toFixed(2)]);
    pushRow(['Actual Gas Spent', fin.totalGas.toFixed(2)]);
    pushRow(['Vehicle Maintenance & Repairs', fin.maintTotal.toFixed(2)]);
    pushRow(['True Net Keep', fin.trueNetKeep.toFixed(2)]);
    pushRow([]);

    pushRow(['BUSINESS MILEAGE & SHIFT LOG']);
    pushRow(['Start', 'End', 'Year', 'Month', 'Active Hours', 'Dash Hours', 'Miles', 'IRS Rate', 'IRS Write-Off', 'Deliveries', 'Base Pay', 'In-App Tips', 'Off-App Tips', 'Misc Pay', 'Gross Total', 'Notes']);
    shifts.forEach(s => {
        const rate = getIrsMileageRate(s.year || 2026);
        const miles = Number(s.miles || 0);
        pushRow([
            s.start || '', s.end || '', s.year || '', s.month || '',
            s.activeHours || '', s.hours || '', miles.toFixed(2), rate.toFixed(3),
            (miles * rate).toFixed(2), Number(s.deliveries || 0),
            Number(s.basePay || 0).toFixed(2), Number(s.tips || 0).toFixed(2),
            Number(s.cashTips || 0).toFixed(2), Number(s.miscAmount || 0).toFixed(2),
            Number(s.total || 0).toFixed(2), s.miscNote || ''
        ]);
    });
    pushRow([]);

    pushRow(['GAS FILL-UPS LOG']);
    pushRow(['Date', 'Year', 'Month', 'Station', 'Price/Gal', 'Gallons', 'Total Cost']);
    gas.forEach(g => {
        pushRow([
            g.date || '', g.year || '', g.month || '', g.station || '',
            Number(g.price || 0).toFixed(3), Number(g.gallons || 0).toFixed(3), Number(g.total || 0).toFixed(2)
        ]);
    });
    pushRow([]);

    pushRow(['ITEMIZED GEAR & VEHICLE MAINTENANCE EXPENSES']);
    pushRow(['Category', 'Item Name', 'Description', 'Cost']);
    expenses.forEach(ex => {
        pushRow([ex.category || 'Gear', ex.name || '', ex.desc || '', Number(ex.cost || 0).toFixed(2)]);
    });

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DasherTracker_CPA_Report_${currentVaultYear}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, 100);
    showHqToast(`Downloaded DasherTracker_CPA_Report_${currentVaultYear}.csv`);
}

function openPrintableCpaReport() {
    const { shifts, gas, expenses } = getScopedVaultData();
    const fin = lastFinancialSummary || computeFinancialSummary({
        totalEarnings: shifts.reduce((s, r) => s + (Number(r.total) || 0), 0),
        totalGas: gas.reduce((s, r) => s + (Number(r.total) || 0), 0),
        totalMiles: shifts.reduce((s, r) => s + (Number(r.miles) || 0), 0),
        shifts,
        year: currentVaultYear
    });

    const scopeLabel = currentVaultYear === 'all' ? 'All-Time Multi-Year' : `Tax Year ${currentVaultYear}`;
    const qShare = fin.estTaxReserve / 4;
    const totalGallons = gas.reduce((s, g) => s + (Number(g.gallons) || 0), 0);
    const avgMpg = totalGallons > 0 && fin.totalMiles > 0 ? (fin.totalMiles / totalGallons).toFixed(1) : '--';

    const expRowsHtml = expenses.length > 0
        ? expenses.map(ex => `<tr><td>${escapeHtml(ex.category || 'Gear')}</td><td>${escapeHtml(ex.name || '')}</td><td>${escapeHtml(ex.desc || '')}</td><td class="num">${fmtMoneyVal(ex.cost)}</td></tr>`).join('')
        : '<tr><td colspan="4">No itemized expenses logged.</td></tr>';

    const monthRowsHtml = lastRenderedMonthlyRows
        .filter(r => (r.totalPayNum || 0) > 0 || (r.gasNum || 0) > 0 || (r.deliveries || 0) > 0)
        .map(r => `<tr><td>${escapeHtml(r.month)}</td><td class="num">${escapeHtml(r.miles)} mi</td><td class="num">${Number(r.deliveries || 0)}</td><td class="num">${escapeHtml(r.totalPay)}</td><td class="num">${escapeHtml(r.gas)}</td><td class="num">${escapeHtml(r.taxes)}</td></tr>`)
        .join('') || '<tr><td colspan="6">No monthly rows in scope.</td></tr>';

    const win = window.open('', '_blank', 'width=920,height=760');
    if (!win) {
        showHqToast('Popup blocked — please allow popups to view the printable CPA report.', true);
        return;
    }

    win.document.open();
    win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Dasher Tracker HQ — CPA Tax Summary (${escapeHtml(scopeLabel)})</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #fff; margin: 28px; line-height: 1.45; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; }
  h1 { margin: 0 0 4px; font-size: 22px; }
  .sub { color: #475569; font-size: 13px; }
  .print-btn { background: #0f172a; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 600; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
  .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
  .card .lbl { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
  .card .val { font-size: 20px; font-weight: 800; margin-top: 4px; }
  h2 { font-size: 15px; margin: 20px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 14px; }
  th, td { border: 1px solid #e2e8f0; padding: 7px 9px; text-align: left; }
  th { background: #f8fafc; font-weight: 700; }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  @media print { .print-btn { display: none; } body { margin: 12px; } }
</style>
</head>
<body>
  <div class="head">
    <div>
      <h1>Dasher Tracker HQ — CPA Tax Summary</h1>
      <div class="sub">${escapeHtml(scopeLabel)} • Generated ${escapeHtml(new Date().toLocaleDateString())} • ${shifts.length} Logged Shifts • ${Math.round(fin.totalMiles).toLocaleString()} Business Miles</div>
    </div>
    <button class="print-btn" onclick="window.print()">🖨️ Print / Save PDF</button>
  </div>

  <div class="grid">
    <div class="card"><div class="lbl">Gross Income</div><div class="val">${escapeHtml(fmtMoneyVal(fin.totalEarnings))}</div></div>
    <div class="card"><div class="lbl">IRS Mileage Write-Off</div><div class="val">${escapeHtml(fmtMoneyVal(fin.irsDeduction))}</div></div>
    <div class="card"><div class="lbl">Schedule C Net Profit</div><div class="val">${escapeHtml(fmtMoneyVal(fin.scheduleCNet))}</div></div>
    <div class="card"><div class="lbl">Est. Tax Reserve (SE+Inc)</div><div class="val">${escapeHtml(fmtMoneyVal(fin.estTaxReserve))}</div></div>
    <div class="card"><div class="lbl">Quarterly 1040-ES (x4)</div><div class="val">${escapeHtml(fmtMoneyVal(qShare))}</div></div>
    <div class="card"><div class="lbl">True Net Keep</div><div class="val">${escapeHtml(fmtMoneyVal(fin.trueNetKeep))}</div></div>
  </div>

  <h2>Vehicle &amp; Fuel Summary</h2>
  <table>
    <tr><th>Business Miles</th><th>IRS Mileage Deduction</th><th>Actual Gas + Maintenance</th><th>Total Gallons</th><th>Average MPG</th></tr>
    <tr>
      <td class="num">${escapeHtml(Math.round(fin.totalMiles).toLocaleString())} mi</td>
      <td class="num">${escapeHtml(fmtMoneyVal(fin.irsDeduction))}</td>
      <td class="num">${escapeHtml(fmtMoneyVal(fin.actualVehicleExpense))}</td>
      <td class="num">${escapeHtml(totalGallons.toFixed(2))} gal</td>
      <td class="num">${escapeHtml(String(avgMpg))}</td>
    </tr>
  </table>

  <h2>Monthly Breakdown</h2>
  <table>
    <tr><th>Month</th><th class="num">Miles</th><th class="num">Deliveries</th><th class="num">Gross Pay</th><th class="num">Gas</th><th class="num">Est. Tax</th></tr>
    ${monthRowsHtml}
  </table>

  <h2>Itemized Gear &amp; Vehicle Maintenance Expenses</h2>
  <table>
    <tr><th>Category</th><th>Item</th><th>Description</th><th class="num">Cost</th></tr>
    ${expRowsHtml}
  </table>
</body>
</html>`);
    win.document.close();
}

/* ==========================================================================
   v7.0.0 — FULL ADMIN CRUD UI, QUICK EDIT MODAL & DELEGATED EVENT HANDLERS
   ========================================================================== */
let quickCrudState = null;

function initDelegatedCrudHandlers() {
    document.addEventListener('click', (evt) => {
        const actionEl = evt.target && evt.target.closest ? evt.target.closest('[data-action]') : null;
        if (!actionEl) return;
        const action = actionEl.getAttribute('data-action');
        if (action === 'toggle-month') {
            if (evt.target.closest('button, input, a')) return;
            toggleMonthDrilldown(actionEl.getAttribute('data-month') || '');
        } else if (action === 'merge-shifts') {
            evt.stopPropagation();
            openMergeShiftsModal(actionEl.getAttribute('data-month') || '');
        } else if (action === 'edit-shift') {
            evt.stopPropagation();
            openEditShiftModal(actionEl.getAttribute('data-shift-id') || '', actionEl.getAttribute('data-shift-start') || '');
        } else if (action === 'delete-shift') {
            evt.stopPropagation();
            confirmDeleteShift(actionEl.getAttribute('data-shift-id') || '', actionEl.getAttribute('data-shift-start') || '');
        } else if (action === 'edit-gas') {
            evt.stopPropagation();
            openEditGasModal(parseInt(actionEl.getAttribute('data-gas-idx') || '-1', 10));
        } else if (action === 'delete-gas') {
            evt.stopPropagation();
            confirmDeleteGas(parseInt(actionEl.getAttribute('data-gas-idx') || '-1', 10));
        } else if (action === 'edit-expense') {
            evt.stopPropagation();
            openEditExpenseModal(parseInt(actionEl.getAttribute('data-exp-idx') || '-1', 10));
        } else if (action === 'delete-expense') {
            evt.stopPropagation();
            confirmDeleteExpense(parseInt(actionEl.getAttribute('data-exp-idx') || '-1', 10));
        }
    });

    document.addEventListener('change', (evt) => {
        const t = evt.target;
        if (t && t.classList && t.classList.contains('shift-merge-chk')) {
            onShiftMergeCheckboxChange(t.getAttribute('data-month') || '', t);
        }
    });
}

async function confirmDeleteShift(shiftId, startStr) {
    if (!isAdminUiUnlocked()) {
        showHqToast('Please unlock Admin Access with your Google Account to delete shifts.', true);
        return openAdminAuthModal();
    }
    const allShifts = Array.isArray(liveVaultData.shifts) ? liveVaultData.shifts : [];
    const idx = allShifts.findIndex(s =>
        (shiftId && s.id && String(s.id).trim() === String(shiftId).trim()) ||
        (startStr && s.start && String(s.start).trim() === String(startStr).trim())
    );
    if (idx === -1) {
        showHqToast('Shift record not found in Vault.', true);
        return;
    }
    const shift = allShifts[idx];
    const ok = window.confirm(`Delete shift on ${shift.start || 'unknown date'} ($${Number(shift.total || 0).toFixed(2)}, ${Number(shift.deliveries || 0)} orders)? This cannot be undone.`);
    if (!ok) return;

    try {
        const json = await postApiMutation('deleteShift', {
            id: shift.id || '',
            oldStart: shift.start || '',
            year: String(shift.year || 2026),
            month: shift.month || ''
        });
        if (!json) return;
        if (json.success) {
            liveVaultData.shifts.splice(idx, 1);
            if (isValidLifetimeValue(json.updatedLifetime)) {
                if (!liveVaultData.ratings) liveVaultData.ratings = {};
                liveVaultData.ratings.lifetime = Number(json.updatedLifetime);
                latestRatingsState.lifetime = Number(json.updatedLifetime);
            }
            syncVaultToLocalAndFirebase();
            processData(cachedRawCsvData || []);
            showHqToast('Shift deleted from Vault.');
        } else {
            showHqToast(json.error || 'Failed to delete shift.', true);
        }
    } catch (e) {
        showHqToast('Network error while deleting shift.', true);
    }
}

function parseGasDateToIso(raw) {
    const s = String(raw || '').trim();
    const ymd = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (ymd) return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
    const mdy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (mdy) return `${mdy[3]}-${mdy[1].padStart(2, '0')}-${mdy[2].padStart(2, '0')}`;
    const iso = displayDateToIso(s);
    if (iso) return iso;
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
        const pad = n => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }
    return todayIsoDate();
}

function openEditGasModal(gasIdx) {
    if (!isAdminUiUnlocked()) {
        showHqToast('Please unlock Admin Access with your Google Account to edit gas logs.', true);
        return openAdminAuthModal();
    }
    const gasList = Array.isArray(liveVaultData.gas) ? liveVaultData.gas : [];
    const item = gasList[gasIdx];
    if (!item) {
        showHqToast('Gas record not found in Vault.', true);
        return;
    }
    openQuickCrudModal('gas', item, gasIdx);
}

async function confirmDeleteGas(gasIdx) {
    if (!isAdminUiUnlocked()) {
        showHqToast('Please unlock Admin Access with your Google Account to delete gas logs.', true);
        return openAdminAuthModal();
    }
    const gasList = Array.isArray(liveVaultData.gas) ? liveVaultData.gas : [];
    const g = gasList[gasIdx];
    if (!g) {
        showHqToast('Gas record not found in Vault.', true);
        return;
    }
    const ok = window.confirm(`Delete gas fill-up at ${g.station || 'station'} on ${g.date || ''} ($${Number(g.total || 0).toFixed(2)})?`);
    if (!ok) return;

    try {
        const json = await postApiMutation('deleteGas', {
            id: g.id || '',
            oldDate: g.date || '',
            oldStation: g.station || '',
            oldTotal: String(g.total || 0),
            year: String(g.year || 2026),
            month: g.month || ''
        });
        if (!json) return;
        if (json.success) {
            liveVaultData.gas.splice(gasIdx, 1);
            syncVaultToLocalAndFirebase();
            processData(cachedRawCsvData || []);
            showHqToast('Gas fill-up deleted from Vault.');
        } else {
            showHqToast(json.error || 'Failed to delete gas record.', true);
        }
    } catch (e) {
        showHqToast('Network error while deleting gas record.', true);
    }
}

function openEditExpenseModal(expIdx) {
    if (!isAdminUiUnlocked()) {
        showHqToast('Please unlock Admin Access with your Google Account to edit expenses.', true);
        return openAdminAuthModal();
    }
    const list = Array.isArray(liveExpensesData) ? liveExpensesData : [];
    const item = list[expIdx];
    if (!item) {
        showHqToast('Expense record not found.', true);
        return;
    }
    openQuickCrudModal('expense', item, expIdx);
}

async function confirmDeleteExpense(expIdx) {
    if (!isAdminUiUnlocked()) {
        showHqToast('Please unlock Admin Access with your Google Account to delete expenses.', true);
        return openAdminAuthModal();
    }
    const list = Array.isArray(liveExpensesData) ? liveExpensesData : [];
    const item = list[expIdx];
    if (!item) {
        showHqToast('Expense record not found.', true);
        return;
    }
    const ok = window.confirm(`Delete expense "${item.name || 'Expense'}" ($${Number(item.cost || 0).toFixed(2)})?`);
    if (!ok) return;

    try {
        const json = await postApiMutation('deleteExpense', {
            rowIndex: item.rowIndex || '',
            id: item.id || '',
            oldName: item.name || '',
            oldCost: String(item.cost || 0)
        });
        if (!json) return;
        if (json.success) {
            liveExpensesData.splice(expIdx, 1);
            // Adjust cached rowIndex for items below deleted row
            if (item.rowIndex) {
                const delRow = Number(item.rowIndex);
                liveExpensesData.forEach(ex => {
                    if (Number(ex.rowIndex) > delRow) {
                        ex.rowIndex = Number(ex.rowIndex) - 1;
                        ex.id = `EXP-${ex.rowIndex}`;
                    }
                });
            }
            liveVaultData.expenses = liveExpensesData;
            try { localStorage.setItem('dasher_live_expenses_cache', JSON.stringify(liveExpensesData)); } catch (e) {}
            syncVaultToLocalAndFirebase();
            processData(cachedRawCsvData || []);
            showHqToast('Expense deleted from Vault.');
        } else {
            showHqToast(json.error || 'Failed to delete expense.', true);
        }
    } catch (e) {
        showHqToast('Network error while deleting expense.', true);
    }
}

function openQuickCrudModal(type, item, idx) {
    if (!isAdminUiUnlocked()) {
        openAdminAuthModal();
        return;
    }
    quickCrudState = { type, item: { ...item }, idx };
    const overlay = document.getElementById('quickCrudModalOverlay');
    const titleEl = document.getElementById('quickCrudTitle');
    const bodyEl = document.getElementById('quickCrudBody');
    const saveBtn = document.getElementById('quickCrudSaveBtn');
    if (!overlay || !bodyEl) return;

    if (type === 'gas') {
        if (titleEl) titleEl.textContent = '⛽ Edit Gas Fill-Up';
        if (saveBtn) saveBtn.textContent = '💾 Save Gas Changes';
        const isoDate = parseGasDateToIso(item.date);
        bodyEl.innerHTML = `
            <div class="hq-form-grid-2">
                <div class="hq-field-group">
                    <label for="qcGasDate">Fill-Up Date</label>
                    <input type="date" id="qcGasDate" class="hq-input" value="${escapeHtml(isoDate)}" required>
                </div>
                <div class="hq-field-group">
                    <label for="qcGasStation">Station / Where</label>
                    <input type="text" id="qcGasStation" class="hq-input" value="${escapeHtml(item.station || '')}" required>
                </div>
            </div>
            <div class="hq-form-grid-3">
                <div class="hq-field-group">
                    <label for="qcGasPrice">Price / Gal ($)</label>
                    <input type="number" step="0.001" min="0" id="qcGasPrice" class="hq-input" value="${Number(item.price || 0).toFixed(3)}" required>
                </div>
                <div class="hq-field-group">
                    <label for="qcGasGallons">Gallons (#)</label>
                    <input type="number" step="0.001" min="0" id="qcGasGallons" class="hq-input" value="${Number(item.gallons || 0).toFixed(3)}" required>
                </div>
                <div class="hq-field-group">
                    <label for="qcGasTotal">Total Cost ($)</label>
                    <input type="number" step="0.01" min="0" id="qcGasTotal" class="hq-input" value="${Number(item.total || 0).toFixed(2)}" required>
                </div>
            </div>
        `;
        const pEl = document.getElementById('qcGasPrice');
        const gEl = document.getElementById('qcGasGallons');
        const tEl = document.getElementById('qcGasTotal');
        const autoCalcGas = () => {
            const p = parseFloat(pEl.value) || 0;
            const g = parseFloat(gEl.value) || 0;
            if (p > 0 && g > 0) tEl.value = (p * g).toFixed(2);
        };
        if (pEl && gEl && tEl) {
            pEl.addEventListener('input', autoCalcGas);
            gEl.addEventListener('input', autoCalcGas);
        }
    } else if (type === 'expense') {
        if (titleEl) titleEl.textContent = '🎒 Edit Expense Item';
        if (saveBtn) saveBtn.textContent = '💾 Save Expense Changes';
        const isMaint = String(item.category || '').toLowerCase().includes('maint');
        bodyEl.innerHTML = `
            <div class="hq-form-grid-2">
                <div class="hq-field-group">
                    <label for="qcExpCategory">Category</label>
                    <select id="qcExpCategory" class="hq-select" required>
                        <option value="Gear" ${!isMaint ? 'selected' : ''}>🎒 Gear &amp; Supplies</option>
                        <option value="Vehicle Maintenance" ${isMaint ? 'selected' : ''}>🛞 Vehicle Maintenance</option>
                    </select>
                </div>
                <div class="hq-field-group">
                    <label for="qcExpCost">Cost ($)</label>
                    <input type="number" step="0.01" min="0" id="qcExpCost" class="hq-input" value="${Number(item.cost || 0).toFixed(2)}" required>
                </div>
            </div>
            <div class="hq-field-group">
                <label for="qcExpName">Item / Service Name</label>
                <input type="text" id="qcExpName" class="hq-input" value="${escapeHtml(item.name || '')}" required>
            </div>
            <div class="hq-field-group">
                <label for="qcExpDesc">Description / Notes</label>
                <input type="text" id="qcExpDesc" class="hq-input" value="${escapeHtml(item.desc || '')}">
            </div>
        `;
    }
    overlay.style.display = 'flex';
}

function closeQuickCrudModal() {
    quickCrudState = null;
    const overlay = document.getElementById('quickCrudModalOverlay');
    if (overlay) overlay.style.display = 'none';
}

async function submitQuickCrudModal(event) {
    if (event) event.preventDefault();
    if (!quickCrudState) return;
    if (!isAdminUiUnlocked()) {
        showHqToast('Please unlock Admin Access with your Google Account.', true);
        return openAdminAuthModal();
    }

    const saveBtn = document.getElementById('quickCrudSaveBtn');
    const prevLbl = saveBtn ? saveBtn.textContent : '💾 Save';
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '⏳ Saving...'; }

    try {
        if (quickCrudState.type === 'gas') {
            const oldG = quickCrudState.item;
            const dateVal = (document.getElementById('qcGasDate') || {}).value || '';
            const stationVal = ((document.getElementById('qcGasStation') || {}).value || '').trim();
            const priceVal = parseFloat((document.getElementById('qcGasPrice') || {}).value) || 0;
            const gallonsVal = parseFloat((document.getElementById('qcGasGallons') || {}).value) || 0;
            const totalVal = parseFloat((document.getElementById('qcGasTotal') || {}).value) || 0;

            if (!stationVal || !(totalVal > 0 || gallonsVal > 0)) {
                showHqToast('Station and total or gallons are required.', true);
                return;
            }

            const dObj = new Date(`${dateVal}T12:00:00`);
            const yr = !isNaN(dObj.getTime()) ? dObj.getFullYear() : (oldG.year || 2026);
            const mo = !isNaN(dObj.getTime()) ? (MONTH_ORDER[dObj.getMonth()] || oldG.month || 'January') : (oldG.month || 'January');

            const json = await postApiMutation('editGas', {
                id: oldG.id || '',
                oldDate: oldG.date || '',
                oldStation: oldG.station || '',
                oldTotal: String(oldG.total || 0),
                date: dateVal,
                station: stationVal,
                price: String(priceVal),
                gallons: String(gallonsVal),
                total: String(totalVal),
                year: String(yr),
                month: mo
            });
            if (!json) return;

            if (json.success && json.gas) {
                liveVaultData.gas[quickCrudState.idx] = { ...oldG, ...json.gas };
                syncVaultToLocalAndFirebase();
                processData(cachedRawCsvData || []);
                closeQuickCrudModal();
                showHqToast('Gas fill-up updated!');
            } else {
                showHqToast(json.error || 'Failed to update gas fill-up.', true);
            }
        } else if (quickCrudState.type === 'expense') {
            const oldEx = quickCrudState.item;
            const categoryVal = (document.getElementById('qcExpCategory') || {}).value || 'Gear';
            const nameVal = ((document.getElementById('qcExpName') || {}).value || '').trim();
            const descVal = ((document.getElementById('qcExpDesc') || {}).value || '').trim();
            const costVal = parseFloat((document.getElementById('qcExpCost') || {}).value);

            if (!nameVal || isNaN(costVal) || costVal < 0) {
                showHqToast('Valid item name and non-negative cost are required.', true);
                return;
            }

            const json = await postApiMutation('editExpense', {
                rowIndex: oldEx.rowIndex || '',
                id: oldEx.id || '',
                oldName: oldEx.name || '',
                oldCost: String(oldEx.cost || 0),
                name: nameVal,
                category: categoryVal,
                desc: descVal,
                cost: String(costVal)
            });
            if (!json) return;

            if (json.success && json.item) {
                liveExpensesData[quickCrudState.idx] = { ...oldEx, ...json.item };
                liveVaultData.expenses = liveExpensesData;
                try { localStorage.setItem('dasher_live_expenses_cache', JSON.stringify(liveExpensesData)); } catch (e) {}
                syncVaultToLocalAndFirebase();
                processData(cachedRawCsvData || []);
                closeQuickCrudModal();
                showHqToast('Expense updated!');
            } else {
                showHqToast(json.error || 'Failed to update expense.', true);
            }
        }
    } catch (e) {
        showHqToast('Network error while saving changes.', true);
    } finally {
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = prevLbl; }
    }
}

/* ==========================================================================
   v7.2.0 — WEEKLY & MONTHLY GOAL PACE SYSTEM
   ========================================================================== */
const DEFAULT_DASHER_GOALS = {
    weeklyTarget: 600,
    monthlyTarget: 2400,
    defaultMetric: 'net',
    plannedDaysPerWeek: 5,
    weekStartDay: 1,
    updatedAt: 0
};

let dasherGoalsState = { ...DEFAULT_DASHER_GOALS };
let activeGoalMetricMode = 'net';
let goalModalDraftMetric = 'net';

function normalizeGoalsObj(raw) {
    const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    const w = Number(src.weeklyTarget);
    const m = Number(src.monthlyTarget);
    const d = parseInt(src.plannedDaysPerWeek, 10);
    const metric = String(src.defaultMetric || 'net').toLowerCase() === 'gross' ? 'gross' : 'net';
    const upd = Number(src.updatedAt);
    return {
        weeklyTarget: (isFinite(w) && w >= 0 && w <= 100000) ? Math.round(w * 100) / 100 : DEFAULT_DASHER_GOALS.weeklyTarget,
        monthlyTarget: (isFinite(m) && m >= 0 && m <= 500000) ? Math.round(m * 100) / 100 : DEFAULT_DASHER_GOALS.monthlyTarget,
        defaultMetric: metric,
        plannedDaysPerWeek: (isFinite(d) && d >= 1 && d <= 7) ? d : DEFAULT_DASHER_GOALS.plannedDaysPerWeek,
        weekStartDay: 1,
        updatedAt: (isFinite(upd) && upd > 0) ? upd : 0
    };
}

function initGoalsState() {
    try {
        const cached = localStorage.getItem(GOALS_CACHE_KEY);
        if (cached) {
            dasherGoalsState = normalizeGoalsObj(JSON.parse(cached));
        }
    } catch (e) {}

    try {
        const savedMetric = localStorage.getItem(GOALS_METRIC_KEY);
        if (savedMetric === 'net' || savedMetric === 'gross') {
            activeGoalMetricMode = savedMetric;
        } else {
            activeGoalMetricMode = dasherGoalsState.defaultMetric || 'net';
        }
    } catch (e) {
        activeGoalMetricMode = dasherGoalsState.defaultMetric || 'net';
    }

    syncGoalMetricToggleButtons();
    renderGoalPaceTracker();

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const modal = document.getElementById('editGoalsModal');
            if (modal && modal.style.display !== 'none') {
                closeEditGoalsModal();
            }
        }
    });
}

function applyGoalsFromServer(serverGoals) {
    const normalized = normalizeGoalsObj(serverGoals);
    dasherGoalsState = normalized;
    try {
        localStorage.setItem(GOALS_CACHE_KEY, JSON.stringify(normalized));
    } catch (e) {}
    // Respect local manual override if set; otherwise adopt server default
    try {
        const localOverride = localStorage.getItem(GOALS_METRIC_KEY);
        if (localOverride !== 'net' && localOverride !== 'gross') {
            activeGoalMetricMode = normalized.defaultMetric;
        }
    } catch (e) {}
    syncGoalMetricToggleButtons();
    renderGoalPaceTracker();
    if (lastRenderedMonthlyRows.length > 0) renderTable(lastRenderedMonthlyRows);
}

async function fetchGoalsFallback() {
    try {
        const res = await fetch(`${API_BASE_URL}?action=getGoals&_t=${Date.now()}`);
        const json = await res.json();
        if (json && json.success && json.goals) {
            applyGoalsFromServer(json.goals);
        }
    } catch (e) {}
}

function syncGoalMetricToggleButtons() {
    const netBtn = document.getElementById('goalMetricToggleNet');
    const grossBtn = document.getElementById('goalMetricToggleGross');
    if (netBtn) netBtn.classList.toggle('active', activeGoalMetricMode === 'net');
    if (grossBtn) grossBtn.classList.toggle('active', activeGoalMetricMode === 'gross');
}

function setGoalMetricMode(mode) {
    const clean = mode === 'gross' ? 'gross' : 'net';
    activeGoalMetricMode = clean;
    try { localStorage.setItem(GOALS_METRIC_KEY, clean); } catch (e) {}
    syncGoalMetricToggleButtons();
    renderGoalPaceTracker();
    if (lastRenderedMonthlyRows.length > 0) {
        renderTable(lastRenderedMonthlyRows);
    }
    updateLiveShiftGoalTicker();
}

function getMondayStart(dateObj) {
    const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 0, 0, 0, 0);
    const jsDay = d.getDay(); // 0=Sun..6=Sat
    const diff = (jsDay + 6) % 7; // Mon=0..Sun=6
    d.setDate(d.getDate() - diff);
    return d;
}

function formatShortMonthDay(d) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function parseGasDateObjSafe(raw) {
    if (!raw) return null;
    const s = String(raw).trim();
    const ymd = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (ymd) {
        const d = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]), 12, 0, 0, 0);
        return isNaN(d.getTime()) ? null : d;
    }
    const mdy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (mdy) {
        const d = new Date(Number(mdy[3]), Number(mdy[1]) - 1, Number(mdy[2]), 12, 0, 0, 0);
        return isNaN(d.getTime()) ? null : d;
    }
    const fallback = new Date(s);
    return isNaN(fallback.getTime()) ? null : fallback;
}

function computeGoalEarningsForRange(startMs, endMs, metricMode) {
    const allShifts = Array.isArray(liveVaultData && liveVaultData.shifts) ? liveVaultData.shifts : [];
    const allGas = Array.isArray(liveVaultData && liveVaultData.gas) ? liveVaultData.gas : [];

    const rangeShifts = allShifts.filter(s => {
        const dt = parseShiftStartDateObj(s.start);
        if (!dt) return false;
        const t = dt.getTime();
        return t >= startMs && t <= endMs;
    });

    const totalEarnings = rangeShifts.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    const totalHours = rangeShifts.reduce((sum, s) => sum + (parseHoursToNumber(String(s.activeHours || '')) || parseHoursToNumber(String(s.hours || '')) || 0), 0);
    if (metricMode === 'gross') {
        return { earned: totalEarnings, shifts: rangeShifts, shiftCount: rangeShifts.length, totalEarnings, totalGas: 0, totalMiles: 0, estTaxReserve: 0, totalHours };
    }

    const rangeGas = allGas.filter(g => {
        const dt = parseGasDateObjSafe(g.date);
        if (!dt) return false;
        const t = dt.getTime();
        return t >= startMs && t <= endMs;
    });

    const totalGas = rangeGas.reduce((sum, g) => sum + (Number(g.total) || 0), 0);
    const totalMiles = rangeShifts.reduce((sum, s) => sum + (Number(s.miles) || 0), 0);
    const refYear = new Date(startMs).getFullYear();
    const fin = computeFinancialSummary({
        totalEarnings,
        totalGas,
        totalMiles,
        shifts: rangeShifts,
        year: refYear,
        includeExpenses: false
    });
    return { earned: fin.trueNetKeep, shifts: rangeShifts, shiftCount: rangeShifts.length, totalEarnings, totalGas, totalMiles, estTaxReserve: fin.estTaxReserve, totalHours };
}

function computeRollingHourlyRate(metricMode) {
    const allShifts = Array.isArray(liveVaultData && liveVaultData.shifts) ? liveVaultData.shifts : [];
    if (allShifts.length === 0) return 0;

    const dated = allShifts
        .map(s => ({ shift: s, dt: parseShiftStartDateObj(s.start) }))
        .filter(x => x.dt)
        .sort((a, b) => b.dt.getTime() - a.dt.getTime());

    const sample = (dated.length > 0 ? dated.slice(0, 14).map(x => x.shift) : allShifts.slice(-14));
    let totalHrs = 0;
    let totalGross = 0;
    let totalMiles = 0;

    sample.forEach(s => {
        const hrs = parseHoursToNumber(String(s.activeHours || '')) || parseHoursToNumber(String(s.hours || ''));
        if (hrs > 0) {
            totalHrs += hrs;
            totalGross += Number(s.total || 0);
            totalMiles += Number(s.miles || 0);
        }
    });

    if (totalHrs <= 0 || totalGross <= 0) return 0;
    if (metricMode === 'gross') return totalGross / totalHrs;

    // Match gas ratio across all shifts/gas when estimating net $/hr
    const allGas = Array.isArray(liveVaultData && liveVaultData.gas) ? liveVaultData.gas : [];
    const totalAllGross = allShifts.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    const totalAllGas = allGas.reduce((sum, g) => sum + (Number(g.total) || 0), 0);
    const gasRatio = totalAllGross > 0 ? (totalAllGas / totalAllGross) : 0;
    const estGas = totalGross * gasRatio;
    const fin = computeFinancialSummary({
        totalEarnings: totalGross,
        totalGas: estGas,
        totalMiles,
        shifts: sample,
        year: new Date().getFullYear(),
        includeExpenses: false
    });
    return fin.trueNetKeep / totalHrs;
}

function computeWeeklyGoalStreak(now, weeklyTarget, metricMode) {
    if (!weeklyTarget || weeklyTarget <= 0) return 0;
    const curMon = getMondayStart(now);
    let streak = 0;
    for (let i = 1; i <= 52; i++) {
        const wkStart = new Date(curMon.getFullYear(), curMon.getMonth(), curMon.getDate() - (i * 7), 0, 0, 0, 0);
        const wkEnd = new Date(wkStart.getFullYear(), wkStart.getMonth(), wkStart.getDate() + 6, 23, 59, 59, 999);
        const res = computeGoalEarningsForRange(wkStart.getTime(), wkEnd.getTime(), metricMode);
        if (res.earned >= weeklyTarget) {
            streak++;
        } else {
            break;
        }
    }
    return streak;
}

function formatGoalCurrency(val, decimals = 2) {
    const n = Number(val || 0);
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function updateGoalCardDom(prefix, cfg) {
    const titleEl = document.getElementById(`${prefix}Title`);
    const pillEl = document.getElementById(`${prefix}StatusPill`);
    const earnedEl = document.getElementById(`${prefix}Earned`);
    const targetEl = document.getElementById(`${prefix}Target`);
    const pctEl = document.getElementById(`${prefix}Pct`);
    const fillEl = document.getElementById(`${prefix}BarFill`);
    const tickEl = document.getElementById(`${prefix}PaceTick`);
    const remEl = document.getElementById(`${prefix}Remaining`);
    const needEl = document.getElementById(`${prefix}Need`);
    const hrsEl = document.getElementById(`${prefix}HoursLeft`);

    if (titleEl) titleEl.textContent = cfg.title;
    if (earnedEl) earnedEl.textContent = formatGoalCurrency(cfg.earned, 2);
    if (targetEl) targetEl.textContent = `/ ${formatGoalCurrency(cfg.target, 2)}`;

    const breakdownEl = document.getElementById(`${prefix}Breakdown`);
    if (breakdownEl) {
        const sc = Number(cfg.shiftCount || 0);
        const shiftLabel = sc === 1 ? '1 shift' : `${sc} shifts`;
        if (sc === 0) {
            breakdownEl.textContent = '0 shifts logged yet';
        } else if (cfg.metricMode === 'gross') {
            breakdownEl.textContent = `${shiftLabel} • ${Number(cfg.totalHours || 0).toFixed(1)} hrs on delivery`;
        } else {
            breakdownEl.textContent = `${shiftLabel} • Gross ${formatGoalCurrency(cfg.totalEarnings, 2)} − Gas ${formatGoalCurrency(cfg.totalGas, 2)} − Tax ${formatGoalCurrency(cfg.estTaxReserve, 2)}`;
        }
    }

    const pct = cfg.target > 0 ? (cfg.earned / cfg.target) * 100 : 0;
    if (pctEl) {
        pctEl.textContent = `${pct.toFixed(1)}%`;
        pctEl.className = 'goal-pct ' + (pct >= 100 ? 'emerald' : (cfg.tone === 'ahead' ? 'emerald' : (cfg.tone === 'behind' ? 'rose' : (prefix === 'goalMonth' ? 'cyan' : 'amber'))));
    }

    if (fillEl) {
        fillEl.style.width = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
    }
    if (tickEl) {
        const clampedPace = Math.max(2, Math.min(98, cfg.expectedPct));
        tickEl.style.left = `${clampedPace.toFixed(1)}%`;
        tickEl.title = `Expected pace through today: ${cfg.expectedPct.toFixed(0)}% (${formatGoalCurrency(cfg.expectedAmt, 0)})`;
    }

    if (pillEl) {
        pillEl.className = `goal-status-pill ${cfg.tone}`;
        pillEl.textContent = cfg.statusText;
    }

    const remaining = Math.max(0, cfg.target - cfg.earned);
    if (remEl) {
        if (cfg.target > 0 && cfg.earned >= cfg.target) {
            remEl.textContent = `+${formatGoalCurrency(cfg.earned - cfg.target, 0)} over`;
        } else {
            remEl.textContent = formatGoalCurrency(remaining, remaining % 1 === 0 ? 0 : 0);
        }
    }

    const needPerDay = remaining > 0 ? (remaining / Math.max(1, cfg.remainingDays)) : 0;
    if (needEl) {
        if (remaining <= 0 && cfg.target > 0) {
            needEl.textContent = 'Goal Met';
        } else {
            const needDec = needPerDay >= 100 ? 0 : 2;
            needEl.textContent = `${formatGoalCurrency(needPerDay, needDec)}/day`;
        }
    }

    if (hrsEl) {
        if (remaining <= 0 && cfg.target > 0) {
            hrsEl.textContent = 'Done!';
        } else if (cfg.rollingRate > 0) {
            const hrsLeft = remaining / cfg.rollingRate;
            hrsEl.textContent = `~${hrsLeft.toFixed(1)} hrs left`;
        } else {
            hrsEl.textContent = '—';
        }
    }
}

function getGoalPaceStatus(earned, target, expectedAmt) {
    const delta = earned - expectedAmt;
    const band = Math.max(10, target * 0.02);
    if (target > 0 && earned >= target) {
        const extra = Math.round(earned - target);
        return { tone: 'ahead', statusText: extra > 0 ? `Ahead +$${extra}` : 'Goal Met!' };
    }
    if (delta >= band) {
        return { tone: 'ahead', statusText: `Ahead +$${Math.round(delta)}` };
    }
    if (Math.abs(delta) < band) {
        return { tone: 'on-track', statusText: 'On Track' };
    }
    return { tone: 'behind', statusText: `Behind -$${Math.round(Math.abs(delta))}` };
}

function renderGoalPaceTracker() {
    const section = document.getElementById('goalPaceSection');
    if (!section) return;

    const now = new Date();
    const metric = activeGoalMetricMode;
    const weeklyTarget = Number(dasherGoalsState.weeklyTarget || 0);
    const monthlyTarget = Number(dasherGoalsState.monthlyTarget || 0);
    const rollingRate = computeRollingHourlyRate(metric);

    // Current Mon–Sun week
    const wkStart = getMondayStart(now);
    const wkEnd = new Date(wkStart.getFullYear(), wkStart.getMonth(), wkStart.getDate() + 6, 23, 59, 59, 999);
    const wkDayIdx = (now.getDay() + 6) % 7; // Mon=0..Sun=6
    const wkElapsedDays = wkDayIdx + 1;
    const wkRemainingDays = Math.max(1, 7 - wkElapsedDays);
    const wkExpectedPct = (wkElapsedDays / 7) * 100;
    const wkExpectedAmt = weeklyTarget * (wkElapsedDays / 7);
    const wkData = computeGoalEarningsForRange(wkStart.getTime(), wkEnd.getTime(), metric);
    const wkStatus = getGoalPaceStatus(wkData.earned, weeklyTarget, wkExpectedAmt);

    updateGoalCardDom('goalWeek', {
        title: `THIS WEEK (Mon ${formatShortMonthDay(wkStart)} – Sun ${formatShortMonthDay(wkEnd)})`,
        earned: wkData.earned,
        target: weeklyTarget,
        expectedPct: wkExpectedPct,
        expectedAmt: wkExpectedAmt,
        remainingDays: wkRemainingDays,
        rollingRate,
        tone: wkStatus.tone,
        statusText: wkStatus.statusText,
        metricMode: metric,
        shiftCount: wkData.shiftCount,
        totalEarnings: wkData.totalEarnings,
        totalGas: wkData.totalGas,
        estTaxReserve: wkData.estTaxReserve,
        totalHours: wkData.totalHours
    });

    // Current calendar month
    const moStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const moDaysTotal = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const moEnd = new Date(now.getFullYear(), now.getMonth(), moDaysTotal, 23, 59, 59, 999);
    const moElapsedDays = now.getDate();
    const moRemainingDays = Math.max(1, moDaysTotal - moElapsedDays);
    const moExpectedPct = (moElapsedDays / moDaysTotal) * 100;
    const moExpectedAmt = monthlyTarget * (moElapsedDays / moDaysTotal);
    const moData = computeGoalEarningsForRange(moStart.getTime(), moEnd.getTime(), metric);
    const moStatus = getGoalPaceStatus(moData.earned, monthlyTarget, moExpectedAmt);
    const moName = now.toLocaleDateString('en-US', { month: 'long' });

    updateGoalCardDom('goalMonth', {
        title: `THIS MONTH (${moName})`,
        earned: moData.earned,
        target: monthlyTarget,
        expectedPct: moExpectedPct,
        expectedAmt: moExpectedAmt,
        remainingDays: moRemainingDays,
        rollingRate,
        tone: moStatus.tone,
        statusText: moStatus.statusText,
        metricMode: metric,
        shiftCount: moData.shiftCount,
        totalEarnings: moData.totalEarnings,
        totalGas: moData.totalGas,
        estTaxReserve: moData.estTaxReserve,
        totalHours: moData.totalHours
    });

    const streak = computeWeeklyGoalStreak(now, weeklyTarget, metric);
    const streakEl = document.getElementById('goalStreakBadge');
    if (streakEl) {
        streakEl.textContent = `🔥 ${streak}-Wk Streak`;
    }

    syncGoalMetricToggleButtons();
    updateLiveShiftGoalTicker();
}

function updateLiveShiftGoalTicker() {
    const tickerEl = document.getElementById('liveShiftGoalTicker');
    if (!tickerEl) return;
    const weeklyTarget = Number(dasherGoalsState.weeklyTarget || 0);
    const cashTips = Number(liveShiftState && liveShiftState.cashTips || 0);
    const now = new Date();
    const wkStart = getMondayStart(now);
    const wkEnd = new Date(wkStart.getFullYear(), wkStart.getMonth(), wkStart.getDate() + 6, 23, 59, 59, 999);
    const wkData = computeGoalEarningsForRange(wkStart.getTime(), wkEnd.getTime(), activeGoalMetricMode);
    const projected = wkData.earned + cashTips;
    if (weeklyTarget > 0) {
        const pct = Math.min(999, (projected / weeklyTarget) * 100);
        const cashFmt = cashTips % 1 === 0 ? `$${cashTips}` : `$${cashTips.toFixed(2)}`;
        tickerEl.textContent = cashTips > 0
            ? `+${cashFmt} off-app • ${pct.toFixed(0)}% of Weekly Goal`
            : `${formatGoalCurrency(projected, 0)} / ${formatGoalCurrency(weeklyTarget, 0)} Weekly Goal`;
    } else {
        tickerEl.textContent = `+${formatGoalCurrency(cashTips, 2)} this shift`;
    }
}

function buildMonthlyGoalBadgeHtml(row) {
    const target = Number(dasherGoalsState && dasherGoalsState.monthlyTarget || 0);
    if (!row || target <= 0) return '';
    const earned = activeGoalMetricMode === 'gross'
        ? Number(row.totalPayNum || 0)
        : (row.netKeepNum !== undefined ? Number(row.netKeepNum) : Math.max(0, Number(row.totalPayNum || 0) - parseMoneyVal(row.taxes) - parseMoneyVal(row.gas)));
    if (earned <= 0) return '';
    const pct = Math.round((earned / target) * 100);
    const met = pct >= 100;
    const metricLabel = activeGoalMetricMode === 'gross' ? 'Gross' : 'Net';
    return `<span class="monthly-goal-badge ${met ? 'met' : 'short'}" title="${escapeHtml(metricLabel)} vs. $${target.toLocaleString('en-US')} monthly goal">${met ? '✅' : '⚠️'} ${pct}%</span>`;
}

function openEditGoalsModal() {
    const modal = document.getElementById('editGoalsModal');
    if (!modal) return;

    goalModalDraftMetric = dasherGoalsState.defaultMetric || 'net';
    const weeklyInput = document.getElementById('goalInputWeekly');
    const monthlyInput = document.getElementById('goalInputMonthly');
    const daysSelect = document.getElementById('goalInputPlannedDays');
    const syncPill = document.getElementById('goalSyncStatusPill');

    if (weeklyInput) weeklyInput.value = String(dasherGoalsState.weeklyTarget);
    if (monthlyInput) monthlyInput.value = String(dasherGoalsState.monthlyTarget);
    if (daysSelect) daysSelect.value = String(dasherGoalsState.plannedDaysPerWeek || 5);
    if (syncPill) {
        syncPill.textContent = isAdminUiUnlocked() ? '☁️ Cloud Synced' : '🔐 Sign in to sync';
    }

    setGoalModalDefaultMetric(goalModalDraftMetric);
    syncGoalPresetChips();
    modal.style.display = 'flex';
}

function closeEditGoalsModal() {
    const modal = document.getElementById('editGoalsModal');
    if (modal) modal.style.display = 'none';
}

function setGoalModalDefaultMetric(metric) {
    goalModalDraftMetric = metric === 'gross' ? 'gross' : 'net';
    const netBtn = document.getElementById('goalModalMetricNet');
    const grossBtn = document.getElementById('goalModalMetricGross');
    if (netBtn) netBtn.classList.toggle('active', goalModalDraftMetric === 'net');
    if (grossBtn) grossBtn.classList.toggle('active', goalModalDraftMetric === 'gross');
}

function applyGoalWeeklyPreset(amount) {
    const weeklyInput = document.getElementById('goalInputWeekly');
    if (weeklyInput) weeklyInput.value = String(amount);
    syncGoalPresetChips();
}

function applyGoalMonthlyPreset(amount) {
    const monthlyInput = document.getElementById('goalInputMonthly');
    if (monthlyInput) monthlyInput.value = String(amount);
    syncGoalPresetChips();
}

function autoFillMonthlyGoal() {
    const weeklyInput = document.getElementById('goalInputWeekly');
    const monthlyInput = document.getElementById('goalInputMonthly');
    const weeklyVal = parseFloat(weeklyInput && weeklyInput.value) || 0;
    const computed = Math.round(weeklyVal * 4.33);
    if (monthlyInput) monthlyInput.value = String(computed);
    syncGoalPresetChips();
}

function syncGoalPresetChips() {
    const wVal = parseFloat((document.getElementById('goalInputWeekly') || {}).value);
    const mVal = parseFloat((document.getElementById('goalInputMonthly') || {}).value);
    document.querySelectorAll('#goalWeeklyPresets .goal-preset-chip[data-weekly]').forEach(btn => {
        btn.classList.toggle('active', Number(btn.getAttribute('data-weekly')) === wVal);
    });
    document.querySelectorAll('#goalMonthlyPresets .goal-preset-chip[data-monthly]').forEach(btn => {
        btn.classList.toggle('active', Number(btn.getAttribute('data-monthly')) === mVal);
    });
}

async function submitEditGoals(event) {
    event.preventDefault();
    if (!isAdminUiUnlocked()) {
        showHqToast('Sign in with Google Admin to save cloud-synced goals.', true);
        openAdminAuthModal();
        return;
    }

    const weeklyVal = parseFloat((document.getElementById('goalInputWeekly') || {}).value);
    const monthlyVal = parseFloat((document.getElementById('goalInputMonthly') || {}).value);
    const daysVal = parseInt((document.getElementById('goalInputPlannedDays') || {}).value, 10);

    if (!isFinite(weeklyVal) || weeklyVal < 0 || weeklyVal > 100000) {
        showHqToast('Weekly goal must be between $0 and $100,000.', true);
        return;
    }
    if (!isFinite(monthlyVal) || monthlyVal < 0 || monthlyVal > 500000) {
        showHqToast('Monthly goal must be between $0 and $500,000.', true);
        return;
    }
    if (!isFinite(daysVal) || daysVal < 1 || daysVal > 7) {
        showHqToast('Planned dash days must be between 1 and 7.', true);
        return;
    }

    const payload = {
        weeklyTarget: Math.round(weeklyVal * 100) / 100,
        monthlyTarget: Math.round(monthlyVal * 100) / 100,
        defaultMetric: goalModalDraftMetric,
        plannedDaysPerWeek: daysVal,
        weekStartDay: 1
    };

    const saveBtn = document.getElementById('btnSaveGoals');
    const prevLbl = saveBtn ? saveBtn.textContent : 'Save Goals';
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving...'; }

    try {
        const json = await postApiMutation('saveGoals', { goalsJson: JSON.stringify(payload) });
        if (!json) return;
        if (json.success && json.goals) {
            dasherGoalsState = normalizeGoalsObj(json.goals);
            activeGoalMetricMode = dasherGoalsState.defaultMetric;
            try {
                localStorage.setItem(GOALS_CACHE_KEY, JSON.stringify(dasherGoalsState));
                localStorage.setItem(GOALS_METRIC_KEY, activeGoalMetricMode);
            } catch (e) {}
            if (liveVaultData) liveVaultData.goals = dasherGoalsState;
            syncGoalMetricToggleButtons();
            renderGoalPaceTracker();
            if (lastRenderedMonthlyRows.length > 0) renderTable(lastRenderedMonthlyRows);
            closeEditGoalsModal();
            showHqToast('Weekly & monthly goals saved to cloud!');
        } else {
            showHqToast((json && json.error) || 'Failed to save goals.', true);
        }
    } catch (e) {
        showHqToast('Network error while saving goals.', true);
    } finally {
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = prevLbl; }
    }
}

