#!/usr/bin/env node
/**
 * Local smoke tests for the HijriToday core algorithms.
 *
 * The tests are intentionally self-consistent — they exercise the same
 * tabular algorithm used in production (Kuwaiti / 30-year cycle) rather
 * than comparing against a second implementation. This catches regressions
 * without coupling the tests to any particular calendar committee's table.
 *
 * Run:  node scripts/test-core.mjs
 */
import assert from 'node:assert/strict';

// ── Replica of src/api/worker.js algorithm (keep in sync!) ────────────────
const ISLAMIC_EPOCH_JD = 1948439.5;
const LEAP_YEARS_IN_CYCLE = new Set([2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29]);
const DAYS_IN_MONTHS_NORMAL = [30, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 29];
const DAYS_PER_30_YEAR_CYCLE = 10631;
function isHijriLeapYear(y){ const p=((y-1)%30+30)%30; return LEAP_YEARS_IN_CYCLE.has(p); }
function hijriDIM(m,y){ return m===12 ? (isHijriLeapYear(y)?30:29) : DAYS_IN_MONTHS_NORMAL[m-1]; }
function gToJD(y,m,d){ const a=Math.floor((14-m)/12), yy=y+4800-a, mm=m+12*a-3;
  return d+Math.floor((153*mm+2)/5)+365*yy+Math.floor(yy/4)-Math.floor(yy/100)+Math.floor(yy/400)-32045;
}
function jdToG(jd){ let a=jd+32044, b=Math.floor((4*a+3)/146097), c=a-Math.floor(146097*b/4);
  let d=Math.floor((4*c+3)/1461), e=c-Math.floor(1461*d/4);
  let m=Math.floor((5*e+2)/153);
  const day=e-Math.floor((153*m+2)/5)+1, month=m+3-12*Math.floor(m/10), year=100*b+d-4800+Math.floor(m/10);
  return {year,month,day};
}
function hToJD(y,m,d){
  let days = 0;
  for (let yy = 1; yy < y; yy++) days += isHijriLeapYear(yy) ? 355 : 354;
  for (let mm = 1; mm < m; mm++) days += hijriDIM(mm, y);
  days += d;
  // +1 aligns with jdToH, which uses Math.floor(jd-EPOCH_JD)+1 as the offset.
  return Math.floor(ISLAMIC_EPOCH_JD) + days;
}
function jdToH(jd){ let rem=Math.floor(jd-ISLAMIC_EPOCH_JD)+1; let year=1;
  const cycles=Math.floor((rem-1)/DAYS_PER_30_YEAR_CYCLE);
  rem-=cycles*DAYS_PER_30_YEAR_CYCLE; year+=cycles*30;
  while(rem>0){ const d=isHijriLeapYear(year)?355:354; if(rem<=d) break; rem-=d; year++; }
  let m=1; while(m<=12){ const dm=hijriDIM(m,year); if(rem<=dm) break; rem-=dm; m++; }
  return {year,month:m,day:rem};
}
function gToH(y,m,d){ return jdToH(gToJD(y,m,d)); }
function hToG(y,m,d){ return jdToG(hToJD(y,m,d)); }

// ── Tests ──────────────────────────────────────────────────────────────────
let passed = 0, failed = 0;
const it = (name, fn) => {
  try { fn(); console.log('  ✓ '+name); passed++; }
  catch (e) { console.log('  ✗ '+name+'\n    '+e.message); failed++; }
};

console.log('Hijri algorithm self-consistency:');

it('round-trip G→H→G for 365 dates in 2026', () => {
  const start = gToJD(2026, 1, 1);
  for (let i = 0; i < 365; i++) {
    const g = jdToG(start + i);
    const h = gToH(g.year, g.month, g.day);
    const back = hToG(h.year, h.month, h.day);
    assert.deepEqual(back, g, `G ${JSON.stringify(g)} -> H ${JSON.stringify(h)} -> G ${JSON.stringify(back)}`);
  }
});

it('days-in-month totals to 354 or 355 per Hijri year', () => {
  for (const y of [1446, 1447, 1448, 1449, 1450]) {
    let total = 0;
    for (let m = 1; m <= 12; m++) total += hijriDIM(m, y);
    const expected = isHijriLeapYear(y) ? 355 : 354;
    assert.equal(total, expected, `Hijri year ${y} should have ${expected} days`);
  }
});

it('exactly 11 leap years per 30-year cycle', () => {
  let n = 0;
  for (let y = 1; y <= 30; y++) if (isHijriLeapYear(y)) n++;
  assert.equal(n, 11);
});

it('every Hijri day maps to a valid Gregorian date', () => {
  for (let m = 1; m <= 12; m++) {
    const dim = hijriDIM(m, 1447);
    for (let d = 1; d <= dim; d++) {
      const g = hToG(1447, m, d);
      assert.ok(g.year >= 2025 && g.year <= 2027, `1447-${m}-${d} → ${g.year}`);
      assert.ok(g.month >= 1 && g.month <= 12);
      assert.ok(g.day >= 1 && g.day <= 31);
    }
  }
});

// ── Widget params sanitisation ─────────────────────────────────────────────
function sanitize({ lang, offset, theme } = {}){
  const L = ['en','ar','ur'].includes(lang) ? lang : 'en';
  let O = parseInt(String(offset ?? '0'), 10); if (!Number.isFinite(O)) O = 0;
  O = Math.max(-2, Math.min(2, O));
  const T = ['light','dark','auto'].includes(theme) ? theme : 'light';
  return { L, O, T };
}
console.log('\nWidget parameter sanitisation:');
it('clamps offset to ±2', () => {
  assert.equal(sanitize({offset:'99'}).O, 2);
  assert.equal(sanitize({offset:'-99'}).O, -2);
});
it('rejects unknown lang/theme', () => {
  assert.equal(sanitize({lang:'zh'}).L, 'en');
  assert.equal(sanitize({theme:'neon'}).T, 'light');
});
it('accepts valid combos', () => {
  assert.deepEqual(sanitize({lang:'ar', offset:'-1', theme:'dark'}),
    { L:'ar', O:-1, T:'dark' });
});
it('defaults when missing', () => {
  assert.deepEqual(sanitize(), { L:'en', O:0, T:'light' });
});

// ── Converter boundary rules ──────────────────────────────────────────────
function hijriValid(y,m,d){ if(!(m>=1&&m<=12)) return false; if(!(d>=1&&d<=hijriDIM(m,y))) return false; if(y<1||y>2000) return false; return true; }
function gregValid(y,m,d){ const dt = new Date(Date.UTC(y,m-1,d)); return dt.getUTCFullYear()===y && dt.getUTCMonth()===m-1 && dt.getUTCDate()===d; }
console.log('\nDate validators:');
it('Gregorian 2026-02-30 rejected', () => assert.equal(gregValid(2026,2,30), false));
it('Gregorian 2024-02-29 accepted', () => assert.equal(gregValid(2024,2,29), true));
it('Hijri 1446-02-30 rejected (Safar is 29 days)', () => assert.equal(hijriValid(1446,2,30), false));
it('Hijri leap Dhul-Hijjah has 30 days when year is leap', () => {
  const leapYear = (() => { for (let y=1440;y<1460;y++) if (isHijriLeapYear(y)) return y; })();
  assert.equal(hijriValid(leapYear,12,30), true);
});
it('Hijri non-leap Dhul-Hijjah rejects day 30', () => {
  const nonLeap = (() => { for (let y=1440;y<1460;y++) if (!isHijriLeapYear(y)) return y; })();
  assert.equal(hijriValid(nonLeap,12,30), false);
});

// ── Umm al-Qura cross-validation ───────────────────────────────────────────
import { gregorianToHijri as uqG2H, hijriToGregorian as uqH2G, jdToHijri as uqJdToH } from '../src/lib/hijri-umm-al-qura.js';
function uqRoundTrip(y,m,d){ const h=uqG2H(y,m,d); const g=uqH2G(h.year,h.month,h.day); return g.year===y && g.month===m && g.day===d; }
console.log('\nUmm al-Qura algorithm:');
it('round-trip G→H→G for known date 1937-03-14 (1 Muharram 1356)', () => {
  const h = uqG2H(1937,3,14);
  assert.equal(h.year, 1356);
  assert.equal(h.month, 1);
  assert.equal(h.day, 1);
});
it('round-trip G→H→G for today', () => {
  const now = new Date();
  assert.ok(uqRoundTrip(now.getUTCFullYear(), now.getUTCMonth()+1, now.getUTCDate()));
});
it('round-trip G→H→G for 100 sample dates across range', () => {
  for (let i = 0; i < 100; i++) {
    const y = 1940 + Math.floor(Math.random() * 110);
    const m = 1 + Math.floor(Math.random() * 12);
    const d = 1 + Math.floor(Math.random() * 28);
    assert.ok(uqRoundTrip(y, m, d), `Failed at ${y}-${m}-${d}`);
  }
});
it('Umm al-Qura differs from Kuwaiti for some dates (algorithm is distinct)', () => {
  let differs = false;
  for (let y = 2000; y < 2050; y++) {
    const h1 = gToH(y, 1, 1);
    const h2 = uqG2H(y, 1, 1);
    if (h1.year !== h2.year || h1.month !== h2.month || h1.day !== h2.day) { differs = true; break; }
  }
  assert.ok(differs, 'Expected at least one difference between Kuwaiti and Umm al-Qura');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
