# Ummah Calendar

**Islamic Dual-Calendar Platform**

A multilingual Islamic calendar application with Hijri-Gregorian date conversion, Islamic holiday tracking, daily historical events, and notable Muslim figures. Built on Cloudflare's edge platform for global performance.

---

## Overview

Ummah Calendar provides a comprehensive Islamic calendar experience:

- **Dual Calendar View** -- Display Hijri and Gregorian dates side by side
- **Date Conversion** -- Instant conversion between Hijri and Gregorian calendars
- **Holiday Tracking** -- All major and minor Islamic holidays with countdowns
- **Daily History** -- "This day in Islamic history" with notable events and figures
- **Multilingual** -- Full support for English, Arabic (RTL), and Urdu (RTL)
- **Programmatic SEO** -- Dozens of SEO-optimized landing pages for organic discovery

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML, TailwindCSS v4, Vanilla JavaScript (ES Modules) |
| Backend | Cloudflare Workers |
| Database | Cloudflare D1 (SQLite) |
| Deployment | Cloudflare Pages + Workers |
| Fonts | Google Fonts (Inter, Noto Sans Arabic, Noto Nastaliq Urdu) |

## Prerequisites

- **Node.js** 18.0.0 or later
- **npm** or **pnpm** package manager
- **Cloudflare account** with Workers and D1 access
- **Wrangler CLI** (installed via `npm install -g wrangler` or as a dev dependency)

## Quick Start

### 1. Clone and Install

```bash
git clone https://github.com/your-org/ummah-calendar.git
cd ummah-calendar
npm install
```

### 2. Authenticate with Cloudflare

```bash
npx wrangler login
```

This opens a browser window to authenticate your Cloudflare account.

### 3. Create a D1 Database

```bash
npx wrangler d1 create ummah-calendar-db
```

Copy the `database_id` from the output and update `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "ummah-calendar-db"
database_id = "YOUR_DATABASE_ID_HERE"
```

### 4. Run Database Migrations

```bash
npm run db:migrate
```

This executes `src/db/migrations/001_initial_schema.sql` against your D1 database, creating the `dates`, `events`, `historical_events`, `figures`, `translations`, and `seo_pages` tables.

### 5. Seed the Database

```bash
npm run db:seed
```

Populates the database with initial Islamic holidays, historical events, and notable figures.

### 6. Build CSS

```bash
npm run build
```

Compiles TailwindCSS from `src/styles/main.css` into `public/assets/css/styles.css` (minified).

### 7. Local Development

```bash
npm run dev
```

Starts a local Wrangler development server with D1 and asset serving. Open `http://localhost:8787` in your browser.

### 8. Deploy to Production

```bash
npm run deploy
```

Deploys the Worker and all static assets to Cloudflare's edge network at `ummah.calendar`.

## Project Structure

```
ummah-calendar/
├── public/                     # Static assets (served by Cloudflare)
│   ├── assets/
│   │   ├── css/
│   │   │   └── styles.css      # Compiled TailwindCSS output
│   │   └── js/
│   │       └── app.js          # Frontend application JavaScript
│   ├── en/                     # English SEO landing pages
│   │   ├── hijri-date-today.html
│   │   ├── islamic-months.html
│   │   ├── islamic-calendar-2026.html
│   │   └── ...
│   ├── ar/                     # Arabic SEO landing pages
│   ├── ur/                     # Urdu SEO landing pages
│   ├── index.html              # Homepage
│   ├── calendar.html           # Calendar view
│   ├── events.html             # Islamic holidays
│   ├── history.html            # This day in history
│   ├── figures.html            # Notable Muslim figures
│   ├── converter.html          # Date converter
│   ├── search.html             # Search page
│   ├── sitemap.xml             # XML sitemap for search engines
│   └── robots.txt              # Crawler directives
├── src/
│   ├── api/
│   │   └── worker.js           # Cloudflare Worker API (all routes)
│   ├── db/
│   │   └── migrations/
│   │       └── 001_initial_schema.sql  # Database schema
│   ├── lib/
│   │   ├── api.js              # API client with caching
│   │   ├── hijri.js            # Hijri conversion algorithms
│   │   ├── i18n.js             # Internationalization system
│   │   └── utils.js            # Utility functions
│   └── styles/
│       └── main.css            # TailwindCSS source
├── migrations/                 # Additional migration files
│   ├── schema.sql              # Schema (alias)
│   └── seed.sql                # Seed data
├── wrangler.toml               # Cloudflare Workers configuration
├── package.json                # Dependencies and scripts
└── README.md                   # This file
```

## API Routes

All API routes are handled by `src/api/worker.js`. Only `GET` requests are supported.

| Endpoint | Description | Parameters | Cache |
|----------|-------------|------------|-------|
| `GET /api/today` | Today's date, events, history, figures | `?lang=en` | 5 min |
| `GET /api/calendar` | Calendar grid for a month | `?month=2026-04` or `?month=hijri-1447-09` | 1 hour |
| `GET /api/events` | All Islamic holidays | `?year=1447&lang=en` | 24 hours |
| `GET /api/history/today` | Historical events for today | `?date=2026-04-26` | 1 hour |
| `GET /api/figures/today` | Muslim figures born today | `?date=04-26` | 1 hour |
| `GET /api/converter` | Convert between calendars | `?from=gregorian&to=hijri&date=2026-04-26` | 24 hours |
| `GET /api/search` | Search all content | `?q=ramadan` | 1 min |

**Rate Limiting:** The search endpoint is rate-limited to 30 requests per minute per IP address.

**Security Headers:** All API responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection`, `Referrer-Policy`, and `Permissions-Policy`.

## Database Schema

The application uses Cloudflare D1 (SQLite) with the following tables:

### `dates`
Pre-computed Gregorian-to-Hijri date mappings for fast lookups.

| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key |
| `gregorian_date` | TEXT | Gregorian date (YYYY-MM-DD), unique |
| `hijri_day` | INTEGER | Day of the Hijri month (1-30) |
| `hijri_month` | INTEGER | Hijri month (1-12) |
| `hijri_year` | INTEGER | Hijri year (e.g., 1447) |
| `day_of_week` | INTEGER | Day of week (0=Sunday, 6=Saturday) |
| `hijri_day_name` | TEXT | Day name in English |

### `events`
Islamic holidays and observances keyed by Hijri date.

| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key |
| `title` | TEXT | Event name |
| `slug` | TEXT | URL-friendly slug, unique |
| `hijri_month` | INTEGER | Month (1-12) |
| `hijri_day` | INTEGER | Day (1-30) |
| `description` | TEXT | Event description |
| `significance` | TEXT | `major` or `minor` |
| `is_recurring` | INTEGER | 1 = repeats yearly |

### `historical_events`
Notable events in Islamic history, keyed by Gregorian MM-DD or specific date.

| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key |
| `title` | TEXT | Event name |
| `event_date` | TEXT | MM-DD (recurring) or YYYY-MM-DD (specific) |
| `hijri_date` | TEXT | Optional Hijri date reference |
| `year` | INTEGER | Gregorian year |
| `description` | TEXT | Event description |
| `region` | TEXT | Geographic region |
| `category` | TEXT | `battle`, `treaty`, `science`, `caliphate`, `culture`, etc. |

### `figures`
Notable Muslim personalities throughout history.

| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key |
| `name` | TEXT | Full name |
| `slug` | TEXT | URL-friendly slug, unique |
| `birth_date` | TEXT | YYYY-MM-DD or partial |
| `death_date` | TEXT | YYYY-MM-DD or partial |
| `bio` | TEXT | Brief biography |
| `achievements` | TEXT | JSON array of achievements |
| `category` | TEXT | `scholar`, `scientist`, `warrior`, `leader`, `poet`, etc. |
| `image_url` | TEXT | Portrait image URL |

### `translations`
Stores translated content for events, historical events, and figures.

| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key |
| `entity_type` | TEXT | `event`, `historical_event`, or `figure` |
| `entity_id` | INTEGER | Foreign key to the entity |
| `language_code` | TEXT | `ar`, `ur`, etc. |
| `field` | TEXT | `title`, `description`, `bio` |
| `translated_text` | TEXT | Translated content |

### `seo_pages`
Pre-rendered SEO content for programmatic landing pages.

| Column | Type | Description |
|--------|------|-------------|
| `id` | INTEGER | Primary key |
| `slug` | TEXT | URL slug, unique |
| `title` | TEXT | Page title |
| `description` | TEXT | Meta description |
| `content` | TEXT | HTML content |
| `language_code` | TEXT | Language code (default: `en`) |
| `canonical_url` | TEXT | Canonical URL |

## Adding New Languages

To add a new language (e.g., Turkish, `tr`):

### 1. Add Language Metadata

In `src/lib/i18n.js`, add the language to the `LANGUAGES` object:

```javascript
tr: {
  code: 'tr',
  name: 'Turkish',
  nativeName: 'Turkce',
  direction: 'ltr',
  locale: 'tr-TR',
},
```

### 2. Add Translations

Add a new `tr` key to the `TRANSLATIONS` object in `src/lib/i18n.js` with all translation strings.

### 3. Create SEO Pages

Create a new directory `public/tr/` and add translated versions of the SEO landing pages:

```
public/tr/
├── hijri-date-today.html
├── islamic-months.html
├── islamic-calendar-2026.html
├── hijri-converter.html
└── today-in-muslim-history.html
```

### 4. Update Sitemap

Add the new language variants to `public/sitemap.xml`.

### 5. Add Font (if needed)

If the language requires a specific font, add it to the Google Fonts `<link>` tag in each HTML page.

## SEO

### Programmatic SEO Strategy

Ummah Calendar uses programmatic SEO to target high-volume search queries related to Islamic dates and calendars. Each SEO page is a static HTML file with:

- **Unique title and meta description** optimized for the target keyword
- **Schema.org structured data** (FAQPage, ItemList, WebPage, BreadcrumbList)
- **Open Graph and Twitter Card** meta tags
- **Canonical URL** to prevent duplicate content
- **Internal links** to related pages for link equity distribution
- **Real content** -- not thin templates; each page has substantive, useful text

### Current SEO Pages

| Pattern | Languages | Example |
|---------|-----------|---------|
| `/en/hijri-date-today` | en, ar, ur | Today's Hijri date |
| `/en/islamic-calendar-{year}` | en | Calendar for 2026, 2027, 2028 |
| `/en/ramadan-{year}-date` | en | Ramadan start/end dates |
| `/en/eid-al-fitr-{year}-date` | en | Eid al-Fitr expected date |
| `/en/eid-al-adha-{year}-date` | en | Eid al-Adha expected date |
| `/en/hijri-converter` | en, ar, ur | Date converter landing |
| `/en/islamic-months` | en, ar, ur | 12 Hijri months guide |
| `/en/today-in-muslim-history` | en, ar, ur | Daily history page |
| `/en/hijri-date-today-{country}` | en | Country-specific date pages |
| `/en/eid-date-{country}` | en | Country-specific Eid dates |

### Adding New SEO Pages

1. Create the HTML file in the appropriate `public/{lang}/` directory
2. Follow the existing template pattern (title, meta, schema, content, footer)
3. Add the URL to `public/sitemap.xml` with appropriate priority and changefreq
4. Test with [Google Rich Results Test](https://search.google.com/test/rich-results)

## Performance

The application is optimized for Lighthouse scores:

- **Static assets** served from Cloudflare's global CDN
- **TailwindCSS** compiled and minified at build time
- **API caching** with `Cache-Control` headers (stale-while-revalidate pattern)
- **Client-side caching** via localStorage with request deduplication
- **No heavy frameworks** -- vanilla JS with ES modules
- **Google Fonts** with `preconnect` hints and `display=swap`
- **Semantic HTML** with proper heading hierarchy and ARIA labels
- **Skip-to-content** link for keyboard navigation
- **Dark mode** support with CSS transitions

### Lighthouse Targets

| Metric | Target |
|--------|--------|
| Performance | > 95 |
| Accessibility | > 95 |
| Best Practices | > 95 |
| SEO | 100 |

## Environment Configuration

The `wrangler.toml` file supports three environments:

| Environment | Name | Description |
|-------------|------|-------------|
| Default (dev) | `ummah-calendar` | Local development |
| Production | `ummah-calendar` | Live site at `ummah.calendar` |
| Staging | `ummah-calendar-staging` | Pre-production testing |

Each environment has its own D1 database binding. Update the `database_id` values in `wrangler.toml` after creating the databases.

## Contributing

### Development Workflow

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Make your changes and test locally with `npm run dev`
4. Build CSS: `npm run build`
5. Commit with descriptive messages
6. Push and open a pull request

### Code Guidelines

- **HTML**: Use semantic elements, proper ARIA attributes, and the existing TailwindCSS utility classes
- **JavaScript**: ES modules, no frameworks, follow existing patterns in `src/lib/`
- **CSS**: Use TailwindCSS utilities; custom styles go in `src/styles/main.css`
- **i18n**: All user-facing strings must have translations in all supported languages
- **API**: Follow existing patterns in `src/api/worker.js`; always return JSON with proper error handling

### Commit Messages

Use conventional commit format:

```
feat: add Ramadan 2026 SEO page
fix: correct Hijri leap year calculation
docs: update API documentation
style: format code with prettier
refactor: simplify date conversion logic
```

## License

This project is licensed under the **MIT License**.

```
MIT License

Copyright (c) 2026 Ummah Calendar Team

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
```
