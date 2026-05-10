/**
 * HijriToday — OG Image Worker
 * Serves pre-rendered OG share images from R2 bucket.
 * URL: /api/og/daily.png?lang=en|ar[&date=YYYY-MM-DD]
 */

function pad2(n) { return String(n).padStart(2, '0'); }

function todayStr() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function cors() {
  return { 'Access-Control-Allow-Origin': '*' };
}

// ── Main handler ────────────────────────────────────────────────────────────
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors() });
    }

    const path = url.pathname;
    if (request.method !== 'GET' || path !== '/api/og/daily.png') {
      return new Response('Not Found', { status: 404 });
    }

    const lang = (url.searchParams.get('lang') || 'en').toLowerCase();
    if (lang !== 'en' && lang !== 'ar') {
      return new Response(JSON.stringify({ error: 'lang must be en or ar' }), {
        status: 400, headers: { ...cors(), 'Content-Type': 'application/json' },
      });
    }

    const dateStr = url.searchParams.get('date') || todayStr();
    const key = `og/${dateStr}-${lang}.png`;

    try {
      const obj = await env.HIJRI_BUCKET.get(key);
      if (!obj) {
        return new Response(JSON.stringify({ error: 'No image for this date', date: dateStr, lang }), {
          status: 404, headers: { ...cors(), 'Content-Type': 'application/json' },
        });
      }

      return new Response(obj.body, {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=86400',
          ...cors(),
        },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500, headers: { ...cors(), 'Content-Type': 'application/json' },
      });
    }
  },
};
