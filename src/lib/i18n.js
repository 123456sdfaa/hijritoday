/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Ummah Calendar — Internationalization (i18n) System
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * Provides language detection, translation, RTL support, and locale-aware
 * date formatting for the Ummah Calendar application.
 *
 * Supported languages:
 *   - en: English (LTR)
 *   - ar: Arabic (RTL)
 *   - ur: Urdu (RTL)
 *
 * Language is detected from the URL path segment (e.g., /en/, /ar/, /ur/).
 * Falls back to English if no valid language is found.
 *
 * @module i18n
 */

// ──────────────────────────────────────────────────────────────────────────────
// Configuration
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Supported language codes and their metadata.
 */
export const LANGUAGES = {
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    direction: 'ltr',
    locale: 'en-US',
  },
  ar: {
    code: 'ar',
    name: 'Arabic',
    nativeName: 'العربية',
    direction: 'rtl',
    locale: 'ar-SA',
  },
  ur: {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    direction: 'rtl',
    locale: 'ur-PK',
  },
};

/**
 * Default language used when detection fails.
 */
const DEFAULT_LANG = 'en';

/**
 * RTL language codes.
 */
const RTL_LANGUAGES = new Set(['ar', 'ur']);

// ──────────────────────────────────────────────────────────────────────────────
// Translation Strings
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Translation dictionary organized by language code and then by key namespace.
 *
 * Structure: { lang: { key: value } }
 * Keys use dot notation for namespacing (e.g., "nav.home", "calendar.today").
 * Parameterized strings use {param} syntax for interpolation.
 */
const TRANSLATIONS = {
  en: {
    // ── Navigation ──
    'nav.home': 'Home',
    'nav.calendar': 'Calendar',
    'nav.holidays': 'Holidays',
    'nav.history': 'History',
    'nav.figures': 'Figures',
    'nav.converter': 'Date Converter',
    'nav.search': 'Search',
    'nav.language': 'Language',

    // ── Calendar ──
    'calendar.today': 'Today',
    'calendar.hijri_date': 'Hijri Date',
    'calendar.gregorian_date': 'Gregorian Date',
    'calendar.month': 'Month',
    'calendar.year': 'Year',
    'calendar.next_month': 'Next Month',
    'calendar.prev_month': 'Previous Month',
    'calendar.go_to_today': 'Go to Today',

    // ── Holidays ──
    'holidays.title': 'Islamic Holidays',
    'holidays.upcoming': 'Upcoming Holidays',
    'holidays.days_until': '{days} days until {holiday}',
    'holidays.major': 'Major Holiday',
    'holidays.minor': 'Minor Holiday',
    'holidays.all_holidays': 'All Holidays for {year} AH',

    // ── History ──
    'history.title': 'This Day in Islamic History',
    'history.on_this_day': 'On this day...',
    'history.events': 'Historical Events',
    'history.figures': 'Historical Figures',

    // ── Converter ──
    'converter.title': 'Date Converter',
    'converter.from': 'From',
    'converter.to': 'To',
    'converter.gregorian': 'Gregorian',
    'converter.hijri': 'Hijri',
    'converter.convert': 'Convert',
    'converter.result': 'Result',
    'converter.swap': 'Swap',

    // ── Search ──
    'search.placeholder': 'Search holidays, events, figures...',
    'search.results': 'Search Results',
    'search.no_results': 'No results found for "{query}"',
    'search.clear': 'Clear search',

    // ── Common ──
    'common.loading': 'Loading...',
    'common.error': 'An error occurred',
    'common.retry': 'Retry',
    'common.back': 'Back',
    'common.next': 'Next',
    'common.previous': 'Previous',
    'common.close': 'Close',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.ah': 'AH',
    'common.ce': 'CE',
    'common.share': 'Share',
    'common.print': 'Print',

    // ── Meta ──
    'meta.title': 'Ummah Calendar — Islamic Hijri Calendar',
    'meta.description': 'Your comprehensive Islamic calendar with Hijri-Gregorian conversion, holiday tracking, and daily Islamic history.',
    'meta.og_title': 'Ummah Calendar',
    'meta.og_description': 'Track Islamic holidays, convert dates, and explore Islamic history — all in one place.',
  },

  ar: {
    // ── Navigation ──
    'nav.home': 'الرئيسية',
    'nav.calendar': 'التقويم',
    'nav.holidays': 'العطلات',
    'nav.history': 'التاريخ',
    'nav.figures': 'الشخصيات',
    'nav.converter': 'محول التاريخ',
    'nav.search': 'البحث',
    'nav.language': 'اللغة',

    // ── Calendar ──
    'calendar.today': 'اليوم',
    'calendar.hijri_date': 'التاريخ الهجري',
    'calendar.gregorian_date': 'التاريخ الميلادي',
    'calendar.month': 'الشهر',
    'calendar.year': 'السنة',
    'calendar.next_month': 'الشهر التالي',
    'calendar.prev_month': 'الشهر السابق',
    'calendar.go_to_today': 'الذهاب إلى اليوم',

    // ── Holidays ──
    'holidays.title': 'العطلات الإسلامية',
    'holidays.upcoming': 'العطلات القادمة',
    'holidays.days_until': 'باقي {days} يوم على {holiday}',
    'holidays.major': 'عطلة رئيسية',
    'holidays.minor': 'عطلة ثانوية',
    'holidays.all_holidays': 'جميع العطلات لعام {year} هـ',

    // ── History ──
    'history.title': 'هذا اليوم في التاريخ الإسلامي',
    'history.on_this_day': 'في هذا اليوم...',
    'history.events': 'الأحداث التاريخية',
    'history.figures': 'الشخصيات التاريخية',

    // ── Converter ──
    'converter.title': 'محول التاريخ',
    'converter.from': 'من',
    'converter.to': 'إلى',
    'converter.gregorian': 'ميلادي',
    'converter.hijri': 'هجري',
    'converter.convert': 'تحويل',
    'converter.result': 'النتيجة',
    'converter.swap': 'تبديل',

    // ── Search ──
    'search.placeholder': 'ابحث عن العطلات والأحداث والشخصيات...',
    'search.results': 'نتائج البحث',
    'search.no_results': 'لم يتم العثور على نتائج لـ "{query}"',
    'search.clear': 'مسح البحث',

    // ── Common ──
    'common.loading': 'جاري التحميل...',
    'common.error': 'حدث خطأ',
    'common.retry': 'إعادة المحاولة',
    'common.back': 'رجوع',
    'common.next': 'التالي',
    'common.previous': 'السابق',
    'common.close': 'إغلاق',
    'common.save': 'حفظ',
    'common.cancel': 'إلغاء',
    'common.ah': 'هـ',
    'common.ce': 'م',
    'common.share': 'مشاركة',
    'common.print': 'طباعة',

    // ── Meta ──
    'meta.title': 'تقويم الأمة — التقويم الهجري الإسلامي',
    'meta.description': 'تقويمك الإسلامي الشامل مع تحويل التاريخ الهجري-الميلادي وتتبع العطلات والتاريخ الإسلامي اليومي.',
    'meta.og_title': 'تقويم الأمة',
    'meta.og_description': 'تتبع العطلات الإسلامية وحوّل التواريخ واستكشف التاريخ الإسلامي — كل ذلك في مكان واحد.',
  },

  ur: {
    // ── Navigation ──
    'nav.home': 'ہوم',
    'nav.calendar': 'تقویم',
    'nav.holidays': 'چھٹیاں',
    'nav.history': 'تاریخ',
    'nav.figures': 'شخصیات',
    'nav.converter': 'تاریخ تبدیل کرنے والا',
    'nav.search': 'تلاش',
    'nav.language': 'زبان',

    // ── Calendar ──
    'calendar.today': 'آج',
    'calendar.hijri_date': 'ہجری تاریخ',
    'calendar.gregorian_date': 'عیسوی تاریخ',
    'calendar.month': 'مہینہ',
    'calendar.year': 'سال',
    'calendar.next_month': 'اگلا مہینہ',
    'calendar.prev_month': 'پچھلا مہینہ',
    'calendar.go_to_today': 'آج پر جائیں',

    // ── Holidays ──
    'holidays.title': 'اسلامی چھٹیاں',
    'holidays.upcoming': 'آنے والی چھٹیاں',
    'holidays.days_until': '{holiday} تک {days} دن باقی',
    'holidays.major': 'بڑی چھٹی',
    'holidays.minor': 'چھوٹی چھٹی',
    'holidays.all_holidays': '{year} ہجری کی تمام چھٹیاں',

    // ── History ──
    'history.title': 'اسلامی تاریخ میں آج کا دن',
    'history.on_this_day': 'آج کے دن...',
    'history.events': 'تاریخی واقعات',
    'history.figures': 'تاریخی شخصیات',

    // ── Converter ──
    'converter.title': 'تاریخ تبدیلی',
    'converter.from': 'سے',
    'converter.to': 'تک',
    'converter.gregorian': 'عیسوی',
    'converter.hijri': 'ہجری',
    'converter.convert': 'تبدیل کریں',
    'converter.result': 'نتیجہ',
    'converter.swap': 'الٹ دیں',

    // ── Search ──
    'search.placeholder': 'چھٹیاں، واقعات، شخصیات تلاش کریں...',
    'search.results': 'تلاش کے نتائج',
    'search.no_results': '"{query}" کے لیے کوئی نتیجہ نہیں ملا',
    'search.clear': 'تلاش صاف کریں',

    // ── Common ──
    'common.loading': 'لوڈ ہو رہا ہے...',
    'common.error': 'ایک خامی پیش آئی',
    'common.retry': 'دوبارہ کوشش',
    'common.back': 'واپس',
    'common.next': 'اگلا',
    'common.previous': 'پچھلا',
    'common.close': 'بند کریں',
    'common.save': 'محفوظ کریں',
    'common.cancel': 'منسوخ',
    'common.ah': 'ہجری',
    'common.ce': 'عیسوی',
    'common.share': 'شیئر',
    'common.print': 'پرنٹ',

    // ── Meta ──
    'meta.title': 'امت تقویم — اسلامی ہجری تقویم',
    'meta.description': 'ہجری-عیسوی تاریخ تبدیلی، چھٹیوں کی ٹریکنگ، اور روزانہ اسلامی تاریخ کے ساتھ آپ کی جامع اسلامی تقویم۔',
    'meta.og_title': 'امت تقویم',
    'meta.og_description': 'اسلامی چھٹیاں ٹریک کریں، تاریخیں تبدیل کریں، اور اسلامی تاریخ دریافت کریں — سب ایک جگہ پر۔',
  },
};

// ──────────────────────────────────────────────────────────────────────────────
// Language Detection
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Detect the current language from the URL path.
 *
 * Looks for a language code as the first path segment after the origin.
 * For example:
 *   - /en/calendar  -> 'en'
 *   - /ar/calendar  -> 'ar'
 *   - /ur/holidays  -> 'ur'
 *   - /calendar     -> DEFAULT_LANG (fallback)
 *
 * Works in both browser and server (Cloudflare Worker) environments.
 *
 * @param {string} [url] - Optional URL string. If omitted, uses window.location in browser.
 * @returns {string} Detected language code ('en', 'ar', or 'ur')
 */
export function detectLanguage(url) {
  let pathname;

  if (url) {
    try {
      pathname = new URL(url).pathname;
    } catch {
      // If URL parsing fails, treat the input as a pathname
      pathname = url;
    }
  } else if (typeof window !== 'undefined' && window.location) {
    pathname = window.location.pathname;
  } else {
    return DEFAULT_LANG;
  }

  // Extract the first path segment
  const segments = pathname.split('/').filter(Boolean);
  const firstSegment = segments[0];

  // Check if the first segment is a valid language code
  if (firstSegment && LANGUAGES[firstSegment]) {
    return firstSegment;
  }

  return DEFAULT_LANG;
}

/**
 * Get the language metadata for a given language code.
 *
 * @param {string} [lang] - Language code. Defaults to detected language.
 * @returns {object} Language metadata object
 */
export function getLanguageInfo(lang) {
  const code = lang || detectLanguage();
  return LANGUAGES[code] || LANGUAGES[DEFAULT_LANG];
}

// ──────────────────────────────────────────────────────────────────────────────
// RTL Detection
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Check if a language is right-to-left.
 *
 * @param {string} lang - Language code
 * @returns {boolean} True if the language is RTL
 *
 * @example
 *   isRTL('ar')  // true
 *   isRTL('ur')  // true
 *   isRTL('en')  // false
 */
export function isRTL(lang) {
  return RTL_LANGUAGES.has(lang);
}

/**
 * Get the text direction for a language.
 *
 * @param {string} lang - Language code
 * @returns {'rtl'|'ltr'} Text direction
 */
export function getDirection(lang) {
  return isRTL(lang) ? 'rtl' : 'ltr';
}

/**
 * Set the document direction and lang attribute.
 * Call this on page load or language change to update the DOM.
 *
 * @param {string} lang - Language code
 */
export function setDocumentDirection(lang) {
  if (typeof document === 'undefined') return;

  const dir = getDirection(lang);
  const html = document.documentElement;

  html.setAttribute('dir', dir);
  html.setAttribute('lang', lang);

  // Add or remove RTL class for Tailwind CSS
  if (dir === 'rtl') {
    html.classList.add('rtl');
  } else {
    html.classList.remove('rtl');
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Translation
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Current active language. Can be set explicitly or auto-detected.
 * @type {string}
 */
let currentLang = null;

/**
 * Set the active language for translations.
 *
 * @param {string} lang - Language code ('en', 'ar', 'ur')
 */
export function setLanguage(lang) {
  if (LANGUAGES[lang]) {
    currentLang = lang;
    setDocumentDirection(lang);
  }
}

/**
 * Get the current active language.
 *
 * @returns {string} Current language code
 */
export function getCurrentLanguage() {
  if (currentLang) return currentLang;
  currentLang = detectLanguage();
  return currentLang;
}

/**
 * Translate a key to the current language, with optional parameter interpolation.
 *
 * Supports {param} placeholders in translation strings.
 * If a key is not found in the current language, falls back to English.
 * If the key is not found in English either, returns the key itself.
 *
 * @param {string} key - Translation key (dot notation, e.g., 'nav.home')
 * @param {object} [params={}] - Parameters to interpolate into the string
 * @returns {string} Translated string
 *
 * @example
 *   t('nav.home')                        // 'Home' (if lang is 'en')
 *   t('holidays.days_until', { days: 5, holiday: 'Eid al-Fitr' })
 *   // '5 days until Eid al-Fitr'
 */
export function t(key, params = {}) {
  const lang = getCurrentLanguage();

  // Try the current language first
  let text = TRANSLATIONS[lang]?.[key];

  // Fall back to English if not found
  if (text === undefined) {
    text = TRANSLATIONS[DEFAULT_LANG]?.[key];
  }

  // If still not found, return the key itself
  if (text === undefined) {
    console.warn(`[i18n] Missing translation key: "${key}"`);
    return key;
  }

  // Interpolate parameters
  if (params && typeof text === 'string') {
    return text.replace(/\{(\w+)\}/g, (match, paramKey) => {
      return params[paramKey] !== undefined ? String(params[paramKey]) : match;
    });
  }

  return text;
}

/**
 * Get all translations for a given language.
 *
 * @param {string} [lang] - Language code. Defaults to current language.
 * @returns {object} All translation key-value pairs for the language
 */
export function getAllTranslations(lang) {
  const code = lang || getCurrentLanguage();
  return TRANSLATIONS[code] || TRANSLATIONS[DEFAULT_LANG];
}

// ──────────────────────────────────────────────────────────────────────────────
// Language Switcher
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Generate a URL for the same page in a different language.
 *
 * Replaces the language segment in the current URL path.
 * If the current path has no language segment, one is prepended.
 *
 * @param {string} targetLang - Target language code
 * @param {string} [currentUrl] - Current URL (defaults to window.location.href)
 * @returns {string} URL with the language segment changed
 *
 * @example
 *   switchLanguageUrl('ar', 'https://example.com/en/calendar')
 *   // 'https://example.com/ar/calendar'
 *
 *   switchLanguageUrl('ur', 'https://example.com/calendar')
 *   // 'https://example.com/ur/calendar'
 */
export function switchLanguageUrl(targetLang, currentUrl) {
  if (!LANGUAGES[targetLang]) {
    console.warn(`[i18n] Unsupported language: "${targetLang}"`);
    return currentUrl || '';
  }

  let url;
  if (currentUrl) {
    url = new URL(currentUrl);
  } else if (typeof window !== 'undefined' && window.location) {
    url = new URL(window.location.href);
  } else {
    return `/${targetLang}`;
  }

  const pathname = url.pathname;
  const segments = pathname.split('/').filter(Boolean);

  // Check if the first segment is a language code
  if (segments.length > 0 && LANGUAGES[segments[0]]) {
    segments[0] = targetLang;
  } else {
    // No language segment found; prepend the target language
    segments.unshift(targetLang);
  }

  url.pathname = '/' + segments.join('/');
  return url.toString();
}

/**
 * Get a list of available languages with their switch URLs.
 *
 * @param {string} [currentUrl] - Current URL for generating switch links
 * @returns {Array<{ code: string, name: string, nativeName: string, direction: string, url: string, isCurrent: boolean }>}
 */
export function getLanguageSwitcherData(currentUrl) {
  const currentLangCode = getCurrentLanguage();

  return Object.values(LANGUAGES).map((lang) => ({
    code: lang.code,
    name: lang.name,
    nativeName: lang.nativeName,
    direction: lang.direction,
    url: switchLanguageUrl(lang.code, currentUrl),
    isCurrent: lang.code === currentLangCode,
  }));
}

// ──────────────────────────────────────────────────────────────────────────────
// Date Formatting
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Locale-specific date formatting options.
 */
const DATE_FORMAT_OPTIONS = {
  en: {
    full: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
    long: { year: 'numeric', month: 'long', day: 'numeric' },
    medium: { year: 'numeric', month: 'short', day: 'numeric' },
    short: { year: 'numeric', month: '2-digit', day: '2-digit' },
  },
  ar: {
    full: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
    long: { year: 'numeric', month: 'long', day: 'numeric' },
    medium: { year: 'numeric', month: 'short', day: 'numeric' },
    short: { year: 'numeric', month: '2-digit', day: '2-digit' },
  },
  ur: {
    full: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
    long: { year: 'numeric', month: 'long', day: 'numeric' },
    medium: { year: 'numeric', month: 'short', day: 'numeric' },
    short: { year: 'numeric', month: '2-digit', day: '2-digit' },
  },
};

/**
 * Format a Gregorian date according to the specified locale and style.
 *
 * Uses the Intl.DateTimeFormat API for locale-aware formatting.
 *
 * @param {Date|number|string} date - Date to format (Date object, timestamp, or ISO string)
 * @param {string} [lang='en'] - Language code for locale
 * @param {string} [style='long'] - Format style: 'full', 'long', 'medium', 'short'
 * @returns {string} Formatted date string
 *
 * @example
 *   formatDateGregorian(new Date(2024, 3, 10), 'en', 'full')
 *   // 'Wednesday, April 10, 2024'
 *
 *   formatDateGregorian(new Date(2024, 3, 10), 'ar', 'long')
 *   // '١٠ أبريل ٢٠٢٤'
 */
export function formatDateGregorian(date, lang = 'en', style = 'long') {
  const dateObj = date instanceof Date ? date : new Date(date);

  if (isNaN(dateObj.getTime())) {
    console.warn('[i18n] Invalid date passed to formatDateGregorian');
    return '';
  }

  const supportedLang = LANGUAGES[lang] ? lang : DEFAULT_LANG;
  const locale = LANGUAGES[supportedLang].locale;
  const options = DATE_FORMAT_OPTIONS[supportedLang]?.[style]
    || DATE_FORMAT_OPTIONS[DEFAULT_LANG][style]
    || DATE_FORMAT_OPTIONS[DEFAULT_LANG].long;

  try {
    return new Intl.DateTimeFormat(locale, options).format(dateObj);
  } catch {
    // Fallback to basic formatting
    return dateObj.toLocaleDateString(locale);
  }
}

/**
 * Format a relative time string (e.g., "in 5 days", "3 days ago").
 *
 * @param {number} days - Number of days (positive = future, negative = past)
 * @param {string} [lang='en'] - Language code
 * @returns {string} Relative time string
 *
 * @example
 *   formatRelativeDays(5, 'en')   // 'in 5 days'
 *   formatRelativeDays(-3, 'ar')  // 'قبل ٣ أيام'
 */
export function formatRelativeDays(days, lang = 'en') {
  const supportedLang = LANGUAGES[lang] ? lang : DEFAULT_LANG;
  const locale = LANGUAGES[supportedLang].locale;

  try {
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    return rtf.format(days, 'day');
  } catch {
    // Fallback for environments without Intl.RelativeTimeFormat
    if (days === 0) return t('calendar.today');
    if (days > 0) return `${days} days`;
    return `${Math.abs(days)} days ago`;
  }
}

/**
 * Format a number according to the locale.
 *
 * Arabic locales use Eastern Arabic numerals (٠١٢٣...).
 * Urdu locales use Urdu numerals (۰۱۲۳...).
 *
 * @param {number} num - Number to format
 * @param {string} [lang='en'] - Language code
 * @returns {string} Formatted number string
 */
export function formatNumber(num, lang = 'en') {
  const supportedLang = LANGUAGES[lang] ? lang : DEFAULT_LANG;
  const locale = LANGUAGES[supportedLang].locale;

  try {
    return new Intl.NumberFormat(locale).format(num);
  } catch {
    return String(num);
  }
}
