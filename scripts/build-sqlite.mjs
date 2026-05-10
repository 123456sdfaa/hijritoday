#!/usr/bin/env node
/**
 * Build the HijriToday SQLite database file (consumed at runtime by the
 * Worker via sql.js).
 *
 * Reads:
 *   src/do/schema.js      — CREATE TABLE statements
 *   src/do/seed-data.js   — events / historical_events / figures / translations
 *
 * Writes:
 *   public/assets/data/hijritoday.sqlite  — a real SQLite file
 *
 * The Worker loads this file through the `ASSETS` binding and opens it in
 * memory with sql.js. This completely avoids Durable Objects, D1, and any
 * paid Cloudflare feature.
 */
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCHEMA_SQL } from '../src/do/schema.js';
import { SEED_DATA } from '../src/do/seed-data.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'public', 'assets', 'data');
const outFile = path.join(outDir, 'hijritoday.sqlite');

fs.mkdirSync(outDir, { recursive: true });
if (fs.existsSync(outFile)) fs.unlinkSync(outFile);

const db = new Database(outFile);
db.pragma('journal_mode = DELETE'); // keep a single-file artefact
db.pragma('page_size = 4096');

console.log('→ applying schema');
db.exec(SCHEMA_SQL);

const tx = db.transaction(() => {
  const insEvent = db.prepare(`
    INSERT OR IGNORE INTO events
      (title, slug, hijri_month, hijri_day, description, significance, is_recurring)
    VALUES (@title, @slug, @hijri_month, @hijri_day, @description, @significance, 1)`);
  for (const e of SEED_DATA.events) insEvent.run({
    title: e.title, slug: e.slug,
    hijri_month: e.hijri_month, hijri_day: e.hijri_day,
    description: e.description ?? null,
    significance: e.significance ?? 'minor',
  });

  const insHist = db.prepare(`
    INSERT OR IGNORE INTO historical_events
      (title, event_date, hijri_date, year, description, region, category)
    VALUES (@title, @event_date, @hijri_date, @year, @description, @region, @category)`);
  for (const h of SEED_DATA.historical_events) insHist.run({
    title: h.title, event_date: h.event_date,
    hijri_date: h.hijri_date ?? null,
    year: h.year ?? null,
    description: h.description,
    region: h.region ?? null,
    category: h.category ?? 'general',
  });

  const insFig = db.prepare(`
    INSERT OR IGNORE INTO figures
      (name, slug, birth_date, death_date, bio, achievements, category,
       image_url, birthday_month, birthday_day, has_specific_birthday)
    VALUES (@name, @slug, @birth_date, @death_date, @bio, @achievements, @category,
            @image_url, @birthday_month, @birthday_day, @has_specific_birthday)`);
  for (const f of SEED_DATA.figures) insFig.run({
    name: f.name, slug: f.slug,
    birth_date: f.birth_date ?? null,
    death_date: f.death_date ?? null,
    bio: f.bio ?? null,
    achievements: f.achievements ? JSON.stringify(f.achievements) : null,
    category: f.category ?? 'scholar',
    image_url: f.image_url ?? null,
    birthday_month: f.birthday_month ?? null,
    birthday_day: f.birthday_day ?? null,
    has_specific_birthday: f.has_specific_birthday ? 1 : 0,
  });

  const insTx = db.prepare(`
    INSERT OR IGNORE INTO translations
      (entity_type, entity_id, language_code, field, translated_text)
    VALUES (@entity_type, @entity_id, @language_code, @field, @translated_text)`);
  for (const t of (SEED_DATA.translations || [])) insTx.run({
    entity_type: t.entity_type,
    entity_id: t.entity_id,
    language_code: t.language_code,
    field: t.field,
    translated_text: t.translated_text,
  });
});
tx();

const counts = {
  events: db.prepare('SELECT COUNT(*) c FROM events').get().c,
  historical_events: db.prepare('SELECT COUNT(*) c FROM historical_events').get().c,
  figures: db.prepare('SELECT COUNT(*) c FROM figures').get().c,
  translations: db.prepare('SELECT COUNT(*) c FROM translations').get().c,
};

db.exec('VACUUM');
db.close();

const bytes = fs.statSync(outFile).size;
console.log('→ wrote', path.relative(root, outFile), `(${(bytes/1024).toFixed(1)} KB)`);
console.table(counts);
