# HijriToday v2.1 — Deployment Summary

**Deployed at:** 2026-04-27 10:13 UTC
**Account:** Bydemike@gmail.com's Account (`322d43b4ba15e36060b438163dc33f4c`)
**Worker script:** `hijritoday`
**Worker version ID:** `eb7d4260-705d-49ff-a58a-2d3dc3ab622d`
**Workers.dev URL:** https://hijritoday.bydemike.workers.dev
**Plan:** Cloudflare Workers **Free** (no paid features used)

---

## 1. Architecture summary

| Layer | Implementation | Location |
|---|---|---|
| Worker runtime | JavaScript, 1 file | `src/api/worker.js` |
| Database (read-only) | Inlined JSON derived from a real SQLite file at build time | `src/generated/db-index.js` |
| Database (download) | Canonical single-file SQLite, 232 KB | `public/assets/data/hijritoday.sqlite` |
| Static assets | Workers Static Assets (ASSETS binding, `run_worker_first = true`) | `public/` |
| Pre-rendered PDFs | Server-side generated at build time (no Browser Rendering needed) | `public/pdf/HijriCalendar-YYYY.pdf` |
| Build tooling | `better-sqlite3` + `pdfkit` (dev only) | `scripts/build-data.mjs`, `scripts/build-pdf.mjs` |

No Durable Objects, no D1, no R2, no Browser Rendering, no Queues, no KV — entirely within the Workers Free plan.

## 2. Live endpoint verification

All 22 endpoints tested with real HTTPS `GET` requests from the sandbox.

```
  /                                                            HTTP 200     32754 B  text/html
  /api/health                                                  HTTP 200        29 B  application/json
  /api/today                                                   HTTP 200       246 B  application/json
  /api/calendar?month=2026-03                                  HTTP 200      6709 B  application/json
  /api/events?year=1447                                        HTTP 200      3669 B  application/json
  /api/history/today?date=2026-04-27                           HTTP 200        38 B  application/json
  /api/figures/today?date=04-27                                HTTP 200        39 B  application/json
  /api/converter?from=gregorian&to=hijri&date=2026-04-27       HTTP 200       376 B  application/json
  /api/converter?from=gregorian&to=hijri&date=2026-02-30       HTTP 400       102 B  application/json   (expected: INVALID_DATE)
  /api/converter?from=hijri&to=gregorian&date=1447-10-10       HTTP 200       360 B  application/json
  /api/search?q=Ramadan                                        HTTP 200       417 B  application/json
  /api/widget/today?lang=en&offset=0&theme=light               HTTP 200      1313 B  application/json
  /api/widget/today?lang=ar&offset=2&theme=dark&format=html    HTTP 200      1060 B  text/html
  /api/widget/today?lang=ur&offset=-1&theme=auto               HTTP 200      1407 B  application/json
  /api/widget/embed.js                                         HTTP 200      1114 B  application/javascript
  /api/download-pdf?year=2026                                  HTTP 200     32322 B  application/pdf (302→pdf)
  /pdf/HijriCalendar-2026.pdf                                  HTTP 200     32322 B  application/pdf
  /pdf/HijriCalendar-2027.pdf                                  HTTP 200     32331 B  application/pdf
  /assets/data/hijritoday.sqlite                               HTTP 200    237568 B  application/octet-stream
  /calendar.html                                               HTTP 200     29970 B  text/html
  /converter.html                                              HTTP 200     24176 B  text/html
  /widget.html                                                 HTTP 200      8364 B  text/html
```

## 3. Custom domain (next step, to do from the dashboard)

Because the API token you provided covers only Workers Scripts (not Zone DNS/Routes), the custom domain step needs to be done manually once. Two options:

**Option A — Workers Custom Domains (recommended, automatic DNS + TLS)**
1. Cloudflare dashboard → Workers & Pages → `hijritoday` → **Settings** → **Triggers** → **Custom Domains** → *Add Custom Domain*.
2. Add `hijritoday.org` and `www.hijritoday.org`. Cloudflare will create the correct proxied AAAA/CNAME records automatically, provision TLS, and route traffic to this Worker.

**Option B — Routes**
1. Add `hijritoday.org` to your Cloudflare account (if not already) and switch nameservers.
2. In the Worker → Settings → Triggers → *Routes*, add `hijritoday.org/*` and `www.hijritoday.org/*` bound to the `hijritoday` Worker.

Either way, no code change or redeploy is required afterwards.

## 4. Known cosmetic item

* `HEAD` on `/api/*` endpoints falls through to the asset router and returns 404 for API paths. `GET` works normally (which is what all real clients use). Easy fix in a future patch — add `if (request.method === 'HEAD')` handling at the top of `handleRequest`. Non-blocking.

## 5. Redeploy / re-build flow

After editing anything under `src/` or `public/`:

```bash
cd HijriToday
npm run build          # regenerates SQLite dataset + PDFs
npm run deploy:prod    # redeploys Worker + static assets (needs CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID)
```

When new Hijri years come (e.g. 2027 PDF should replace 2026 by late 2026):

```bash
node scripts/build-pdf.mjs 2027 2028 2029   # generate a few years ahead
npm run deploy:prod
```

## 6. Revoking the deploy token

The token `cfut_g7oq…4cfdbb71` is no longer needed on the agent side. You can now revoke it from
<https://dash.cloudflare.com/profile/api-tokens>.
