import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import satori from 'satori';
import { Resvg, initWasm } from '@resvg/resvg-wasm';

// Initialize resvg-wasm with the binary file
const wasmModule = readFileSync(new URL('../node_modules/@resvg/resvg-wasm/index_bg.wasm', import.meta.url));
await initWasm(wasmModule);

// ── Helpers ────────────────────────────────────────────────────────────────
function dayOfYear() {
  const now = new Date();
  return Math.floor((now - new Date(now.getUTCFullYear(), 0, 0)) / 86_400_000);
}

function truncate(text, max, suffix = '…') {
  if (!text || text.length <= max) return text || '';
  let truncated = text.slice(0, max);
  const lastSpace = truncated.lastIndexOf(' ');
  if (lastSpace > max * 0.7) truncated = truncated.slice(0, lastSpace);
  return truncated + suffix;
}

function monthNameAr(m) {
  return ['محرم', 'صفر', 'ربيع الأول', 'ربيع الثاني', 'جمادى الأولى', 'جمادى الثانية',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'][m - 1];
}

function dayNameAr(d) {
  return ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d];
}

function arabicDigits(n) {
  return String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
}

const COLORS = {
  bg1: '#064e3b', bg2: '#047857', accent: '#fbbf24', accentDim: '#f59e0b',
  text: '#ffffff', textDim: '#d1d5db', muted: '#94a3b8', divider: '#34d399',
};

function renderLayout({ isArabic, hijriDate, gregorianDate, verseText, verseRef, hadithText, hadithRef }) {
  return {
    type: 'div',
    props: {
      style: {
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'space-between',
        width: 1200, height: 610,
        background: `linear-gradient(135deg, ${COLORS.bg1} 0%, ${COLORS.bg2} 100%)`,
        padding: '24px 48px 20px 48px',
        fontFamily: isArabic ? 'Amiri' : 'Inter',
        direction: 'ltr',
        overflow: 'hidden',
      },
      children: [
        { type: 'div', props: { style: { display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingBottom: 8 }, children: [
          { type: 'span', props: { style: { fontSize: 16, color: COLORS.textDim, fontWeight: 600, letterSpacing: '0.05em' }, children: 'www.hijritoday.org' } },
        ] } },
        { type: 'div', props: { style: { width: '100%', height: 1, background: `${COLORS.divider}33`, marginTop: 2, marginBottom: 2 } } },
        { type: 'div', props: { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }, children: [
          { type: 'div', props: { style: { fontSize: isArabic ? 48 : 52, fontWeight: 700, color: COLORS.text, lineHeight: 1.2, textAlign: 'center', fontFamily: isArabic ? 'Amiri' : 'Inter' }, children: isArabic ? hijriDate.ar : hijriDate.en } },
          { type: 'div', props: { style: { fontSize: isArabic ? 22 : 24, color: COLORS.accent, marginTop: 6, textAlign: 'center' }, children: isArabic ? gregorianDate.ar : gregorianDate.en } },
        ] } },
        { type: 'div', props: { style: { width: '100%', height: 1, background: `${COLORS.divider}33`, marginTop: 2, marginBottom: 2 } } },
        { type: 'div', props: { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', maxWidth: 1080, paddingLeft: 10, paddingRight: 10 }, children: [
          { type: 'div', props: { style: { fontSize: isArabic ? 34 : 28, fontWeight: isArabic ? 700 : 400, lineHeight: 1.6, textAlign: 'center', fontFamily: isArabic ? 'Amiri' : 'Inter', color: isArabic ? COLORS.accent : COLORS.text, direction: isArabic ? 'rtl' : 'ltr' }, children: verseText } },
          { type: 'div', props: { style: { fontSize: isArabic ? 18 : 16, color: COLORS.accentDim, marginTop: 8, textAlign: 'center' }, children: verseRef } },
        ] } },
        { type: 'div', props: { style: { width: '100%', height: 1, background: `${COLORS.divider}33`, marginTop: 2, marginBottom: 2 } } },
        { type: 'div', props: { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', maxWidth: 1080, paddingLeft: 10, paddingRight: 10 }, children: [
          { type: 'div', props: { style: { fontSize: isArabic ? 28 : 22, fontWeight: isArabic ? 700 : 400, lineHeight: 1.5, textAlign: 'center', fontFamily: isArabic ? 'Amiri' : 'Inter', color: COLORS.textDim, direction: isArabic ? 'rtl' : 'ltr' }, children: isArabic ? hadithText : `"${hadithText}"` } },
          { type: 'div', props: { style: { fontSize: isArabic ? 16 : 14, color: COLORS.muted, marginTop: 4, textAlign: 'center' }, children: hadithRef } },
        ] } },
        { type: 'div', props: { style: { width: '100%', textAlign: 'center', fontSize: 14, color: COLORS.accent, paddingTop: 8, borderTop: `1px solid ${COLORS.divider}33` }, children: 'HijriToday — Daily Verse & Hadith' } },
      ],
    },
  };
}

// ── Load fonts ─────────────────────────────────────────────────────────────
function loadFont(path, name, weight = 400) {
  return { name, weight, data: readFileSync(path).buffer };
}

const FONTS_LATIN = [
  loadFont(new URL('../src/lib/fonts/NotoSans-Regular.ttf', import.meta.url), 'Inter', 400),
  loadFont(new URL('../src/lib/fonts/NotoSans-Regular.ttf', import.meta.url), 'Inter', 600),
  loadFont(new URL('../src/lib/fonts/NotoSans-Regular.ttf', import.meta.url), 'Inter', 700),
];

const FONTS_ARABIC = [
  loadFont(new URL('../src/lib/fonts/NotoSansArabic-Bold.ttf', import.meta.url), 'Amiri', 700),
];

// ── Load data ──────────────────────────────────────────────────────────────
const { DB } = await import('../src/generated/db-index.js');
const { gregorianToJD } = await import('../src/lib/hijri.js');

// Use Umm al-Qura as default algorithm (matching production)
const { gregorianToHijri } = await import('../src/lib/hijri-umm-al-qura.js');

function getContent(day, data) {
  if (!data || data.length === 0) return null;
  return data[day % data.length];
}

// ── Generate ───────────────────────────────────────────────────────────────
async function generateDayImage(dayOfYear, lang, offset = 0) {
  const year = new Date().getUTCFullYear();
  const date = new Date(year, 0, dayOfYear);
  // Apply offset for adjusted date
  if (offset !== 0) date.setDate(date.getDate() + offset);

  const gYear = date.getUTCFullYear();
  const gMonth = date.getUTCMonth() + 1;
  const gDay = date.getDate();
  const gDayOfWeek = (Math.floor(gregorianToJD(gYear, gMonth, gDay)) + 1) % 7;

  const hijri = gregorianToHijri(gYear, gMonth, gDay);
  const verse = getContent(dayOfYear, DB.daily_verses);
  const hadith = getContent(dayOfYear, DB.daily_hadiths);

  if (!verse || !hadith) {
    console.error(`Missing content for day ${dayOfYear}`);
    return null;
  }

  const isArabic = lang === 'ar';
  const dayName = isArabic ? dayNameAr(gDayOfWeek) : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][gDayOfWeek];
  const monthNameEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][gMonth - 1];

  const gregorianEn = `${dayName}, ${monthNameEn} ${gDay}, ${gYear}`;
  const gregorianAr = `${dayName}، ${gDay} ${monthNameEn} ${gYear}`;
  const hijriEn = `${hijri.day} ${['Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Awwal', 'Jumada al-Thani', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah'][hijri.month - 1]} ${hijri.year} AH`;
  const hijriAr = `${arabicDigits(hijri.day)} ${monthNameAr(hijri.month)} ${arabicDigits(hijri.year)} هـ`;

  const verseText = isArabic ? verse.arabic : truncate(verse[lang] || verse.en, 200);
  const verseRef = isArabic
    ? `— ${verse.surah_name_ar || verse.surah_name_en} ${verse.surah}:${verse.ayah}`
    : `— ${verse.surah_name_en} ${verse.surah}:${verse.ayah}`;

  const hadithText = isArabic ? truncate(hadith.ar, 150) : truncate(hadith.en, 150);
  const hadithRef = isArabic
    ? `— حديث (${hadith.enNarrator ? hadith.enNarrator + '، ' : ''}${hadith.ref || ''})`
    : `— Hadith (${hadith.enNarrator ? hadith.enNarrator + ', ' : ''}${hadith.ref || ''})`;

  const tree = renderLayout({
    isArabic,
    hijriDate: { ar: hijriAr, en: hijriEn },
    gregorianDate: { ar: gregorianAr, en: gregorianEn },
    verseText, verseRef, hadithText, hadithRef,
  });

  const fonts = isArabic ? FONTS_ARABIC : FONTS_LATIN;

  console.log(`  Rendering day ${dayOfYear} (${gYear}-${gMonth}-${gDay}) lang=${lang} offset=${offset}...`);
  const svg = await satori(tree, { width: 1200, height: 610, fonts });

  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } });
  const pngBuffer = resvg.render().asPng();

  return pngBuffer;
}

// ── Main ───────────────────────────────────────────────────────────────────
const today = dayOfYear();
console.log(`Generating OG image for day ${today}...`);

const outDir = new URL('../generated/og-test', import.meta.url);
mkdirSync(outDir, { recursive: true });

for (const lang of ['en', 'ar']) {
  for (const offset of [0]) {
    try {
      const png = await generateDayImage(today, lang, offset);
      if (png) {
        const filename = `today-${lang}${offset !== 0 ? `-offset${offset}` : ''}.png`;
        writeFileSync(new URL(filename, outDir), Buffer.from(png));
        console.log(`  ✓ Wrote ${filename} (${(png.byteLength / 1024).toFixed(0)} KB)`);
      }
    } catch (e) {
      console.error(`  ✗ ${lang} offset=${offset}: ${e.message}`);
    }
  }
}

console.log('Done!');
