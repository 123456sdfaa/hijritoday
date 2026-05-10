# HijriToday v3.0

A multilingual Islamic calendar running entirely on Cloudflare.

* **Frontend** — static HTML + TailwindCSS + vanilla JS (no SPA framework).
* **API** — Cloudflare Worker (`src/api/worker.js`).
* **Database** — SQLite **inside a Durable Object** (no D1).
* **Algorithms** — Umm al-Qura (KACST, default) + Kuwaiti (tabular) — switchable via `?algorithm=` or navbar toggle.
* **PDF** — yearly calendar rendered by **Browser Rendering**, cached in **R2**.
* **I18n** — 6 languages (English, Arabic, Urdu, Malay, French, Turkish).
* **OG Images** — pre-rendered share images served from R2 (`/api/og/daily.png?lang=en|ar`).
* **Widget** — `/api/widget/today` + `/api/widget/embed.js` for embedding today's Hijri + Gregorian date on any third-party site.

## Quick start

```bash
npm install
npx wrangler login
npm run build            # compile Tailwind CSS + build data
npm run deploy:prod      # deploy the Worker
npm run seed:remote      # populate the Durable Object SQLite DB
```

See `DEPLOY.md` for the full runbook and `CHANGELOG.md` for what's new.

## Repository layout

```
.
├── public/                          # Static assets (served by the Worker)
│   ├── index.html  calendar.html  converter.html  events.html
│   ├── figures.html  search.html
│   ├── widget.html                  # Widget preview & embed builder
│   ├── pdf-calendar.html            # Print template for /api/download-pdf
│   └── assets/
│       ├── css/styles.css           # Tailwind output + patches
│       └── js/app.js                # Frontend logic (Hijri calc, i18n, UI, AlgoSettings)
├── src/
│   ├── api/worker.js                # Cloudflare Worker entry point
│   ├── og-worker.js                 # Separate Worker for OG share images (R2-backed)
│   ├── lib/
│   │   ├── hijri.js                 # Kuwaiti (tabular) Hijri algorithm
│   │   ├── hijri-umm-al-qura.js     # Umm al-Qura (KACST) algorithm
│   │   ├── pdf-generator.js         # PDF layout via wkhtmltopdf
│   │   ├── api.js                   # Client API helper
│   │   ├── i18n.js                  # Translation tables
│   │   ├── utils.js                 # Shared utilities
│   │   ├── og-image.js              # OG image layout (satori, for local rendering)
│   │   └── fonts/                   # TTF font files (Noto Sans, Inter, Amiri, etc.)
│   └── do/
│       ├── database.js              # Durable Object (SQLite backed)
│       ├── schema.js                # Relational schema as SQL string
│       └── seed-data.js             # Seed data bundled into the Worker
├── scripts/
│   ├── build-data.mjs               # Generate db-index.js + SQLite from seed data
│   ├── build-og-skia.mjs            # Pre-render OG images locally via skia-canvas
│   ├── build-og-test.mjs            # OG image test using satori + resvg-wasm
│   ├── remote-seed.mjs              # POST /api/admin/seed helper
│   ├── test-core.mjs                # Offline smoke tests
│   └── seed.js                      # Canonical seed data source
├── wrangler.toml                    # Main worker config
├── wrangler.og.toml                 # OG worker config (R2 binding)
├── package.json
├── DEPLOY.md
├── CHANGELOG.md
└── README.v1.md                     # Previous README (archived)
```

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api/today` | Today's Hijri + Gregorian date, holidays, figures. |
| GET | `/api/calendar?month=YYYY-MM` | Month grid for calendar UI. |
| GET | `/api/events` | All Islamic holidays. |
| GET | `/api/history/today` | "On this day" historical events. |
| GET | `/api/figures/today` | Muslim figures born today. |
| GET | `/api/converter` | Date conversion. |
| GET | `/api/search?q=` | Full-text search (rate-limited). |
| GET | `/api/widget/today` | Widget JSON / HTML (lang, offset, theme, algorithm). |
| GET | `/api/widget/embed.js` | Dependency-free embed script. |
| GET | `/api/download-pdf?year=YYYY` | Yearly calendar PDF. |
| GET | `/api/og/daily.png` | OG share image (from R2, lang=en\|ar). |
| GET | `/api/health` | Liveness probe. |
| POST | `/api/admin/seed` | Load seed data (requires `Authorization: Bearer $ADMIN_TOKEN`). |

Most endpoints accept `?algorithm=umm-al-qura` (default) or `?algorithm=kuwaiti`.

## Widget API

```html
<!-- Embed on any site -->
<div data-hijritoday-widget
     data-lang="en"
     data-offset="0"
     data-theme="light"
     data-algorithm="umm-al-qura"></div>
<script src="https://hijritoday.org/api/widget/embed.js" async></script>
```

Parameters:

| Name | Values | Default |
|---|---|---|
| `lang` | `en` \| `ar` \| `ur` \| `ms` \| `fr` \| `tr` | `en` |
| `offset` | `-2..+2` (integer) | `0` |
| `theme` | `light` \| `dark` \| `auto` | `light` |
| `algorithm` | `umm-al-qura` \| `kuwaiti` | `umm-al-qura` |
| `format` | `json` \| `html` (JSON endpoint only) | `json` |

Live preview, parameter picker and copy-to-clipboard embed code:
<https://hijritoday.org/widget.html>

## OG Share Images

Pre-rendered at 1200×610 PNG via `skia-canvas` (macOS CoreText for proper Arabic RTL + text shaping).
Stored in Cloudflare R2 (`hijri` bucket, path `og/YYYY-MM-DD-{lang}.png`).
OG Worker serves them directly without WASM.

To generate today's images locally:
```bash
node scripts/build-og-skia.mjs
```

To upload to R2:
```bash
wrangler r2 object put hijri/og/$(date +%Y-%m-%d)-ar.png --file=generated/og-test/today-ar-skia.png --remote
wrangler r2 object put hijri/og/$(date +%Y-%m-%d)-en.png --file=generated/og-test/today-en-skia.png --remote
```

## Why Durable Object SQLite instead of D1?

* **Single-writer, strong consistency.** A DO is a singleton by name, so writes are naturally serialized.
* **Identical SQL semantics to local SQLite.** Migrations and seed scripts port over verbatim.
* **No extra binding bill.** DO storage is included with Workers Paid.
* **Small dataset (~<50 MB).** Well within DO SQLite limits.

If the dataset ever grows past DO storage budgets we can trivially re-bind to D1 without touching Worker logic — only `dbStub()` changes.

## License

MIT — see `README.v1.md` for the original license text.
