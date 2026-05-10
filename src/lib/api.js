/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Ummah Calendar — API Client
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * Provides a centralized API client for all Ummah Calendar data fetching.
 * Includes base URL handling, error handling, response caching via localStorage,
 * and typed methods for each API endpoint.
 *
 * Designed to work in both browser and Cloudflare Workers environments.
 *
 * @module api
 */

import { detectLanguage } from './i18n.js';

// ──────────────────────────────────────────────────────────────────────────────
// Configuration
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Base URL for the API. In development, this points to the local Wrangler dev server.
 * In production, it is derived from the current origin.
 */
const API_BASE_URL = typeof window !== 'undefined' && window.location
  ? `${window.location.origin}/api`
  : '/api';

/**
 * Default cache time-to-live in milliseconds (5 minutes).
 */
const DEFAULT_CACHE_TTL = 5 * 60 * 1000;

/**
 * Maximum age for stale-while-revalidate caching (30 minutes).
 */
const STALE_WHILE_REVALIDATE_TTL = 30 * 60 * 1000;

/**
 * Cache key prefix to avoid collisions with other localStorage data.
 */
const CACHE_PREFIX = 'ummah_cal_';

// ──────────────────────────────────────────────────────────────────────────────
// Custom Error Classes
// ──────────────────────────────────────────────────────────────────────────────

/**
 * API error with status code and response data.
 */
export class ApiError extends Error {
  /**
   * @param {string} message - Error message
   * @param {number} status - HTTP status code
   * @param {object} [data] - Response body data
   */
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/**
 * Network error for connection failures.
 */
export class NetworkError extends Error {
  constructor(message = 'Network request failed') {
    super(message);
    this.name = 'NetworkError';
  }
}

/**
 * Cache error for localStorage issues.
 */
export class CacheError extends Error {
  constructor(message = 'Cache operation failed') {
    super(message);
    this.name = 'CacheError';
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Cache Layer
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Check if localStorage is available.
 *
 * @returns {boolean} True if localStorage is accessible
 */
function isLocalStorageAvailable() {
  try {
    if (typeof localStorage === 'undefined') return false;
    const testKey = '__ummah_cache_test__';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get a cached response by key.
 *
 * Implements stale-while-revalidate: returns stale data immediately
 * if within the extended TTL window, but signals that revalidation is needed.
 *
 * @param {string} key - Cache key
 * @returns {{ data: any, isStale: boolean }|null} Cached data and staleness flag, or null
 */
function getCached(key) {
  if (!isLocalStorageAvailable()) return null;

  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;

    const cached = JSON.parse(raw);
    const now = Date.now();
    const age = now - cached.timestamp;

    // Data is fresh
    if (age < DEFAULT_CACHE_TTL) {
      return { data: cached.data, isStale: false };
    }

    // Data is stale but within revalidation window
    if (age < STALE_WHILE_REVALIDATE_TTL) {
      return { data: cached.data, isStale: true };
    }

    // Data is too old; remove it
    localStorage.removeItem(CACHE_PREFIX + key);
    return null;
  } catch {
    return null;
  }
}

/**
 * Store a response in the cache.
 *
 * @param {string} key - Cache key
 * @param {any} data - Data to cache
 * @returns {boolean} True if caching succeeded
 */
function setCached(key, data) {
  if (!isLocalStorageAvailable()) return false;

  try {
    const entry = {
      data,
      timestamp: Date.now(),
    };
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
    return true;
  } catch {
    // localStorage might be full; try clearing old entries
    try {
      clearExpiredCache();
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ data, timestamp: Date.now() }));
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Remove a specific cache entry.
 *
 * @param {string} key - Cache key to remove
 */
function removeCached(key) {
  if (!isLocalStorageAvailable()) return;
  try {
    localStorage.removeItem(CACHE_PREFIX + key);
  } catch {
    // Silently fail
  }
}

/**
 * Clear all expired cache entries.
 */
function clearExpiredCache() {
  if (!isLocalStorageAvailable()) return;

  try {
    const now = Date.now();
    const keysToRemove = [];

    for (let i = 0; i < localStorage.length; i++) {
      const storageKey = localStorage.key(i);
      if (storageKey && storageKey.startsWith(CACHE_PREFIX)) {
        try {
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            const cached = JSON.parse(raw);
            if (now - cached.timestamp > STALE_WHILE_REVALIDATE_TTL) {
              keysToRemove.push(storageKey);
            }
          }
        } catch {
          keysToRemove.push(storageKey);
        }
      }
    }

    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Silently fail
  }
}

/**
 * Clear all Ummah Calendar cache entries.
 */
export function clearAllCache() {
  if (!isLocalStorageAvailable()) return;

  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const storageKey = localStorage.key(i);
      if (storageKey && storageKey.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(storageKey);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // Silently fail
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Core Fetch Wrapper
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Active request deduplication map.
 * Prevents duplicate in-flight requests for the same URL.
 * @type {Map<string, Promise>}
 */
const activeRequests = new Map();

/**
 * Make an API request with caching, error handling, and request deduplication.
 *
 * @param {string} endpoint - API endpoint path (without base URL)
 * @param {object} [options={}] - Fetch options
 * @param {string} [options.method='GET'] - HTTP method
 * @param {object} [options.headers={}] - Additional headers
 * @param {any} [options.body=null] - Request body
 * @param {number} [options.cacheTTL=DEFAULT_CACHE_TTL] - Cache TTL in ms (0 to disable)
 * @param {boolean} [options.deduplicate=true] - Deduplicate identical in-flight requests
 * @returns {Promise<any>} Parsed response data
 */
async function apiRequest(endpoint, options = {}) {
  const {
    method = 'GET',
    headers = {},
    body = null,
    cacheTTL = DEFAULT_CACHE_TTL,
    deduplicate = true,
  } = options;

  const url = `${API_BASE_URL}${endpoint}`;
  const cacheKey = `${method}:${url}:${body ? JSON.stringify(body) : ''}`;

  // For GET requests, check the cache first
  if (method === 'GET' && cacheTTL > 0) {
    const cached = getCached(cacheKey);
    if (cached) {
      // If stale, trigger background revalidation but return stale data
      if (cached.isStale) {
        apiRequest(endpoint, { ...options, cacheTTL: 0, deduplicate: false })
          .then((freshData) => setCached(cacheKey, freshData))
          .catch(() => { /* Background revalidation failed; stale data is still valid */ });
      }
      return cached.data;
    }
  }

  // Deduplicate identical in-flight requests
  if (deduplicate && method === 'GET' && activeRequests.has(cacheKey)) {
    return activeRequests.get(cacheKey);
  }

  // Build fetch options
  const fetchOptions = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...headers,
    },
  };

  if (body && method !== 'GET') {
    fetchOptions.body = JSON.stringify(body);
  }

  // Create the request promise
  const requestPromise = (async () => {
    let response;

    try {
      response = await fetch(url, fetchOptions);
    } catch (error) {
      throw new NetworkError(
        `Failed to connect to API: ${error.message || 'Unknown network error'}`
      );
    }

    // Parse the response body
    let data;
    const contentType = response.headers.get('content-type') || '';

    try {
      if (contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }
    } catch {
      throw new ApiError('Failed to parse API response', response.status);
    }

    // Handle HTTP errors
    if (!response.ok) {
      const message = data?.message || data?.error || `HTTP ${response.status}`;
      throw new ApiError(message, response.status, data);
    }

    // Cache successful GET responses
    if (method === 'GET' && cacheTTL > 0) {
      setCached(cacheKey, data);
    }

    return data;
  })();

  // Track in-flight request for deduplication
  if (deduplicate && method === 'GET') {
    activeRequests.set(cacheKey, requestPromise);
    requestPromise.finally(() => activeRequests.delete(cacheKey));
  }

  return requestPromise;
}

// ──────────────────────────────────────────────────────────────────────────────
// API Methods
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Fetch today's calendar data (Hijri date, Gregorian date, holidays, events).
 *
 * @param {string} [lang] - Language code (defaults to detected language)
 * @returns {Promise<{ hijri: object, gregorian: object, holidays: Array, events: Array }>}
 */
export async function fetchToday(lang) {
  const language = lang || detectLanguage();
  return apiRequest(`/today?lang=${language}`);
}

/**
 * Fetch calendar data for a specific Hijri month.
 *
 * @param {number} hijriMonth - Hijri month (1-12)
 * @param {number} [hijriYear] - Hijri year (defaults to current year)
 * @param {string} [lang] - Language code
 * @returns {Promise<{ month: number, year: number, days: Array, holidays: Array }>}
 */
export async function fetchCalendar(hijriMonth, hijriYear, lang) {
  const language = lang || detectLanguage();
  const params = new URLSearchParams({ lang: language });
  if (hijriMonth) params.set('month', hijriMonth);
  if (hijriYear) params.set('year', hijriYear);

  return apiRequest(`/calendar?${params.toString()}`);
}

/**
 * Fetch Islamic events for a given date range or month.
 *
 * @param {object} [options={}] - Filter options
 * @param {number} [options.month] - Hijri month filter
 * @param {number} [options.year] - Hijri year filter
 * @param {string} [options.type] - Event type filter ('holiday', 'historical', 'all')
 * @param {string} [lang] - Language code
 * @returns {Promise<Array>} Array of event objects
 */
export async function fetchEvents(options = {}, lang) {
  const language = lang || detectLanguage();
  const params = new URLSearchParams({ lang: language });

  if (options.month) params.set('month', options.month);
  if (options.year) params.set('year', options.year);
  if (options.type) params.set('type', options.type);

  return apiRequest(`/events?${params.toString()}`);
}

/**
 * Fetch historical events that occurred on today's date in Islamic history.
 *
 * @param {string} [lang] - Language code
 * @returns {Promise<Array>} Array of historical event objects
 */
export async function fetchHistoryToday(lang) {
  const language = lang || detectLanguage();
  return apiRequest(`/history/today?lang=${language}`);
}

/**
 * Fetch notable Islamic figures associated with today's date.
 *
 * @param {string} [lang] - Language code
 * @returns {Promise<Array>} Array of figure objects
 */
export async function fetchFiguresToday(lang) {
  const language = lang || detectLanguage();
  return apiRequest(`/figures/today?lang=${language}`);
}

/**
 * Convert a date between Hijri and Gregorian calendars.
 *
 * @param {'hijri'|'gregorian'} from - Source calendar
 * @param {'hijri'|'gregorian'} to - Target calendar
 * @param {{ year: number, month: number, day: number }} date - Date to convert
 * @returns {Promise<{ input: object, output: object }>} Conversion result
 */
export async function convertDate(from, to, date) {
  if (!['hijri', 'gregorian'].includes(from) || !['hijri', 'gregorian'].includes(to)) {
    throw new Error('from/to must be "hijri" or "gregorian"');
  }
  if (from === to) throw new Error('Source and target calendars must differ');
  if (!date || typeof date.year !== 'number' || typeof date.month !== 'number' || typeof date.day !== 'number') {
    throw new Error('date must be { year: number, month: number, day: number }');
  }
  const dateStr = `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
  return apiRequest(`/converter?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${encodeURIComponent(dateStr)}`, {
    cacheTTL: 0,
  });
}

/**
 * Search across holidays, events, and figures.
 *
 * @param {string} query - Search query string
 * @param {object} [options={}] - Search options
 * @param {string} [options.type] - Filter by type ('holiday', 'event', 'figure', 'all')
 * @param {number} [options.limit=20] - Maximum results to return
 * @param {number} [options.offset=0] - Result offset for pagination
 * @param {string} [lang] - Language code
 * @returns {Promise<{ results: Array, total: number, query: string }>} Search results
 */
export async function search(query, options = {}, lang) {
  if (!query || query.trim().length < 2) {
    return { results: [], total: 0, query: query || '' };
  }

  const language = lang || detectLanguage();
  const params = new URLSearchParams({
    q: query.trim(),
    lang: language,
  });

  if (options.type) params.set('type', options.type);
  if (options.limit) params.set('limit', String(options.limit));
  if (options.offset) params.set('offset', String(options.offset));

  return apiRequest(`/search?${params.toString()}`, {
    cacheTTL: 60 * 1000, // Short cache for search results (1 minute)
  });
}

// ──────────────────────────────────────────────────────────────────────────────
// Convenience: Prefetch & Warm Cache
// ──────────────────────────────────────────────────────────────────────────────

/**
 * Prefetch commonly needed data to warm the cache.
 * Call this on initial page load for faster subsequent navigation.
 *
 * @param {string} [lang] - Language code
 * @returns {Promise<void>}
 */
export async function prefetchData(lang) {
  const language = lang || detectLanguage();

  // Fetch today's data in the background (don't await)
  const prefetches = [
    fetchToday(language).catch(() => {}),
    fetchHistoryToday(language).catch(() => {}),
  ];

  await Promise.allSettled(prefetches);
}
