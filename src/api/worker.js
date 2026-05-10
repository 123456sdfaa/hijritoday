/**
 * ──────────────────────────────────────────────────────────────────────────────
 * HijriToday — Cloudflare Worker API (v2.1, Free-tier friendly)
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * Architectural notes (v2.1):
 *   - No Durable Object, no D1, no R2, no Browser Rendering — the entire
 *     deployment fits on the Cloudflare Workers Free plan.
 *   - The relational dataset is shipped two ways:
 *       • public/assets/data/hijritoday.sqlite  — canonical single-file
 *         SQLite database (downloadable from /assets/data/hijritoday.sqlite).
 *       • src/generated/db-index.js            — JSON snapshot of the same
 *         tables, imported directly by the Worker for in-memory queries.
 *     Both artefacts are produced by `npm run build:data`.
 *   - Static assets (public/) are served through the `[assets]` binding.
 *   - /api/download-pdf redirects to a pre-rendered static PDF in
 *     public/pdf/HijriCalendar-<year>.pdf, produced by `npm run build:pdf`.
 *
 * Routes:
 *   GET  /api/today              — Today's date, events, history, figures
 *   GET  /api/calendar?month=    — Calendar grid for a Gregorian month
 *   GET  /api/events             — All Islamic holidays
 *   GET  /api/history/today      — Historical events for today
 *   GET  /api/figures/today      — Muslim figures born on this day
 *   GET  /api/converter          — Date conversion (Gregorian <-> Hijri)
 *   GET  /api/search?q=          — Search across events/history/figures
 *   GET  /api/widget/today       — Lightweight widget payload (JSON + HTML)
 *   GET  /api/widget/embed.js    — Widget embed script (served dynamically)
 *   GET  /api/daily-verse        — Daily Quran verse (JSON + HTML)
 *   GET  /api/widget/verse-embed.js — Verse widget embed script (served dynamically)
 *   GET  /api/daily-hadith        — Daily Hadith (JSON + HTML)
 *   GET  /api/widget/hadith-embed.js — Hadith widget embed script (served dynamically)
 *   GET  /api/download-pdf       — 302 → /pdf/HijriCalendar-YYYY.pdf
 *   GET  /api/health             — liveness probe
 *
 * @module worker
 */

import { DB } from '../generated/db-index.js';
import { generateCalendarPdf } from '../lib/pdf-generator.js';
import {
  ISLAMIC_EPOCH_JD, LEAP_YEARS_IN_CYCLE, DAYS_IN_MONTHS_NORMAL, DAYS_PER_30_YEAR_CYCLE,
  gregorianToJD, jdToGregorian, gregorianToHijri, hijriToGregorian,
  isLeapYear as isHijriLeapYear, daysInMonth as hijriDaysInMonth,
} from '../lib/hijri.js';
import {
  gregorianToHijri as uqGregorianToHijri,
  hijriToGregorian as uqHijriToGregorian,
} from '../lib/hijri-umm-al-qura.js';

const ALGO_NOTE = {
  kuwaiti: 'Kuwaiti tabular algorithm — may differ from observational moon sighting by ±1 day.',
  'umm-al-qura': 'Umm al-Qura (KACST) algorithm — official Saudi calendar.',
};
const VALID_ALGORITHMS = new Set(['kuwaiti', 'umm-al-qura']);

function getAlgo(alg) {
  return alg === 'umm-al-qura' ? uqGregorianToHijri : gregorianToHijri;
}
function getAlgoH(alg) {
  return alg === 'umm-al-qura' ? uqHijriToGregorian : hijriToGregorian;
}

// ──────────────────────────────────────────────────────────────────────────────
// Localised names
// ──────────────────────────────────────────────────────────────────────────────
const HIJRI_MONTH_NAMES_EN = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Awwal",
  'Jumada al-Thani', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal',
  "Dhu al-Qi'dah", 'Dhu al-Hijjah',
];
const HIJRI_MONTH_NAMES_AR = [
  'محرم', 'صفر', 'ربيع الأول', 'ربيع الثاني', 'جمادى الأولى', 'جمادى الثانية',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة',
];
const HIJRI_MONTH_NAMES_UR = [
  'محرم', 'صفر', 'ربیع الاول', 'ربیع الثانی', 'جمادی الاول', 'جمادی الثانی',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی القعدہ', 'ذی الحجہ',
];
const HIJRI_MONTH_NAMES_MS = ['Muharram','Safar','Rabiul Awal','Rabiul Akhir','Jumadil Awal','Jumadil Akhir','Rejab','Syaaban','Ramadan','Syawal','Zulkaedah','Zulhijjah'];
const HIJRI_MONTH_NAMES_FR = ['Mouharram','Safar','Rabia al-Awwal','Rabia ath-Thani','Joumada al-Oula','Joumada ath-Thania','Rajab','Chaabane','Ramadan','Chawwal','Dhou al-Qi\'da','Dhou al-Hijja'];
const HIJRI_MONTH_NAMES_TR = ['Muharrem','Safer','Rebiülevvel','Rebiülahir','Cemaziyelevvel','Cemaziyelahir','Recep','Şaban','Ramazan','Şevval','Zilkade','Zilhicce'];
const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function hijriMonthNames(lang) {
  if (lang === 'ar') return HIJRI_MONTH_NAMES_AR;
  if (lang === 'ur') return HIJRI_MONTH_NAMES_UR;
  if (lang === 'ms') return HIJRI_MONTH_NAMES_MS;
  if (lang === 'fr') return HIJRI_MONTH_NAMES_FR;
  if (lang === 'tr') return HIJRI_MONTH_NAMES_TR;
  return HIJRI_MONTH_NAMES_EN;
}

// ──────────────────────────────────────────────────────────────────────────────
// In-memory data access — replaces the old Durable Object / D1 helpers.
// ──────────────────────────────────────────────────────────────────────────────

/** Case-insensitive LIKE-style match (supports `%…%` fragments). */
function like(haystack, pattern) {
  if (haystack == null) return false;
  const h = String(haystack).toLowerCase();
  const p = String(pattern).toLowerCase();
  const core = p.replace(/^%+|%+$/g, '');
  return h.includes(core);
}

const DATA = {
  events: () => DB.events,
  historical_events: () => DB.historical_events,
  figures: () => DB.figures,
  translations: () => DB.translations,
};

// ──────────────────────────────────────────────────────────────────────────────
// Rate limiter (per-isolate best-effort)
// ──────────────────────────────────────────────────────────────────────────────
const rateLimitStore = new Map();
function isRateLimited(key, limit = 30, windowMs = 60_000) {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || now - entry.resetAt > windowMs) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  if (entry.count >= limit) return true;
  entry.count++;
  return false;
}

// ──────────────────────────────────────────────────────────────────────────────
// Security & CORS Helpers
// ──────────────────────────────────────────────────────────────────────────────
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept-Language',
  'Access-Control-Max-Age': '86400',
};
function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS, ...CORS_HEADERS, ...extraHeaders,
    },
  });
}
function errorResponse(code, message, status = 400) {
  return jsonResponse({ error: { code, message } }, status);
}
function sanitizeString(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/\0/g, '').normalize('NFC').trim().slice(0, 500);
}
function isValidDateStr(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() + 1 === m && dt.getUTCDate() === d;
}
function isValidHijriDateStr(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  if (y < 1 || m < 1 || m > 12 || d < 1) return false;
  return d <= hijriDaysInMonth(m, y);
}

// ──────────────────────────────────────────────────────────────────────────────
// Route handlers
// ──────────────────────────────────────────────────────────────────────────────

/** GET /api/today */
function handleToday(url) {
  const lang = sanitizeString(url.searchParams.get('lang') || 'en');
  const algorithm = sanitizeString(url.searchParams.get('algorithm') || 'umm-al-qura').toLowerCase();
  if (!VALID_ALGORITHMS.has(algorithm)) return errorResponse('INVALID_ALGORITHM', 'Algorithm must be umm-al-qura or kuwaiti');
  const g2h = getAlgo(algorithm);
  const monthNames = hijriMonthNames(lang);
  const now = new Date();
  const gYear = now.getUTCFullYear();
  const gMonth = now.getUTCMonth() + 1;
  const gDay = now.getUTCDate();
  const dateStr = `${gYear}-${String(gMonth).padStart(2, '0')}-${String(gDay).padStart(2, '0')}`;
  const mmdd = `${String(gMonth).padStart(2, '0')}-${String(gDay).padStart(2, '0')}`;

  const hijri = g2h(gYear, gMonth, gDay);
  const dayOfWeek = (Math.floor(gregorianToJD(gYear, gMonth, gDay)) + 1) % 7;

  const events = DATA.events()
    .filter(e => e.hijri_month === hijri.month && e.hijri_day === hijri.day)
    .sort((a, b) => String(b.significance).localeCompare(String(a.significance)));
  const history = DATA.historical_events()
    .filter(h => h.event_date === mmdd)
    .sort((a, b) => (a.year || 0) - (b.year || 0));
  const figures = DATA.figures()
    .filter(f => f.has_specific_birthday === 1 && f.birthday_month === gMonth && f.birthday_day === gDay)
    .sort((a, b) => a.name.localeCompare(b.name));

  return jsonResponse({
    gregorian: { year: gYear, month: gMonth, day: gDay, date: dateStr, dayOfWeek, dayName: DAY_NAMES_EN[dayOfWeek] },
    hijri: {
      year: hijri.year, month: hijri.month, day: hijri.day,
      monthName: monthNames[hijri.month - 1],
      formatted: `${hijri.day} ${monthNames[hijri.month - 1]} ${hijri.year} AH`,
    },
    algorithm,
    note: ALGO_NOTE[algorithm],
    lang,
    events, history, figures,
  }, 200, { 'Cache-Control': 'public, max-age=300' });
}

/** GET /api/calendar?month=YYYY-MM */
function handleCalendar(url) {
  const lang = sanitizeString(url.searchParams.get('lang') || 'en');
  const algorithm = sanitizeString(url.searchParams.get('algorithm') || 'umm-al-qura').toLowerCase();
  if (!VALID_ALGORITHMS.has(algorithm)) return errorResponse('INVALID_ALGORITHM', 'Algorithm must be umm-al-qura or kuwaiti');
  const g2h = getAlgo(algorithm);
  const monthNames = hijriMonthNames(lang);
  const monthParam = sanitizeString(url.searchParams.get('month') || '');
  let gYear, gMonth;
  if (monthParam) {
    if (!/^\d{4}-\d{2}$/.test(monthParam)) {
      return errorResponse('INVALID_MONTH', 'Month format: YYYY-MM');
    }
    [gYear, gMonth] = monthParam.split('-').map(Number);
    if (gMonth < 1 || gMonth > 12) return errorResponse('INVALID_MONTH', 'Month must be 1-12');
  } else {
    const now = new Date();
    gYear = now.getUTCFullYear();
    gMonth = now.getUTCMonth() + 1;
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const daysInMonth = new Date(Date.UTC(gYear, gMonth, 0)).getUTCDate();

  const eventMap = new Map();
  for (const e of DATA.events()) {
    const key = `${e.hijri_month}:${e.hijri_day}`;
    if (!eventMap.has(key)) eventMap.set(key, []);
    eventMap.get(key).push(e);
  }

  const days = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${gYear}-${String(gMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const hijri = g2h(gYear, gMonth, d);
    const dayOfWeek = (Math.floor(gregorianToJD(gYear, gMonth, d)) + 1) % 7;
    const events = eventMap.get(`${hijri.month}:${hijri.day}`) || [];
    days.push({
      gregorian: { year: gYear, month: gMonth, day: d, date: dateStr },
      hijri: {
        year: hijri.year, month: hijri.month, day: hijri.day,
        monthName: monthNames[hijri.month - 1],
      },
      dayOfWeek, dayName: DAY_NAMES_EN[dayOfWeek],
      isToday: dateStr === todayIso,
      isHoliday: events.length > 0,
      events: events.length ? events.map(e => ({ title: e.title, slug: e.slug, significance: e.significance })) : [],
    });
  }
  return jsonResponse({ month: { year: gYear, month: gMonth }, days, algorithm, lang }, 200,
    { 'Cache-Control': 'public, max-age=3600' });
}

/** GET /api/events?year= */
function handleEvents(url) {
  const yearFilter = url.searchParams.get('year');
  const events = [...DATA.events()].sort(
    (a, b) => a.hijri_month - b.hijri_month || a.hijri_day - b.hijri_day,
  );
  const enriched = events.map(ev => {
    const e = { ...ev };
    if (yearFilter) {
      const hYear = parseInt(yearFilter, 10);
      if (!Number.isNaN(hYear) && hYear > 0 && hYear <= 5000) {
        try { e.gregorian_date = hijriToGregorian(hYear, ev.hijri_month, ev.hijri_day); }
        catch { /* skip */ }
      }
    }
    return e;
  });
  return jsonResponse({ events: enriched, count: enriched.length }, 200,
    { 'Cache-Control': 'public, max-age=86400' });
}

/** GET /api/history/today?date=YYYY-MM-DD */
function handleHistoryToday(url) {
  const dateParam = url.searchParams.get('date');
  let mmdd;
  if (dateParam) {
    if (!isValidDateStr(dateParam)) return errorResponse('INVALID_DATE', 'Date format: YYYY-MM-DD');
    mmdd = dateParam.slice(5);
  } else {
    const now = new Date();
    mmdd = `${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')}`;
  }
  const events = DATA.historical_events()
    .filter(h => h.event_date === mmdd)
    .sort((a, b) => (a.year || 0) - (b.year || 0));
  return jsonResponse({ date: mmdd, events, count: events.length }, 200,
    { 'Cache-Control': 'public, max-age=3600' });
}

/** GET /api/figures/today?date=MM-DD */
function handleFiguresToday(url) {
  const dateParam = url.searchParams.get('date');
  let month, day;
  if (dateParam) {
    if (!/^\d{2}-\d{2}$/.test(dateParam)) {
      return errorResponse('INVALID_DATE', 'Date format: MM-DD');
    }
    [month, day] = dateParam.split('-').map(Number);
  } else {
    const now = new Date();
    month = now.getUTCMonth() + 1;
    day = now.getUTCDate();
  }
  const figures = DATA.figures()
    .filter(f => f.has_specific_birthday === 1 && f.birthday_month === month && f.birthday_day === day)
    .sort((a, b) => a.name.localeCompare(b.name));
  return jsonResponse({
    date: `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    figures, count: figures.length,
  }, 200, { 'Cache-Control': 'public, max-age=3600' });
}

/** GET /api/converter */
function handleConverter(url) {
  const from = sanitizeString(url.searchParams.get('from') || '').toLowerCase();
  const to = sanitizeString(url.searchParams.get('to') || '').toLowerCase();
  const dateStr = sanitizeString(url.searchParams.get('date') || '');
  const algorithm = sanitizeString(url.searchParams.get('algorithm') || 'umm-al-qura').toLowerCase();
  if (!VALID_ALGORITHMS.has(algorithm)) return errorResponse('INVALID_ALGORITHM', 'Algorithm must be umm-al-qura or kuwaiti');

  if (!['gregorian', 'hijri'].includes(from) || !['gregorian', 'hijri'].includes(to)) {
    return errorResponse('INVALID_DIRECTION', 'from/to must be gregorian|hijri');
  }
  if (from === to) return errorResponse('SAME_CALENDAR', 'Source and target calendars must differ');
  if (!dateStr) return errorResponse('INVALID_DATE', 'Missing date');
  if (from === 'gregorian' && !isValidDateStr(dateStr)) {
    return errorResponse('INVALID_DATE', 'Gregorian date must be a real calendar day in YYYY-MM-DD');
  }
  if (from === 'hijri' && !isValidHijriDateStr(dateStr)) {
    return errorResponse('INVALID_DATE', 'Hijri date is out of range for the given month');
  }

  const parts = dateStr.split('-').map(Number);
  const g2h = getAlgo(algorithm);
  const h2g = getAlgoH(algorithm);
  let gregorian, hijri;
  try {
    if (from === 'gregorian') {
      gregorian = { year: parts[0], month: parts[1], day: parts[2] };
      hijri = g2h(parts[0], parts[1], parts[2]);
    } else {
      hijri = { year: parts[0], month: parts[1], day: parts[2] };
      gregorian = h2g(parts[0], parts[1], parts[2]);
    }
  } catch (err) {
    return errorResponse('CONVERSION_ERROR', err.message);
  }

  const jd = gregorianToJD(gregorian.year, gregorian.month, gregorian.day);
  const dayOfWeek = (Math.floor(jd) + 1) % 7;

  const lang = sanitizeString(url.searchParams.get('lang') || 'en');
  const monthNames = hijriMonthNames(lang);

  return jsonResponse({
    source: { calendar: from, date: dateStr, algorithm },
    note: ALGO_NOTE[algorithm],
    result: {
      gregorian: {
        ...gregorian,
        formatted: `${gregorian.day} ${new Date(Date.UTC(gregorian.year, gregorian.month - 1, gregorian.day))
          .toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' })} ${gregorian.year}`,
        dayOfWeek, dayName: DAY_NAMES_EN[dayOfWeek],
      },
      hijri: {
        ...hijri,
        monthName: monthNames[hijri.month - 1],
        formatted: `${hijri.day} ${monthNames[hijri.month - 1]} ${hijri.year} AH`,
      },
    },
    lang,
  }, 200, { 'Cache-Control': 'public, max-age=86400' });
}

/** GET /api/search?q= */
function handleSearch(url, ip) {
  if (isRateLimited(`search:${ip}`, 30)) {
    return errorResponse('RATE_LIMITED', 'Too many search requests. Try again in a minute.', 429);
  }
  const query = sanitizeString(url.searchParams.get('q') || '');
  if (query.length < 2) return errorResponse('INVALID_QUERY', 'Search query must be at least 2 characters');
  if (query.length > 200) return errorResponse('QUERY_TOO_LONG', 'Search query must be under 200 characters');

  const pat = `%${query}%`;
  const events = DATA.events()
    .filter(e => like(e.title, pat) || like(e.description, pat))
    .slice(0, 20)
    .map(({ id, title, slug, hijri_month, hijri_day, significance }) =>
      ({ id, title, slug, hijri_month, hijri_day, significance }));
  const historical_events = DATA.historical_events()
    .filter(h => like(h.title, pat) || like(h.description, pat))
    .slice(0, 20)
    .map(({ id, title, event_date, year, category, region }) =>
      ({ id, title, event_date, year, category, region }));
  const figures = DATA.figures()
    .filter(f => like(f.name, pat) || like(f.bio, pat))
    .slice(0, 20)
    .map(({ id, name, slug, category, birth_date, death_date }) =>
      ({ id, name, slug, category, birth_date, death_date }));

  return jsonResponse({
    query,
    results: { events, historical_events, figures },
    total: events.length + historical_events.length + figures.length,
  }, 200, { 'Cache-Control': 'public, max-age=60' });
}

// ──────────────────────────────────────────────────────────────────────────────
// Widget API
// ──────────────────────────────────────────────────────────────────────────────

/** GET /api/widget/today */
function handleWidgetToday(url) {
  const lang = ['en', 'ar', 'ur', 'ms', 'fr', 'tr'].includes(url.searchParams.get('lang'))
    ? url.searchParams.get('lang') : 'en';
  const algorithm = sanitizeString(url.searchParams.get('algorithm') || 'umm-al-qura').toLowerCase();
  if (!VALID_ALGORITHMS.has(algorithm)) return errorResponse('INVALID_ALGORITHM', 'Algorithm must be umm-al-qura or kuwaiti');
  const g2h = getAlgo(algorithm);
  let offset = parseInt(url.searchParams.get('offset') || '0', 10);
  if (!Number.isFinite(offset)) offset = 0;
  offset = Math.max(-2, Math.min(2, offset));
  const theme = ['light', 'dark', 'auto'].includes(url.searchParams.get('theme'))
    ? url.searchParams.get('theme') : 'light';
  const format = url.searchParams.get('format') === 'html' ? 'html' : 'json';

  const now = new Date();
  now.setUTCDate(now.getUTCDate() + offset);
  const gYear = now.getUTCFullYear();
  const gMonth = now.getUTCMonth() + 1;
  const gDay = now.getUTCDate();

  const hijri = g2h(gYear, gMonth, gDay);
  const dayOfWeek = (Math.floor(gregorianToJD(gYear, gMonth, gDay)) + 1) % 7;
  const monthName = hijriMonthNames(lang)[hijri.month - 1];

  const gregorianFormatted = now.toLocaleDateString(
    lang === 'ar' ? 'ar-SA' : lang === 'ur' ? 'ur-PK' : lang === 'ms' ? 'ms-MY' : lang === 'fr' ? 'fr-FR' : lang === 'tr' ? 'tr-TR' : 'en-US',
    { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' },
  );

  const hijriFormatted = lang === 'ar'
    ? `${hijri.day} ${monthName} ${hijri.year} هـ`
    : lang === 'ur'
      ? `${hijri.day} ${monthName} ${hijri.year} ھ`
      : `${hijri.day} ${monthName} ${hijri.year} AH`;

  const payload = {
    gregorian: {
      date: `${gYear}-${String(gMonth).padStart(2, '0')}-${String(gDay).padStart(2, '0')}`,
      formatted: gregorianFormatted,
      dayOfWeek, dayName: DAY_NAMES_EN[dayOfWeek],
    },
    hijri: {
      date: `${hijri.year}-${String(hijri.month).padStart(2, '0')}-${String(hijri.day).padStart(2, '0')}`,
      formatted: hijriFormatted, monthName,
    },
    offset_applied: offset,
    lang, theme,
    source: 'HijriToday.org',
    algorithm: algorithm === 'umm-al-qura' ? 'Umm al-Qura' : 'Kuwaiti tabular',
  };

  const html = renderWidgetHtml(payload);

  if (format === 'html') {
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        ...CORS_HEADERS,
      },
    });
  }
  return jsonResponse({ ...payload, html }, 200, { 'Cache-Control': 'public, max-age=300' });
}

function renderWidgetHtml(p) {
  const dir = (p.lang === 'ar' || p.lang === 'ur') ? 'rtl' : 'ltr';
  const isDark = p.theme === 'dark';
  const isAuto = p.theme === 'auto';
  const useVar = (prop) => isAuto ? `var(--wt-${prop})` : null;
  const c = (prop, darkVal, lightVal) => isAuto ? useVar(prop) : isDark ? darkVal : lightVal;

  const styleAuto = isAuto ? `<style>
.hijritoday-widget{--wt-bg:#ffffff;--wt-fg:#0f172a;--wt-accent:#10b981;--wt-muted:#64748b;--wt-border:#e2e8f0}
@media(prefers-color-scheme:dark){
.hijritoday-widget{--wt-bg:#0f172a;--wt-fg:#f8fafc;--wt-accent:#34d399;--wt-muted:#94a3b8;--wt-border:#1e293b}
}
</style>` : '';

  return styleAuto + `<div class="hijritoday-widget" dir="${dir}" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:${c('bg','#0f172a','#ffffff')};color:${c('fg','#f8fafc','#0f172a')};border:1px solid ${c('border','#1e293b','#e2e8f0')};border-radius:12px;padding:16px 20px;max-width:320px;box-shadow:0 1px 3px rgba(0,0,0,0.05);">
<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;"><span style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:${c('muted','#94a3b8','#64748b')};">HijriToday</span><span style="width:6px;height:6px;border-radius:50%;background:${c('accent','#34d399','#10b981')};"></span></div>
<div style="font-size:22px;font-weight:700;line-height:1.2;">${escapeHtml(p.hijri.formatted)}</div>
<div style="font-size:13px;color:${c('muted','#94a3b8','#64748b')};margin-top:4px;">${escapeHtml(p.gregorian.formatted)}</div>
${p.offset_applied !== 0 ? `<div style="font-size:11px;color:${c('muted','#94a3b8','#64748b')};margin-top:8px;">Offset ${p.offset_applied > 0 ? '+' : ''}${p.offset_applied}d</div>` : ''}
<div style="margin-top:10px;border-top:1px solid ${c('border','#1e293b','#e2e8f0')};padding-top:8px;font-size:10px;color:${c('muted','#94a3b8','#64748b')};"><a href="https://hijritoday.org" target="_blank" rel="noopener" style="color:${c('accent','#34d399','#10b981')};text-decoration:none;">hijritoday.org</a></div>
</div>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

/** GET /api/widget/embed.js */
function handleWidgetEmbedJs(request) {
  const origin = new URL(request.url).origin;
  const js = `/* HijriToday Widget v2.1 — https://hijritoday.org */
(function(){
  var SCRIPT_ORIGIN = ${JSON.stringify(origin)};
  function mount(el){
    var lang = el.getAttribute('data-lang') || 'en';
    var offset = el.getAttribute('data-offset') || '0';
    var theme = el.getAttribute('data-theme') || 'light';
    var url = SCRIPT_ORIGIN + '/api/widget/today?format=html&lang=' + encodeURIComponent(lang)
      + '&offset=' + encodeURIComponent(offset) + '&theme=' + encodeURIComponent(theme);
    fetch(url, { credentials: 'omit' })
      .then(function(r){ return r.text(); })
      .then(function(html){ el.innerHTML = html; })
      .catch(function(){
        el.innerHTML = '<div style="font-family:sans-serif;color:#64748b;font-size:13px;">Hijri widget unavailable</div>';
      });
  }
  function init(){
    var nodes = document.querySelectorAll('[data-hijritoday-widget], #hijritoday-widget, .hijritoday-widget-mount');
    for (var i=0;i<nodes.length;i++) mount(nodes[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();`;
  return new Response(js, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      ...CORS_HEADERS,
    },
  });
}

// ──────────────────────────────────────────────────────────────────────────────
// Daily Verse API
// ──────────────────────────────────────────────────────────────────────────────

/** Pick a "random" verse based on today's date (deterministic per day). */
function getVerseOfTheDay() {
  const verses = DB.daily_verses;
  if (!verses || verses.length === 0) return null;
  const now = new Date();
  const dayOfYear = Math.floor((now - new Date(now.getUTCFullYear(), 0, 0)) / 86_400_000);
  const index = dayOfYear % verses.length;
  return verses[index];
}

/** GET /api/daily-verse?lang=en&format=json|html */
function handleDailyVerse(url) {
  const lang = ['en', 'ar', 'ur', 'ms', 'fr', 'tr'].includes(url.searchParams.get('lang'))
    ? url.searchParams.get('lang') : 'en';
  const theme = ['light', 'dark', 'auto'].includes(url.searchParams.get('theme'))
    ? url.searchParams.get('theme') : 'light';
  const format = url.searchParams.get('format') === 'html' ? 'html' : 'json';

  const verse = getVerseOfTheDay();
  if (!verse) return errorResponse('NO_VERSES', 'No verses available', 500);

  const payload = {
    surah: verse.surah,
    ayah: verse.ayah,
    surah_name: verse['surah_name_' + lang] || verse.surah_name_en,
    arabic: verse.arabic,
    translation: lang === 'ar' ? verse.arabic : (verse[lang] || verse.en),
    lang,
    source: 'HijriToday.org',
  };

  if (format === 'html') {
    const html = renderVerseHtml({ ...payload, theme });
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        ...CORS_HEADERS,
      },
    });
  }
  return jsonResponse(payload, 200, { 'Cache-Control': 'public, max-age=300' });
}

function renderVerseHtml(p) {
  const dir = (p.lang === 'ar' || p.lang === 'ur') ? 'rtl' : 'ltr';
  const isDark = p.theme === 'dark';
  const isAuto = p.theme === 'auto';
  const useVar = (prop) => isAuto ? `var(--vv-${prop})` : null;
  const c = (prop, darkVal, lightVal) => isAuto ? useVar(prop) : isDark ? darkVal : lightVal;

  const styleAuto = isAuto ? `<style>
.hijritoday-verse-widget{--vv-accent:#10b981;--vv-muted:#64748b;--vv-border:#e2e8f0;--vv-bg:#ffffff;--vv-text:#0f172a;--vv-textSecondary:#334155}
@media(prefers-color-scheme:dark){
.hijritoday-verse-widget{--vv-accent:#34d399;--vv-muted:#94a3b8;--vv-border:#334155;--vv-bg:#0f172a;--vv-text:#e2e8f0;--vv-textSecondary:#cbd5e1}
}
</style>` : '';

  return styleAuto + `<div class="hijritoday-verse-widget" dir="${dir}" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:${c('bg','#0f172a','#ffffff')};border:1px solid ${c('border','#334155','#e2e8f0')};border-radius:12px;padding:20px;max-width:360px;box-shadow:0 1px 3px rgba(0,0,0,${isDark ? 0.25 : isAuto ? 0.05 : 0.05});">
<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${c('accent','#34d399','#10b981')}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"/></svg>
  <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:${c('muted','#94a3b8','#64748b')};">Daily Verse</span>
</div>
<div style="font-size:18px;font-weight:600;line-height:1.8;color:${c('text','#e2e8f0','#0f172a')};direction:rtl;text-align:right;margin-bottom:12px;font-family:'Amiri','Noto Naskh Arabic',serif;">${escapeHtml(p.arabic)}</div>
<div style="font-size:14px;color:${c('textSecondary','#cbd5e1','#334155')};line-height:1.6;margin-bottom:12px;">${escapeHtml(p.translation)}</div>
<div style="border-top:1px solid ${c('border','#334155','#e2e8f0')};padding-top:8px;font-size:12px;color:${c('muted','#94a3b8','#64748b')};display:flex;justify-content:space-between;align-items:center;">
  <span>${escapeHtml(p.surah_name)} : ${p.ayah}</span>
  <a href="https://hijritoday.org" target="_blank" rel="noopener" style="color:${c('accent','#34d399','#10b981')};text-decoration:none;font-size:11px;">hijritoday.org</a>
</div>
</div>`;
}

/** GET /api/widget/verse-embed.js */
function handleVerseEmbedJs(request) {
  const origin = new URL(request.url).origin;
  const js = `/* HijriToday Daily Verse Widget — https://hijritoday.org */
(function(){
  var SCRIPT_ORIGIN = ${JSON.stringify(origin)};
  function mount(el){
    var lang = el.getAttribute('data-lang') || 'en';
    var theme = el.getAttribute('data-theme') || 'light';
    var url = SCRIPT_ORIGIN + '/api/daily-verse?format=html&lang=' + encodeURIComponent(lang)
      + '&theme=' + encodeURIComponent(theme);
    fetch(url, { credentials: 'omit' })
      .then(function(r){ return r.text(); })
      .then(function(html){ el.innerHTML = html; })
      .catch(function(){
        el.innerHTML = '<div style="font-family:sans-serif;color:#64748b;font-size:13px;">Verse widget unavailable</div>';
      });
  }
  function init(){
    var nodes = document.querySelectorAll('#hijritoday-verse-widget, .hijritoday-verse-widget-mount');
    for (var i=0;i<nodes.length;i++) mount(nodes[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();`;
  return new Response(js, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      ...CORS_HEADERS,
    },
  });
}

// ──────────────────────────────────────────────────────────────────────────────
// Daily Hadith API
// ──────────────────────────────────────────────────────────────────────────────

/** Pick a "random" hadith based on today's date (deterministic per day). */
function getHadithOfTheDay() {
  const hadiths = DB.daily_hadiths;
  if (!hadiths || hadiths.length === 0) return null;
  const now = new Date();
  const dayOfYear = Math.floor((now - new Date(now.getUTCFullYear(), 0, 0)) / 86_400_000);
  const index = dayOfYear % hadiths.length;
  return hadiths[index];
}

/** GET /api/daily-hadith?lang=en|ar&format=json|html */
function handleDailyHadith(url) {
  const lang = ['en', 'ar'].includes(url.searchParams.get('lang'))
    ? url.searchParams.get('lang') : 'en';
  const theme = ['light', 'dark', 'auto'].includes(url.searchParams.get('theme'))
    ? url.searchParams.get('theme') : 'light';
  const format = url.searchParams.get('format') === 'html' ? 'html' : 'json';

  const hadith = getHadithOfTheDay();
  if (!hadith) return errorResponse('NO_HADITHS', 'No hadiths available', 500);

  const payload = {
    id: hadith.id,
    arabic: hadith.ar,
    english: hadith.en,
    narrator: hadith.enNarrator,
    ref: hadith.ref,
    lang,
    source: 'HijriToday.org',
  };

  if (format === 'html') {
    const html = renderHadithHtml({ ...payload, theme });
    return new Response(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        ...CORS_HEADERS,
      },
    });
  }
  return jsonResponse(payload, 200, { 'Cache-Control': 'public, max-age=300' });
}

function renderHadithHtml(p) {
  const dir = p.lang === 'ar' ? 'rtl' : 'ltr';
  const isDark = p.theme === 'dark';
  const isAuto = p.theme === 'auto';
  const useVar = (prop) => isAuto ? `var(--hh-${prop})` : null;
  const c = (prop, darkVal, lightVal) => isAuto ? useVar(prop) : isDark ? darkVal : lightVal;

  const narratorHtml = p.narrator
    ? `<div style="font-size:12px;color:${c('muted','#94a3b8','#64748b')};margin-bottom:10px;font-style:italic;">${escapeHtml(p.narrator)}</div>`
    : '';

  const styleAuto = isAuto ? `<style>
.hijritoday-hadith-widget{--hh-accent:#10b981;--hh-muted:#64748b;--hh-border:#e2e8f0;--hh-bg:#ffffff;--hh-text:#0f172a;--hh-textSecondary:#334155}
@media(prefers-color-scheme:dark){
.hijritoday-hadith-widget{--hh-accent:#34d399;--hh-muted:#94a3b8;--hh-border:#334155;--hh-bg:#0f172a;--hh-text:#e2e8f0;--hh-textSecondary:#cbd5e1}
}
</style>` : '';

  return styleAuto + `<div class="hijritoday-hadith-widget" dir="${dir}" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:${c('bg','#0f172a','#ffffff')};border:1px solid ${c('border','#334155','#e2e8f0')};border-radius:12px;padding:20px;max-width:360px;box-shadow:0 1px 3px rgba(0,0,0,${isDark ? 0.25 : 0.05});">
<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;">
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${c('accent','#34d399','#10b981')}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"/></svg>
  <span style="font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:${c('muted','#94a3b8','#64748b')};">Daily Hadith</span>
</div>
${narratorHtml}
<div style="font-size:18px;font-weight:600;line-height:1.8;color:${c('text','#e2e8f0','#0f172a')};direction:rtl;text-align:right;margin-bottom:12px;font-family:'Amiri','Noto Naskh Arabic',serif;">${escapeHtml(p.arabic)}</div>
<div style="font-size:14px;color:${c('textSecondary','#cbd5e1','#334155')};line-height:1.6;margin-bottom:12px;font-style:italic;">\u201C${escapeHtml(p.english)}\u201D</div>
<div style="border-top:1px solid ${c('border','#334155','#e2e8f0')};padding-top:8px;font-size:12px;color:${c('muted','#94a3b8','#64748b')};display:flex;justify-content:space-between;align-items:center;">
  <span>${escapeHtml(p.ref)}</span>
  <a href="https://hijritoday.org" target="_blank" rel="noopener" style="color:${c('accent','#34d399','#10b981')};text-decoration:none;font-size:11px;">hijritoday.org</a>
</div>
</div>`;
}

/** GET /api/widget/hadith-embed.js */
function handleHadithEmbedJs(request) {
  const origin = new URL(request.url).origin;
  const js = `/* HijriToday Daily Hadith Widget — https://hijritoday.org */
(function(){
  var SCRIPT_ORIGIN = ${JSON.stringify(origin)};
  function mount(el){
    var lang = el.getAttribute('data-lang') || 'en';
    var theme = el.getAttribute('data-theme') || 'light';
    var url = SCRIPT_ORIGIN + '/api/daily-hadith?format=html&lang=' + encodeURIComponent(lang)
      + '&theme=' + encodeURIComponent(theme);
    fetch(url, { credentials: 'omit' })
      .then(function(r){ return r.text(); })
      .then(function(html){ el.innerHTML = html; })
      .catch(function(){
        el.innerHTML = '<div style="font-family:sans-serif;color:#64748b;font-size:13px;">Hadith widget unavailable</div>';
      });
  }
  function init(){
    var nodes = document.querySelectorAll('#hijritoday-hadith-widget, .hijritoday-hadith-widget-mount');
    for (var i=0;i<nodes.length;i++) mount(nodes[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();`;
  return new Response(js, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      ...CORS_HEADERS,
    },
  });
}

// ──────────────────────────────────────────────────────────────────────────────
// PDF download — redirect to static artefact
// ──────────────────────────────────────────────────────────────────────────────

/** GET /api/download-pdf?year=YYYY */
function handleDownloadPdf(url, request) {
  const yearParam = url.searchParams.get('year');
  const year = yearParam ? parseInt(yearParam, 10) : new Date().getUTCFullYear();
  if (!Number.isFinite(year) || year < 2000 || year > 2099) {
    return errorResponse('INVALID_YEAR', 'Year must be between 2000 and 2099');
  }
  const target = `/pdf/HijriCalendar-${year}.pdf`;
  return Response.redirect(new URL(target, request.url).toString(), 302);
}

/** GET /api/generate-pdf?year=YYYY&adjustment=N */
async function handleGeneratePdf(url, clientIP) {
  if (isRateLimited(`generate-pdf:${clientIP}`, 3, 300_000)) {
    return errorResponse('RATE_LIMITED', 'Too many PDF generation requests. Try again later.', 429);
  }
  const yearParam = url.searchParams.get('year');
  const adjParam = url.searchParams.get('adjustment');

  const year = yearParam ? parseInt(yearParam, 10) : new Date().getUTCFullYear();
  if (!Number.isFinite(year) || year < 2000 || year > 2099) {
    return errorResponse('INVALID_YEAR', 'Year must be between 2000 and 2099');
  }

  const adjustment = adjParam ? parseInt(adjParam, 10) : 0;
  if (!Number.isFinite(adjustment) || adjustment < -2 || adjustment > 2) {
    return errorResponse('INVALID_ADJUSTMENT', 'Adjustment must be between -2 and +2');
  }

  const algorithm = sanitizeString(url.searchParams.get('algorithm') || 'umm-al-qura').toLowerCase();
  if (!VALID_ALGORITHMS.has(algorithm)) return errorResponse('INVALID_ALGORITHM', 'Algorithm must be umm-al-qura or kuwaiti');

  try {
    const pdfBytes = await generateCalendarPdf(year, adjustment, algorithm);
    const adjSuffix = adjustment === 0 ? '' : ` (adj ${adjustment > 0 ? '+' : ''}${adjustment})`;
    const filename = `HijriCalendar-${year}${adjSuffix ? '-adj' + adjustment : ''}.pdf`;

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'public, max-age=3600',
        ...CORS_HEADERS,
      },
    });
  } catch (err) {
    console.error('PDF generation failed:', err);
    return errorResponse('PDF_ERROR', 'Failed to generate PDF');
  }
}

// ──────────────────────────────────────────────────────────────────────────────

/** GET /share?lang=en|ar */
function handleSharePage(url) {
  const lang = ['en', 'ar'].includes(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'en';
  const baseUrl = 'https://hijritoday.org';
  const ogImageUrl = `${baseUrl}/api/og/daily.png?lang=${lang}`;
  const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8" />
<meta property="og:title" content="HijriToday — Islamic Hijri Calendar" />
<meta property="og:description" content="${lang === 'ar' ? 'عرض تاريخ الهجري اليوم، آية اليوم، والحديث اليومي.' : 'View today\'s Hijri date, daily verse, and hadith.'}" />
<meta property="og:image" content="${ogImageUrl}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="610" />
<meta property="og:image:type" content="image/png" />
<meta property="og:type" content="website" />
<meta property="og:url" content="${baseUrl}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:site" content="@HijriToday" />
<meta name="twitter:title" content="HijriToday" />
<meta name="twitter:description" content="${lang === 'ar' ? 'تاريخ الهجري اليوم، آية اليوم، والحديث اليومي من hijritoday.org' : 'Today\'s Hijri date, daily verse, and hadith from hijritoday.org'}" />
<meta name="twitter:image" content="${ogImageUrl}" />
<title>HijriToday — Share</title>
</head>
<body><script>location.href="${baseUrl}";</script><noscript><a href="${baseUrl}" style="display:block;text-align:center;margin-top:20vh;color:#064e3b;font:24px sans-serif">${lang === 'ar' ? 'انقر هنا للذهاب إلى التقويم الهجري' : 'Click here to go to HijriToday'}</a></noscript></body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

// ──────────────────────────────────────────────────────────────────────────────
// Router
// ──────────────────────────────────────────────────────────────────────────────
async function handleRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const clientIP = request.headers.get('CF-Connecting-IP') || 'unknown';

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    if (request.method === 'GET') {
      if (path === '/api/today')            return handleToday(url);
      if (path === '/api/calendar')         return handleCalendar(url);
      if (path === '/api/events')           return handleEvents(url);
      if (path === '/api/history/today')    return handleHistoryToday(url);
      if (path === '/api/figures/today')    return handleFiguresToday(url);
      if (path === '/api/converter')        return handleConverter(url);
      if (path === '/api/search')           return handleSearch(url, clientIP);
      if (path === '/api/widget/today')     return handleWidgetToday(url);
      if (path === '/api/widget/embed.js')  return handleWidgetEmbedJs(request);
      if (path === '/api/daily-verse')      return handleDailyVerse(url);
      if (path === '/api/widget/verse-embed.js') return handleVerseEmbedJs(request);
      if (path === '/api/daily-hadith')           return handleDailyHadith(url);
      if (path === '/api/widget/hadith-embed.js') return handleHadithEmbedJs(request);
      if (path === '/api/download-pdf')     return handleDownloadPdf(url, request);
      if (path === '/api/generate-pdf')     return handleGeneratePdf(url, clientIP);
      if (path === '/api/health')           return jsonResponse({ ok: true, version: '2.1.0' });
          }
    if (path.startsWith('/api/')) {
      return errorResponse('NOT_FOUND', 'API route not found', 404);
    }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return errorResponse('NOT_FOUND', 'Resource not found', 404);
  } catch (err) {
    console.error(`[hijritoday] ${err.message}`, err.stack);
    return errorResponse('INTERNAL_ERROR', 'An unexpected error occurred', 500);
  }
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env);
  },
};
