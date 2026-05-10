# HijriToday v2.0 — Cloudflare Deployment Guide

This document walks you through deploying the refactored HijriToday project
to Cloudflare. The architecture intentionally **does not** use Cloudflare D1;
instead it relies on **SQLite inside a Durable Object** (the
`new_sqlite_classes` migration). This keeps the familiar SQLite / SQL
semantics while running natively on the Workers platform.

---

## 1. Prerequisites

| Item | Why |
|---|---|
| Cloudflare **Workers Paid** plan ($5/mo) | Durable Objects with SQLite storage, Browser Rendering, and custom domains all require the Workers Paid plan. |
| Cloudflare account with `hijritoday.org` added as a zone | Custom-domain routes defined in `wrangler.toml`. |
| **Browser Rendering** entitlement (included in Workers Paid) | Needed by `/api/download-pdf` to produce the calendar PDF. |
| Node.js 18+ and npm | Local dev + `wrangler` CLI. |
| An **R2 bucket** called `hijritoday-pdf-cache` | Caches generated PDFs so we don't re-render on every download. |

Install dependencies locally:

```bash
cd HijriToday
npm install
```

---

## 2. Configure Cloudflare

### 2.1 Login

```bash
npx wrangler login
```

### 2.2 Create the R2 bucket (once)

```bash
npx wrangler r2 bucket create hijritoday-pdf-cache
# Optional staging bucket:
npx wrangler r2 bucket create hijritoday-pdf-cache-staging
```

### 2.3 Set the admin secret

This secret protects `POST /api/admin/seed`, the endpoint used to populate
the Durable Object database with the bundled seed data.

```bash
# Pick a strong random token and save it locally
openssl rand -hex 32 | tee admin.token
npx wrangler secret put ADMIN_TOKEN --env production < admin.token
```

---

## 3. Build and Deploy

### 3.1 Build Tailwind

```bash
npm run build    # writes public/assets/css/styles.css
```

### 3.2 Deploy Worker

```bash
npm run deploy:prod
```

The first deploy runs the `new_sqlite_classes = ["HijriDatabase"]`
migration, provisioning the SQLite backend inside the Durable Object.

### 3.3 Seed the database

Once the worker is live, seed the DO with the bundled data set
(events, holidays, figures, translations):

```bash
ADMIN_TOKEN=$(cat admin.token) HIJRI_BASE_URL=https://hijritoday.org \
  npm run seed:remote
```

You should see a JSON response like:

```json
{ "ok": true, "result": { "counts": {
  "events": 12, "historical_events": 22, "figures": 15, "translations": 88
}}}
```

You can safely re-run this; `INSERT OR IGNORE` keeps existing rows.

---

## 4. Verify

```bash
curl -s https://hijritoday.org/api/health
curl -s "https://hijritoday.org/api/widget/today?lang=ar&offset=-1&theme=dark"
curl -L  "https://hijritoday.org/api/download-pdf?year=2026" -o HijriCalendar-2026.pdf
```

Or open the pages:

* `/`                   → fixed calendar day-cell typography, PDF CTA button.
* `/widget.html`        → live widget preview + copy-embed code.
* `/api/widget/embed.js` → served dynamically by the Worker.
* `/api/download-pdf`   → yearly calendar PDF (first call ~10 s, subsequent <200 ms thanks to R2 cache).

---

## 5. Architecture at a glance

```
┌────────────────────────────────────────────────────────────────┐
│  Browser                                                       │
│  ├─ hijritoday.org/*          (static assets from public/)     │
│  ├─ /api/today                (Worker)                         │
│  ├─ /api/widget/today         (Worker — widget JSON/HTML)      │
│  ├─ /api/widget/embed.js      (Worker — dynamic embed script)  │
│  └─ /api/download-pdf         (Worker → Browser Rendering)     │
└──────────────┬─────────────────────────────────────────────────┘
               │
               ▼
┌────────────────────────────────────────────────────────────────┐
│  Cloudflare Worker (src/api/worker.js)                         │
│  - Hijri / Gregorian calendar logic                            │
│  - Route dispatch & CORS                                       │
│  - Per-isolate rate limiter                                    │
└──┬──────────────────────────┬──────────────────────────────────┘
   │                          │                    ▲
   ▼                          ▼                    │
┌───────────────┐   ┌───────────────┐   ┌────────────────────┐
│ Durable Object│   │ R2 bucket     │   │ Browser Rendering  │
│ (SQLite)      │   │ hijritoday-   │   │ (headless chrome)  │
│  events/      │   │ pdf-cache/    │   │  reads             │
│  holidays/    │   │  HijriCalend… │   │  /pdf-calendar.html│
│  figures/     │   └───────────────┘   └────────────────────┘
│  translations │
└───────────────┘
```

---

## 6. Rollback

v1 (D1-based) remains in git history. If you need to roll back:

```bash
git log --oneline
git checkout <v1-commit-sha> -- wrangler.toml src/api/worker.js
npx wrangler deploy --env production
```

Because Durable Objects are separate from D1, rolling back does **not**
destroy any existing D1 data (if you still have a D1 database from v1 it
stays untouched).

---

## 7. Known caveats

| Caveat | Mitigation |
|---|---|
| Browser Rendering has a cold-start of 5–8 seconds. | First call per year seeds the R2 cache; subsequent downloads are instant. |
| `wrangler secret put` requires a fresh deploy to take effect on cached isolates. | Wait 30 seconds after `wrangler deploy` before calling `/api/admin/seed`. |
| Durable Object migrations can only be applied forward. | If you need to change the DO class name, add a new `[[migrations]]` entry with `renamed_classes`. Never edit an already-deployed migration tag. |
