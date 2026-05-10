# Changelog

## v2.0.0 — 2026-04-27

### Highlights

* **Architecture.** Replaced the Cloudflare D1 binding with a **Durable
  Object backed by native SQLite** (`new_sqlite_classes` migration). The
  relational schema (events, historical_events, figures, translations) is
  unchanged — only the transport layer moved. This preserves single-file
  SQLite semantics while removing the project's dependency on D1.
* **PDF download.** New endpoint `GET /api/download-pdf?year=YYYY` renders
  the printable `/pdf-calendar.html` template via **Cloudflare Browser
  Rendering**, stamps it with the HijriToday logo + URL, and caches the
  result in **R2** (`hijritoday-pdf-cache`) so subsequent downloads are
  served from cache.
* **Widget API & embed script.**
  * `GET /api/widget/today?lang=…&offset=-2..+2&theme=…&format=json|html`
    returns today's Gregorian + Hijri date, with optional ±2-day offset,
    language (EN / AR / UR) and theme (light / dark / auto).
  * `GET /api/widget/embed.js` serves a dependency-free script that mounts
    the HTML widget inside any `[data-hijritoday-widget]` element on a
    third-party site.
  * New `/widget.html` page provides a live preview, parameter picker, and
    copy-to-clipboard embed code.

### Bug fixes

* **Calendar "12.5" rendering glitch.** The day cells now use explicit
  `day-cell-primary` / `day-cell-secondary` block elements with distinct
  sizes, colours and a small vertical gap. Hijri and Gregorian numbers
  can no longer be visually misread as a decimal.
* **RTL regressions.** Appended `html[dir="rtl"]` overrides to
  `styles.css` (mr/ml swap, tabular-nums, forced LTR inside day-cells).
* **Date-converter validation.** Invalid Gregorian dates (e.g. 2026-02-30)
  and Hijri dates (e.g. 1446-02-30) are now rejected with an inline error
  message instead of silently producing a garbage conversion. Algorithm
  note added to the UI.
* **Hero UI layering.** Added a dedicated "Download YYYY PDF" CTA between
  existing hero buttons; href is resolved at runtime to the current year.

### Developer experience

* `npm run deploy:prod`, `deploy:staging`, `seed:remote` scripts.
* `scripts/test-core.mjs` — pure-Node smoke tests for the Hijri algorithm,
  widget-param sanitisation, and converter validators. Runs offline, no
  Wrangler required.
* `scripts/extract-seed.mjs` converts the legacy `seed.js` into a single
  `src/do/seed-data.js` bundle shipped with the Worker.
* `DEPLOY.md` — step-by-step Cloudflare deployment runbook.

### Breaking changes

* `wrangler.toml` no longer contains a `[[d1_databases]]` block. Any
  deploys still pointing at the old D1 binding must be updated.
* `package.json:name` changed from `ummah-calendar` to `hijritoday`.
  Update any CI jobs that pinned the package name.
