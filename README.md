# HijriToday v2.0

A multilingual Islamic calendar running entirely on Cloudflare.

* **Frontend** — static HTML + TailwindCSS + vanilla JS (no SPA framework).
* **API** — a single Cloudflare Worker (`src/api/worker.js`).
* **Database** — SQLite **inside a Durable Object** (no D1).
* **PDF** — yearly calendar rendered by **Browser Rendering**, cached in **R2**.
* **Widget** — `/api/widget/today` + `/api/widget/embed.js` for embedding
  today's Hijri + Gregorian date on any third-party site.

## Quick start

```bash
npm install
npx wrangler login
npm run build            # compile Tailwind CSS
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
│   ├── widget.html                  # NEW — widget preview & embed builder
│   ├── pdf-calendar.html            # NEW — print template for /api/download-pdf
│   └── assets/
│       ├── css/styles.css           # Tailwind output + v2 patches
│       └── js/app.js                # Frontend logic (Hijri calc, i18n, UI)
├── src/
│   ├── api/worker.js                # Cloudflare Worker entry point
│   └── do/
│       ├── database.js              # Durable Object (SQLite backed)
│       ├── schema.js                # Relational schema as SQL string
│       └── seed-data.js             # Seed data bundled into the Worker
├── scripts/
│   ├── extract-seed.mjs             # Regenerate seed-data.js from seed.js
│   ├── remote-seed.mjs              # POST /api/admin/seed helper
│   └── test-core.mjs                # Offline smoke tests
├── wrangler.toml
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
| GET | `/api/search?q=` | Full-text search. |
| GET | `/api/widget/today` | Widget JSON / HTML (lang, offset, theme). |
| GET | `/api/widget/embed.js` | Dependency-free embed script. |
| GET | `/api/download-pdf?year=YYYY` | Yearly calendar PDF. |
| GET | `/api/health` | Liveness probe. |
| POST | `/api/admin/seed` | Load seed data (requires `Authorization: Bearer $ADMIN_TOKEN`). |

## Widget API

```html
<!-- Embed on any site -->
<div data-hijritoday-widget
     data-lang="en"
     data-offset="0"
     data-theme="light"></div>
<script src="https://hijritoday.org/api/widget/embed.js" async></script>
```

Parameters:

| Name | Values | Default |
|---|---|---|
| `lang` | `en` \| `ar` \| `ur` | `en` |
| `offset` | `-2..+2` (integer) | `0` |
| `theme` | `light` \| `dark` \| `auto` | `light` |
| `format` | `json` \| `html` (JSON endpoint only) | `json` |

Live preview, parameter picker and copy-to-clipboard embed code:
<https://hijritoday.org/widget.html>

## Why Durable Object SQLite instead of D1?

* **Single-writer, strong consistency.** A DO is a singleton by name, so
  writes are naturally serialized.
* **Identical SQL semantics to local SQLite.** Migrations and seed scripts
  port over verbatim.
* **No extra binding bill.** DO storage is included with Workers Paid.
* **Small dataset (~<50 MB).** Well within DO SQLite limits.

If the dataset ever grows past DO storage budgets we can trivially re-bind
to D1 without touching Worker logic — only `dbStub()` changes.

## License

MIT — see `README.v1.md` for the original license text.
