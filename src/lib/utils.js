/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Ummah Calendar — Utility Functions
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * General-purpose utility functions for the Ummah Calendar application,
 * including date formatting, DOM helpers, string manipulation, and
 * structured data generation (Schema.org, Open Graph).
 *
 * @module utils
 */

import { gregorianToHijri, formatHijriDate } from './hijri.js';
import { detectLanguage, getCurrentLanguage, isRTL, formatDateGregorian, t } from './i18n.js';

// ──────────────────────────────────────────────────────────────────────────────
// Date Formatting
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Format a date in the specified calendar system and locale.
 *
 * This is the primary date formatting function for the application.
 * It delegates to the appropriate calendar-specific formatter based on
 * the `calendar` parameter.
 *
 * @param {Date|{ year: number, month: number, day: number }} date - Date to format
 * @param {string} [locale='en'] - Locale/language code ('en', 'ar', 'ur')
 * @param {string} [calendar='hijri'] - Calendar system ('hijri' or 'gregorian')
 * @param {string} [style='long'] - Format style ('full', 'long', 'medium', 'short', 'numeric')
 * @returns {string} Formatted date string
 *
 * @example
 *   formatDate(new Date(2024, 3, 10), 'en', 'hijri', 'long')
 *   // '1 Shawwal 1446 AH'
 *
 *   formatDate(new Date(2024, 3, 10), 'en', 'gregorian', 'full')
 *   // 'Wednesday, April 10, 2024'
 *
 *   formatDate({ year: 1446, month: 9, day: 1 }, 'ar', 'hijri', 'long')
 *   // '١ رمضان ١٤٤٦ هـ'
 */
export function formatDate(date, locale = 'en', calendar = 'hijri', style = 'long') {
  if (!date) return '';

  // Normalize input to a Date object if needed
  let dateObj;
  let hijriDate;

  if (date instanceof Date) {
    dateObj = date;
    hijriDate = gregorianToHijri(
      date.getFullYear(),
      date.getMonth() + 1,
      date.getDate()
    );
  } else if (typeof date === 'object' && date.year && date.month && date.day) {
    // Assume the input is already in the target calendar format
    if (calendar === 'hijri') {
      hijriDate = date;
      // We don't need the Gregorian date for Hijri formatting
      dateObj = null;
    } else {
      // Input is a Gregorian date object
      dateObj = new Date(date.year, date.month - 1, date.day);
      hijriDate = gregorianToHijri(date.year, date.month, date.day);
    }
  } else if (typeof date === 'string' || typeof date === 'number') {
    dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return '';
    hijriDate = gregorianToHijri(
      dateObj.getFullYear(),
      dateObj.getMonth() + 1,
      dateObj.getDate()
    );
  } else {
    return '';
  }

  if (calendar === 'hijri') {
    return formatHijriDate(hijriDate.year, hijriDate.month, hijriDate.day, locale, style);
  }

  if (calendar === 'gregorian') {
    if (!dateObj) {
      // If we only have a Hijri date, we can't format it as Gregorian here
      // without converting back. Fall back to Hijri formatting.
      return formatHijriDate(hijriDate.year, hijriDate.month, hijriDate.day, locale, style);
    }
    return formatDateGregorian(dateObj, locale, style);
  }

  // Dual: return both calendars
  const hijriStr = formatHijriDate(hijriDate.year, hijriDate.month, hijriDate.day, locale, style);
  const gregStr = dateObj ? formatDateGregorian(dateObj, locale, style) : '';
  return `${hijriStr} / ${gregStr}`;
}

/**
 * Format a date showing both Hijri and Gregorian.
 *
 * @param {Date} date - Date to format
 * @param {string} [locale='en'] - Locale code
 * @param {string} [style='long'] - Format style
 * @returns {string} Dual-formatted date string
 *
 * @example
 *   formatDualDate(new Date(2024, 3, 10), 'en')
 *   // '1 Shawwal 1446 AH / April 10, 2024'
 */
export function formatDualDate(date, locale = 'en', style = 'long') {
  return formatDate(date, locale, 'dual', style);
}

// ──────────────────────────────────────────────────────────────────────────────
// Function Utilities
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Create a debounced version of a function.
 *
 * The debounced function will only execute after the specified delay has passed
 * since the last invocation. Useful for search inputs, resize handlers, etc.
 *
 * @param {Function} fn - Function to debounce
 * @param {number} [delay=300] - Delay in milliseconds
 * @returns {Function} Debounced function with a `.cancel()` method
 *
 * @example
 *   const debouncedSearch = debounce((query) => search(query), 300);
 *   input.addEventListener('input', (e) => debouncedSearch(e.target.value));
 *   // To cancel a pending execution:
 *   debouncedSearch.cancel();
 */
export function debounce(fn, delay = 300) {
  if (typeof fn !== 'function') {
    throw new TypeError('First argument must be a function');
  }

  let timeoutId = null;

  const debounced = function (...args) {
    // Clear any pending execution
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }

    // Schedule new execution
    timeoutId = setTimeout(() => {
      timeoutId = null;
      fn.apply(this, args);
    }, delay);
  };

  /**
   * Cancel any pending debounced execution.
   */
  debounced.cancel = function () {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  return debounced;
}

/**
 * Create a throttled version of a function.
 *
 * The throttled function executes at most once per specified interval.
 * Unlike debounce, throttle guarantees regular execution at the interval rate.
 * Useful for scroll handlers, mousemove, etc.
 *
 * @param {Function} fn - Function to throttle
 * @param {number} [interval=300] - Minimum interval between executions in ms
 * @returns {Function} Throttled function with a `.cancel()` method
 *
 * @example
 *   const throttledScroll = throttle(handleScroll, 100);
 *   window.addEventListener('scroll', throttledScroll);
 */
export function throttle(fn, interval = 300) {
  if (typeof fn !== 'function') {
    throw new TypeError('First argument must be a function');
  }

  let lastExecutionTime = 0;
  let timeoutId = null;

  const throttled = function (...args) {
    const now = Date.now();
    const elapsed = now - lastExecutionTime;

    if (elapsed >= interval) {
      // Enough time has passed; execute immediately
      lastExecutionTime = now;
      fn.apply(this, args);
    } else if (timeoutId === null) {
      // Schedule execution for the end of the current interval
      timeoutId = setTimeout(() => {
        lastExecutionTime = Date.now();
        timeoutId = null;
        fn.apply(this, args);
      }, interval - elapsed);
    }
  };

  /**
   * Cancel any pending throttled execution.
   */
  throttled.cancel = function () {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    lastExecutionTime = 0;
  };

  return throttled;
}

// ──────────────────────────────────────────────────────────────────────────────
// String Utilities
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Convert a string to a URL-friendly slug.
 *
 * Transforms the input to lowercase, replaces non-alphanumeric characters
 * with hyphens, collapses multiple hyphens, and trims leading/trailing hyphens.
 * Handles Arabic and Urdu characters by transliterating common patterns.
 *
 * @param {string} text - Text to slugify
 * @param {object} [options={}] - Slugify options
 * @param {string} [options.separator='-'] - Word separator character
 * @param {boolean} [options.transliterate=false] - Transliterate Arabic/Urdu to Latin
 * @returns {string} URL-safe slug
 *
 * @example
 *   slugify('Eid al-Fitr')           // 'eid-al-fitr'
 *   slugify('عيد الفطر')             // 'عيد-الفطر'
 *   slugify('عید الفطر', { transliterate: true }) // 'eid-al-fitr'
 */
export function slugify(text, options = {}) {
  if (typeof text !== 'string') return '';

  const { separator = '-', transliterate = false } = options;

  let str = text.trim();

  // Basic Arabic/Urdu transliteration map
  if (transliterate) {
    const transliterationMap = {
      'عيد': 'eid',
      'الفطر': 'al-fitr',
      'الأضحى': 'al-adha',
      'رمضان': 'ramadan',
      'محرم': 'muharram',
      'صفر': 'safar',
      'رجب': 'rajab',
      'شعبان': 'shaban',
      'شوال': 'shawwal',
      'قدر': 'qadr',
      'عاشوراء': 'ashura',
      'مولد': 'mawlid',
      'اسراء': 'isra',
      'معراج': 'miraj',
      'عرفہ': 'arafah',
      'عرفة': 'arafah',
      'عید': 'eid',
      'فطر': 'fitr',
      'اضحی': 'adha',
      'اضحى': 'adha',
    };

    for (const [arabic, latin] of Object.entries(transliterationMap)) {
      str = str.replace(new RegExp(arabic, 'g'), latin);
    }
  }

  // Convert to lowercase (for Latin characters)
  str = str.toLowerCase();

  // Replace spaces with separator
  str = str.replace(/\s+/g, separator);

  // Remove non-word characters (except separator and Unicode letters)
  // Keep Arabic/Urdu characters (Unicode ranges: 0600-06FF, 0750-077F, FB50-FDFF, FE70-FEFF)
  str = str.replace(/[^\w\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF-]/g, '');

  // Collapse multiple separators
  const escapedSep = separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  str = str.replace(new RegExp(`${escapedSep}+`, 'g'), separator);

  // Trim separators from start and end
  str = str.replace(new RegExp(`^${escapedSep}|${escapedSep}$`, 'g'), '');

  return str;
}

// ──────────────────────────────────────────────────────────────────────────────
// Schema.org Structured Data
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Generate Schema.org structured data for the Ummah Calendar.
 *
 * Produces JSON-LD markup for search engine optimization,
 * helping Google and other search engines understand the calendar content.
 *
 * @param {object} [options={}] - Schema.org data options
 * @param {string} [options.siteUrl] - Base URL of the site
 * @param {string} [options.lang='en'] - Current language
 * @param {object} [options.hijriDate] - Current Hijri date { year, month, day }
 * @param {object} [options.gregorianDate] - Current Gregorian date
 * @param {Array} [options.holidays] - Upcoming holidays
 * @returns {object} Schema.org JSON-LD object
 *
 * @example
 *   const schema = generateSchemaOrg({
 *     siteUrl: 'https://ummah.calendar',
 *     lang: 'en',
 *     hijriDate: { year: 1446, month: 9, day: 15 },
 *   });
 *   // Insert into page: <script type="application/ld+json">{JSON.stringify(schema)}</script>
 */
export function generateSchemaOrg(options = {}) {
  const {
    siteUrl = '',
    lang = 'en',
    hijriDate = null,
    gregorianDate = null,
    holidays = [],
  } = options;

  const baseSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: t('meta.og_title'),
    description: t('meta.description'),
    url: siteUrl,
    applicationCategory: 'UtilityApplication',
    operatingSystem: 'Web',
    inLanguage: lang,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  // Add calendar-specific schema if date data is available
  if (hijriDate) {
    baseSchema.about = {
      '@type': 'Thing',
      name: `Islamic Hijri Calendar - ${hijriDate.year} AH`,
      description: `Islamic calendar for the year ${hijriDate.year} AH`,
    };
  }

  // Add holiday events as Schema.org Events
  if (holidays.length > 0) {
    baseSchema.subjectOf = holidays.map((holiday) => ({
      '@type': 'Event',
      name: holiday.name,
      startDate: holiday.gregorianDate
        ? `${holiday.gregorianDate.year}-${String(holiday.gregorianDate.month).padStart(2, '0')}-${String(holiday.gregorianDate.day).padStart(2, '0')}`
        : undefined,
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
    }));
  }

  // Add BreadcrumbList for navigation
  baseSchema.breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: t('nav.home'),
        item: siteUrl,
      },
    ],
  };

  return baseSchema;
}

/**
 * Generate Schema.org Event structured data for a specific Islamic holiday.
 *
 * @param {object} holiday - Holiday data
 * @param {string} holiday.name - Holiday name
 * @param {object} holiday.gregorianDate - Gregorian date { year, month, day }
 * @param {string} [holiday.description] - Holiday description
 * @param {string} [siteUrl=''] - Base site URL
 * @returns {object} Schema.org Event JSON-LD object
 */
export function generateHolidaySchema(holiday, siteUrl = '') {
  const dateStr = holiday.gregorianDate
    ? `${holiday.gregorianDate.year}-${String(holiday.gregorianDate.month).padStart(2, '0')}-${String(holiday.gregorianDate.day).padStart(2, '0')}`
    : '';

  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: holiday.name,
    startDate: dateStr,
    endDate: dateStr,
    description: holiday.description || `Islamic holiday: ${holiday.name}`,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    organizer: {
      '@type': 'Organization',
      name: 'Ummah Calendar',
      url: siteUrl,
    },
  };
}

// ──────────────────────────────────────────────────────────────────────────────
// Open Graph Meta Tags
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Generate Open Graph meta tag data for the current page.
 *
 * Returns an object with OG property names and values, ready to be
 * rendered as <meta> tags in the document head.
 *
 * @param {object} [options={}] - Open Graph options
 * @param {string} [options.title] - Page title (defaults to site title)
 * @param {string} [options.description] - Page description
 * @param {string} [options.url] - Canonical page URL
 * @param {string} [options.image] - OG image URL
 * @param {string} [options.type='website'] - OG type
 * @param {string} [options.lang='en'] - Current language
 * @param {object} [options.hijriDate] - Current Hijri date for context
 * @returns {Array<{ property: string, content: string }>} Array of OG meta tag objects
 *
 * @example
 *   const ogTags = generateOpenGraph({
 *     title: 'Eid al-Fitr 1446 AH',
 *     url: 'https://ummah.calendar/en/holidays/eid-al-fitr',
 *     image: 'https://ummah.calendar/images/eid-og.jpg',
 *   });
 *   ogTags.forEach(tag => {
 *     // <meta property={tag.property} content={tag.content} />
 *   });
 */
export function generateOpenGraph(options = {}) {
  const {
    title,
    description,
    url,
    image,
    type = 'website',
    lang = 'en',
    hijriDate = null,
  } = options;

  const ogTitle = title || t('meta.og_title');
  const ogDescription = description || t('meta.og_description');
  const ogLocale = lang === 'ar' ? 'ar_SA' : lang === 'ur' ? 'ur_PK' : 'en_US';

  const tags = [
    { property: 'og:title', content: ogTitle },
    { property: 'og:description', content: ogDescription },
    { property: 'og:type', content: type },
    { property: 'og:locale', content: ogLocale },
    { property: 'og:site_name', content: 'Ummah Calendar' },
  ];

  // Add alternate locales
  const alternateLocales = {
    en: ['ar_SA', 'ur_PK'],
    ar: ['en_US', 'ur_PK'],
    ur: ['en_US', 'ar_SA'],
  };

  if (alternateLocales[lang]) {
    alternateLocales[lang].forEach((locale) => {
      tags.push({ property: 'og:locale:alternate', content: locale });
    });
  }

  // Add URL if provided
  if (url) {
    tags.push({ property: 'og:url', content: url });
  }

  // Add image if provided
  if (image) {
    tags.push({ property: 'og:image', content: image });
    tags.push({ property: 'og:image:alt', content: ogTitle });
    tags.push({ property: 'og:image:type', content: 'image/jpeg' });
  }

  // Add Twitter Card tags
  tags.push({ property: 'twitter:card', content: image ? 'summary_large_image' : 'summary' });
  tags.push({ property: 'twitter:title', content: ogTitle });
  tags.push({ property: 'twitter:description', content: ogDescription });
  if (image) {
    tags.push({ property: 'twitter:image', content: image });
  }

  return tags;
}

/**
 * Render Open Graph meta tags as HTML string.
 *
 * @param {object} options - Same options as generateOpenGraph
 * @returns {string} HTML string with <meta> tags
 */
export function renderOpenGraphTags(options = {}) {
  const tags = generateOpenGraph(options);
  return tags
    .map((tag) => `<meta property="${tag.property}" content="${escapeHtml(tag.content)}" />`)
    .join('\n');
}

// ──────────────────────────────────────────────────────────────────────────────
// HTML Helpers
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Escape HTML special characters to prevent XSS.
 *
 * @param {string} str - String to escape
 * @returns {string} Escaped string safe for HTML insertion
 */
export function escapeHtml(str) {
  if (typeof str !== 'string') return '';

  const escapeMap = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };

  return str.replace(/[&<>"']/g, (char) => escapeMap[char]);
}

/**
 * Truncate a string to a maximum length, adding an ellipsis if truncated.
 *
 * Respects word boundaries when possible.
 *
 * @param {string} str - String to truncate
 * @param {number} [maxLength=100] - Maximum length including ellipsis
 * @param {string} [suffix='...'] - Suffix to append when truncated
 * @returns {string} Truncated string
 */
export function truncate(str, maxLength = 100, suffix = '...') {
  if (typeof str !== 'string') return '';
  if (str.length <= maxLength) return str;

  const truncatedLength = maxLength - suffix.length;
  if (truncatedLength <= 0) return suffix;

  // Try to break at a word boundary
  let breakIndex = str.lastIndexOf(' ', truncatedLength);
  if (breakIndex === -1 || breakIndex < truncatedLength * 0.5) {
    breakIndex = truncatedLength;
  }

  return str.substring(0, breakIndex) + suffix;
}

// ──────────────────────────────────────────────────────────────────────────────
// URL & Path Helpers
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Build a localized URL path.
 *
 * @param {string} path - Path without language prefix (e.g., '/calendar')
 * @param {string} [lang] - Language code (defaults to current language)
 * @returns {string} Localized path (e.g., '/en/calendar')
 */
export function localizedPath(path, lang) {
  const language = lang || getCurrentLanguage();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `/${language}${cleanPath}`;
}

/**
 * Parse query parameters from a URL string.
 *
 * @param {string} [url] - URL string (defaults to current URL)
 * @returns {object} Key-value pairs of query parameters
 */
export function parseQueryParams(url) {
  let searchString;

  if (url) {
    try {
      searchString = new URL(url).search;
    } catch {
      // If it's just a query string
      searchString = url.startsWith('?') ? url : '';
    }
  } else if (typeof window !== 'undefined' && window.location) {
    searchString = window.location.search;
  } else {
    return {};
  }

  const params = {};
  const searchParams = new URLSearchParams(searchString);

  for (const [key, value] of searchParams.entries()) {
    params[key] = value;
  }

  return params;
}

// ──────────────────────────────────────────────────────────────────────────────
// Device & Environment Detection
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Check if the current environment is a Cloudflare Worker.
 *
 * @returns {boolean} True if running in a Worker
 */
export function isWorker() {
  return typeof globalThis.caches !== 'undefined' && typeof window === 'undefined';
}

/**
 * Check if the current environment is a browser.
 *
 * @returns {boolean} True if running in a browser
 */
export function isBrowser() {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

/**
 * Check if the user prefers reduced motion.
 *
 * @returns {boolean} True if reduced motion is preferred
 */
export function prefersReducedMotion() {
  if (!isBrowser()) return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches || false;
}

/**
 * Check if the user prefers dark color scheme.
 *
 * @returns {boolean} True if dark mode is preferred
 */
export function prefersDarkMode() {
  if (!isBrowser()) return false;
  return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches || false;
}
