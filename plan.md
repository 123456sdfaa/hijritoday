# HijriToday v3.0 — Feature Plan

## Overview

v2.x focused on stability, security hardening, deduplication of the Hijri algorithm
across the codebase, data integrity (verses/hadiths), and dark-mode widgets.
v3.0 shifts toward **API completeness**, **content depth**, and **developer ecosystem**.

## ✅ Completed (v3.0 P0)

### P0.1 — Wrangler v4 Migration
- Upgraded from wrangler 3.x to 4.90.0
- Deploy commands unchanged: `npx wrangler deploy -e production`

### P0.2 — Multi-language Month Names
- `?lang=en|ar|ur|ms|fr|tr` now works on `/api/today`, `/api/calendar`, `/api/converter`
- Month names returned in requested language using existing `hijriMonthNames()` function

### P0.3 — Dark Mode Auto-Detect
- `theme=auto` accepted by all widget endpoints (today, daily-verse, daily-hadith)
- Embeds `@media(prefers-color-scheme:dark)` CSS for OS-level theme switching
- Widget embed scripts read `data-theme="auto"` attribute from mount elements

### P0.4 — Umm al-Qura Algorithm
- New module `src/lib/hijri-umm-al-qura.js` with embedded MCJDN data for 1356–1500 AH, binary search
- `?algorithm=umm-al-qura` on all date endpoints
- Runtime + static PDF generator support both algorithms
- Default algorithm changed to `umm-al-qura` (from `kuwaiti`)
- **Navbar toggle** (UQ/KW button) injected by app.js, cookie `hijritoday_algo` persists choice
- **Converter**: Umm al-Qura uses API fetch, Kuwaiti uses client-side (fast)
- **Homepage**: Same pattern — client-side for Kuwaiti, API for Umm al-Qura
- **6-language i18n**: converter note text updated to mention both algorithms and toggle

### P0.5 — Date Adjustment UX Fix
- `initHijriAdjustUI` no longer calls `window.location.reload()` — uses `Homepage.init()` (no cold start)
- `_fetchToday` switched from `/api/today` (heavy) to `/api/widget/today?offset=N` (lightweight, correct offset)
- Cookie `hijri_date_adjust` persisted year-long

## 1. High Impact / Quick Wins

### 1.1 Crescent Visibility (Yallop) Algorithm
- Currently has Kuwaiti tabular and Umm al-Qura (KACST).
- Add local crescent-visibility (Yallop) as an alternate conversion module:
  `src/lib/hijri-sighting.js`.
- New API param: `GET /api/converter?from=hijri&to=gregorian&algorithm=yallop`
- **Effort**: 3–5 days.   **Value**: appeals to moon-sighting purists.

### 1.2 Prayer Times by Coordinates
- Most-requested feature for any Islamic utility.
- Well-established formula libraries exist (MuslimSalat, adhan-js, Aladhan).
- New endpoint: `GET /api/prayer-times?lat=21.42&lng=39.83&method=MWL`
- Return Fajr / Sunrise / Dhuhr / Asr / Maghrib / Isha times for today + next day.
- Optional: yearly timetable, Qibla direction.
- **Effort**: 2–4 days.   **Value**: core functionality.

### 1.3 iCal / ICS Subscription Feed
- Let users subscribe to Islamic holidays in Google Calendar / Apple Calendar.
- New endpoint: `GET /api/calendar.ics?year=2026&lang=en`
- Generates VCALENDAR with VEVENT entries from `DATA.events()`.
- Zero runtime overhead — just format existing data.
- **Effort**: 1–2 days.   **Value**: high discoverability, low cost.

### 1.4 Multi-Language Month Names in Main API
- The core `handleToday`/`handleCalendar`/`handleConverter` endpoints only return
  English month names. Widget endpoints already support 6 languages.
- Wire `src/lib/i18n.js` into the main API so `?lang=ar` returns Arabic month names.
- Fix the `fetchToday` client method to actually propagate lang through the full
  response cycle.
- **Effort**: 1 day.   **Value**: removes a known gap.

### 1.5 Expand Daily Verses from 50 to 365
- Currently 50 verses cycled by day-of-year. Goal: one per day, no repeats.
- Source: pull a full Quran JSON dataset into `hadith-json-main/db/`.
- Also add `daily_duas` collection (prophetic supplications).
- Update `schema.js`, `build-data.mjs`, `extract-seed.mjs`.
- **Effort**: 1–2 days.   **Value**: deeper daily content experience.

---

## 2. Medium Impact

### 2.1 Observational Calendar (Real Moon Data)
- Alternative to tabular, using actual crescent sighting data from moon-sighting
  committees or astronomical calculation.
- Requires a data pipeline to ingest monthly moon reports.
- Could start with pre-computed JSON and a cron-triggered Workers job.
- **Effort**: 5–8 days.   **Value**: appeals to those who follow local sightings.

### 2.2 GraphQL Endpoint
- Add `GET/POST /api/graphql` with a lightweight schema.
- Types: `GregorianDate`, `HijriDate`, `Event`, `Figure`, `HistoricalEvent`,
  `DailyVerse`, `DailyHadith`, `ConversionResult`.
- Can use `graphql-yoga` (Workers-compatible) or roll a minimal resolver.
- **Effort**: 3–5 days.   **Value**: developer adoption.

### 2.3 API Key System with Durable Objects
- Replace the in-memory `Map` rate limiter with a Durable Object that persists
  rate-limit counters across cold starts.
- Add API key generation (`/api/keys`), higher limits for key holders.
- DO schema: `rate_limit: { path, ip, count, reset_at }`.
- **Effort**: 3–5 days.   **Value**: opens up commercial/partner usage.

### 2.4 Framework SDK Packages
- Publish `@hijritoday/react`, `@hijritoday/vue`, `@hijritoday/svelte` to npm.
- Thin wrappers around `src/lib/api.js` + embeddable widget components.
- Typed (TypeScript declarations) generated from API response shapes.
- **Effort**: 3–5 days.   **Value**: broadens integration surface.

### 2.5 OpenGraph Image Generation (Dynamic)
- Return social-preview images per page: `/api/og?title=...&date=...`
- Workers can render SVG templates → Routed to PNG via `@resvg/resvg-wasm`.
- Use cases: each daily verse page, holiday pages, converter results.
- **Effort**: 2–3 days.   **Value**: better social sharing, SEO.

---

## 3. Content & SEO

### 3.1 SEO Pages for Every Hijri Date
- The `seo_pages` table already exists in `src/do/schema.js` but is empty.
- Generate a static page per Hijri day: 354 pages/year, regenerated yearly.
- Template: "12 Ramadan 1447 — Events, history, and notable figures born on
  this day throughout Islamic history."
- Pre-rendered HTML served by Workers Assets or Worker HTML response.
- **Effort**: 2–3 days.   **Value**: massive SEO traffic potential.

### 3.2 JSON-LD Structured Data
- Add `application/ld+json` scripts to all event, date, holiday, and figure pages.
- Types: `Event`, `Person`, `WebSite` from schema.org.
- Google surfaces these as rich results (knowledge panels, event cards).
- **Effort**: 1 day.   **Value**: click-through rate improvement.

### 3.3 True Localization of Verse/Hadith Translations
- Current `ms`/`fr`/`tr` verse fields contain duplicated English text.
- Source real translations for Malay (from Malaysian official Quran),
  French (Muhammad Hamidullah), Turkish (Diyanet).
- Same for hadith: add `ur`, `fr`, `tr`, `ms` translations.
- **Effort**: 2–4 days.   **Value**: content authenticity.

### 3.4 Add RAMADAN / EID Countdown Widget
- Simple countdown component showing days until next Ramadan / Eid.
- Embeddable JS widget: `<div id="hijritoday-countdown"></div>`.
- **Effort**: 1 day.   **Value**: high engagement, viral potential.

---

## 4. Infrastructure & DevOps

### 4.1 Wrangler v4 Upgrade
- Deploy warned: current wrangler 3.x, latest is 4.x.
- v4 improvements: better local dev with `wrangler dev`, D1 binding improvements,
  smaller bundles, faster cold starts.
- **Effort**: 0.5 day.   **Value**: keep toolchain current.

### 4.2 CI/CD Pipeline (GitHub Actions)
- Workflow: push → test (`npm test`) → lint → typecheck → build → deploy.
- Environments: staging (PR merge) / production (tag or manual trigger).
- Add status badges to README.
- **Effort**: 1 day.   **Value**: quality gate, one-click deploy.

### 4.3 OpenAPI / Swagger Documentation
- Auto-generate OpenAPI 3.1 spec from Worker route definitions.
- Serve at `GET /api/docs` (JSON) + `/api/docs/ui` (Swagger UI static page).
- Include all schemas, examples, and i18n notes.
- **Effort**: 2–3 days.   **Value**: API adoption, partner onboarding.

### 4.4 ETags & Conditional Request Support
- The current API returns `Cache-Control` but no `ETag` or `If-None-Match`.
- Hash the response body (SHA-256) as ETag; return 304 if match.
- Saves bandwidth on repeated JSON requests (calendar, events, verses).
- **Effort**: 1 day.   **Value**: bandwidth savings, better cache behavior.

### 4.5 Dark Mode Auto-Detection in Widgets
- Current widget `?theme=dark` is manual.
- Add `prefers-color-scheme` CSS media query inside widget HTML templates
  so widgets auto-detect OS/browser theme.
- Also support a `theme=auto` query param.
- **Effort**: 0.5 day.   **Value**: polish.

---

## Priority Matrix

| Priority | Item                                      | Effort | Value |
|----------|-------------------------------------------|--------|-------|
| P0       | Multi-language month names                | 1d     | High  |
| P0       | Wrangler v4                               | 0.5d   | High  |
| P0       | Dark mode auto-detect                     | 0.5d   | High  |
| P0       | Umm al-Qura algorithm                     | 2d     | High  |
| P0       | Date adjustment UX fix                    | <0.5d  | High  |
| P1       | Prayer times (1.2)                        | 2–4d   | High  |
| P1       | iCal subscription (1.3)                   | 1–2d   | High  |
| P1       | Expand verses to 365 (1.5)                | 1–2d   | Med   |
| P1       | True translations (3.3)                   | 2–4d   | Med   |
| P1       | CI/CD pipeline (4.2)                      | 1d     | Med   |
| P2       | Yallop sighting (1.1)                     | 3–5d   | Med   |
| P2       | SEO pages (3.1)                           | 2–3d   | High  |
| P2       | JSON-LD (3.2)                             | 1d     | Med   |
| P2       | ETags (4.4)                               | 1d     | Med   |
| P2       | OpenAPI docs (4.3)                        | 2–3d   | Med   |
| P3       | GraphQL (2.2)                             | 3–5d   | Med   |
| P3       | React/Vue SDK (2.4)                       | 3–5d   | Med   |
| P3       | OpenGraph images (2.5)                    | 2–3d   | Low   |
| P3       | Countdown widget (3.4)                    | 1d     | Low   |
| P3       | API keys + DO rate limiter (2.3)          | 3–5d   | Low   |
| P3       | Observational calendar (2.1)              | 5–8d   | Low   |

**Recommended first sprint (P0+P1)**: ~6–9 days total, delivers the highest
impact-to-effort ratio.
