/**
 * Bundled SQL schema for the HijriDatabase Durable Object.
 * Kept in sync with `src/db/migrations/001_initial_schema.sql`.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS dates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gregorian_date TEXT NOT NULL UNIQUE,
  hijri_day INTEGER NOT NULL,
  hijri_month INTEGER NOT NULL,
  hijri_year INTEGER NOT NULL,
  day_of_week INTEGER NOT NULL,
  hijri_day_name TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_dates_gregorian ON dates(gregorian_date);
CREATE INDEX IF NOT EXISTS idx_dates_hijri ON dates(hijri_year, hijri_month, hijri_day);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  hijri_month INTEGER NOT NULL,
  hijri_day INTEGER NOT NULL,
  description TEXT,
  significance TEXT DEFAULT 'minor',
  is_recurring INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_events_hijri ON events(hijri_month, hijri_day);
CREATE INDEX IF NOT EXISTS idx_events_slug ON events(slug);

CREATE TABLE IF NOT EXISTS historical_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  event_date TEXT NOT NULL,
  hijri_date TEXT,
  year INTEGER,
  description TEXT NOT NULL,
  region TEXT,
  category TEXT DEFAULT 'general',
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_history_date ON historical_events(event_date);
CREATE INDEX IF NOT EXISTS idx_history_category ON historical_events(category);

CREATE TABLE IF NOT EXISTS figures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  birth_date TEXT,
  death_date TEXT,
  bio TEXT,
  achievements TEXT,
  category TEXT DEFAULT 'scholar',
  image_url TEXT,
  birthday_month INTEGER,
  birthday_day INTEGER,
  has_specific_birthday INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_figures_slug ON figures(slug);
CREATE INDEX IF NOT EXISTS idx_figures_category ON figures(category);
CREATE INDEX IF NOT EXISTS idx_figures_birth ON figures(birth_date);
CREATE INDEX IF NOT EXISTS idx_figures_birthday ON figures(birthday_month, birthday_day);

CREATE TABLE IF NOT EXISTS translations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_id INTEGER NOT NULL,
  language_code TEXT NOT NULL,
  field TEXT NOT NULL,
  translated_text TEXT NOT NULL,
  UNIQUE(entity_type, entity_id, language_code, field)
);
CREATE INDEX IF NOT EXISTS idx_translations_entity ON translations(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_translations_lang ON translations(language_code);

CREATE TABLE IF NOT EXISTS seo_pages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  language_code TEXT DEFAULT 'en',
  canonical_url TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_seo_slug ON seo_pages(slug);

CREATE TABLE IF NOT EXISTS daily_verses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  surah INTEGER NOT NULL,
  ayah INTEGER NOT NULL,
  arabic TEXT NOT NULL,
  en TEXT NOT NULL,
  ur TEXT,
  surah_name_en TEXT NOT NULL,
  surah_name_ar TEXT NOT NULL,
  surah_name_ur TEXT,
  ms TEXT,
  surah_name_ms TEXT,
  fr TEXT,
  surah_name_fr TEXT,
  tr TEXT,
  surah_name_tr TEXT
);

CREATE TABLE IF NOT EXISTS daily_hadiths (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ar TEXT NOT NULL,
  en TEXT NOT NULL,
  enNarrator TEXT,
  ref TEXT NOT NULL
);
`;
