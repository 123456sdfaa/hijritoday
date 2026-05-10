#!/usr/bin/env node
/**
 * Build all runtime data artefacts:
 *
 *   1. public/assets/data/hijritoday.sqlite
 *      — a real single-file SQLite database (opened with any SQLite tool).
 *
 *   2. src/generated/db-index.js
 *      — a tree-shakeable JS module with the same rows, used by the Worker
 *        at runtime. This keeps the Worker zero-dependency (no wasm, no
 *        Durable Object, no D1) while the canonical data lives in the
 *        SQLite file above.
 */
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCHEMA_SQL } from '../src/do/schema.js';
import { SEED_DATA } from '../src/do/seed-data.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// ─── 1) Build SQLite file ────────────────────────────────────────────────
const dataDir = path.join(root, 'public', 'assets', 'data');
fs.mkdirSync(dataDir, { recursive: true });
const sqlitePath = path.join(dataDir, 'hijritoday.sqlite');
if (fs.existsSync(sqlitePath)) fs.unlinkSync(sqlitePath);

const db = new Database(sqlitePath);
db.pragma('journal_mode = DELETE');
db.pragma('page_size = 4096');
db.exec(SCHEMA_SQL);

const tx = db.transaction(() => {
  const E = db.prepare(`INSERT OR IGNORE INTO events
    (title, slug, hijri_month, hijri_day, description, significance, is_recurring)
    VALUES (@title, @slug, @hijri_month, @hijri_day, @description, @significance, 1)`);
  for (const e of SEED_DATA.events) E.run({
    title: e.title, slug: e.slug, hijri_month: e.hijri_month, hijri_day: e.hijri_day,
    description: e.description ?? null, significance: e.significance ?? 'minor',
  });

  const H = db.prepare(`INSERT OR IGNORE INTO historical_events
    (title, event_date, hijri_date, year, description, region, category)
    VALUES (@title, @event_date, @hijri_date, @year, @description, @region, @category)`);
  for (const h of SEED_DATA.historical_events) H.run({
    title: h.title, event_date: h.event_date, hijri_date: h.hijri_date ?? null,
    year: h.year ?? null, description: h.description,
    region: h.region ?? null, category: h.category ?? 'general',
  });

  const F = db.prepare(`INSERT OR IGNORE INTO figures
    (name, slug, birth_date, death_date, bio, achievements, category,
     image_url, birthday_month, birthday_day, has_specific_birthday)
    VALUES (@name, @slug, @birth_date, @death_date, @bio, @achievements, @category,
            @image_url, @birthday_month, @birthday_day, @has_specific_birthday)`);
  for (const f of SEED_DATA.figures) F.run({
    name: f.name, slug: f.slug, birth_date: f.birth_date ?? null,
    death_date: f.death_date ?? null, bio: f.bio ?? null,
    achievements: f.achievements ? JSON.stringify(f.achievements) : null,
    category: f.category ?? 'scholar',
    image_url: f.image_url ?? null,
    birthday_month: f.birthday_month ?? null,
    birthday_day: f.birthday_day ?? null,
    has_specific_birthday: f.has_specific_birthday ? 1 : 0,
  });

  const T = db.prepare(`INSERT OR IGNORE INTO translations
    (entity_type, entity_id, language_code, field, translated_text)
    VALUES (@entity_type, @entity_id, @language_code, @field, @translated_text)`);
  for (const t of (SEED_DATA.translations || [])) T.run({
    entity_type: t.entity_type, entity_id: t.entity_id,
    language_code: t.language_code, field: t.field,
    translated_text: t.translated_text,
  });

  if (SEED_DATA.daily_verses && SEED_DATA.daily_verses.length) {
    const V = db.prepare(`INSERT OR IGNORE INTO daily_verses
      (id, surah, ayah, arabic, en, ur, surah_name_en, surah_name_ar, surah_name_ur,
       ms, surah_name_ms, fr, surah_name_fr, tr, surah_name_tr)
      VALUES (@id, @surah, @ayah, @arabic, @en, @ur, @surah_name_en, @surah_name_ar, @surah_name_ur,
              @ms, @surah_name_ms, @fr, @surah_name_fr, @tr, @surah_name_tr)`);
    for (const v of SEED_DATA.daily_verses) V.run({
      id: v.id, surah: v.surah, ayah: v.ayah,
      arabic: v.arabic, en: v.en, ur: v.ur ?? null,
      surah_name_en: v.surah_name_en, surah_name_ar: v.surah_name_ar, surah_name_ur: v.surah_name_ur ?? null,
      ms: v.ms ?? null, surah_name_ms: v.surah_name_ms ?? null,
      fr: v.fr ?? null, surah_name_fr: v.surah_name_fr ?? null,
      tr: v.tr ?? null, surah_name_tr: v.surah_name_tr ?? null,
    });
  }

  if (SEED_DATA.daily_hadiths && SEED_DATA.daily_hadiths.length) {
    const D = db.prepare(`INSERT OR IGNORE INTO daily_hadiths
      (id, ar, en, enNarrator, ref)
      VALUES (@id, @ar, @en, @enNarrator, @ref)`);
    for (const h of SEED_DATA.daily_hadiths) D.run({
      id: h.id, ar: h.ar, en: h.en, enNarrator: h.enNarrator ?? null, ref: h.ref,
    });
  }
});
tx();

// Rebuild index tables using the IDs assigned by SQLite (they match the
// order of insertion above, but we re-query to be safe).
const rows = {
  events: db.prepare('SELECT * FROM events ORDER BY id').all(),
  historical_events: db.prepare('SELECT * FROM historical_events ORDER BY id').all(),
  figures: db.prepare('SELECT * FROM figures ORDER BY id').all(),
  translations: db.prepare('SELECT * FROM translations ORDER BY id').all(),
};

db.exec('VACUUM');
db.close();

console.log('→', path.relative(root, sqlitePath),
  `(${(fs.statSync(sqlitePath).size/1024).toFixed(1)} KB)`);
console.table({
  events: rows.events.length,
  historical_events: rows.historical_events.length,
  figures: rows.figures.length,
  translations: rows.translations.length,
});

// ─── 2) Build JS index module ────────────────────────────────────────────
const genDir = path.join(root, 'src', 'generated');
fs.mkdirSync(genDir, { recursive: true });
const indexPath = path.join(genDir, 'db-index.js');

const banner = `/**
 * AUTO-GENERATED by scripts/build-data.mjs — do not edit by hand.
 *
 * Runtime copy of the HijriToday dataset. Backed by
 * public/assets/data/hijritoday.sqlite which is the canonical artefact and
 * is also served to users who want the raw SQLite file.
 *
 * Kept intentionally JSON-shaped to avoid pulling sql.js / WASM into the
 * Workers bundle.
 */
/* eslint-disable */
`;

const body = `export const DB = Object.freeze({
  events: ${JSON.stringify(rows.events)},
  historical_events: ${JSON.stringify(rows.historical_events)},
  figures: ${JSON.stringify(rows.figures)},
  translations: ${JSON.stringify(rows.translations)},
  daily_verses: ${JSON.stringify(rows.daily_verses || SEED_DATA.daily_verses || [])},
  daily_hadiths: ${JSON.stringify(rows.daily_hadiths || SEED_DATA.daily_hadiths || [])},
});
`;
fs.writeFileSync(indexPath, banner + body);
console.log('→', path.relative(root, indexPath),
  `(${(fs.statSync(indexPath).size/1024).toFixed(1)} KB)`);
