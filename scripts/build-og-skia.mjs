import { Canvas, FontLibrary } from 'skia-canvas';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import path from 'path';

const { DB } = await import('../src/generated/db-index.js');
const { gregorianToHijri } = await import('../src/lib/hijri-umm-al-qura.js');

// ── Fonts (original unpatched — skia uses CoreText handles all GSUB natively) ──
FontLibrary.use('Noto Sans Arabic', [
  readFileSync('/Users/brian/Downloads/Noto_Sans_Arabic/static/NotoSansArabic-Bold.ttf'),
  readFileSync('/Users/brian/Downloads/Noto_Sans_Arabic/static/NotoSansArabic-Regular.ttf'),
]);
FontLibrary.use('Inter', [readFileSync('./src/lib/fonts/NotoSans-Regular.ttf')]);

// ── Helpers ────────────────────────────────────────────────────────────────
const AR_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الثاني', 'جمادى الأولى', 'جمادى الثانية',
  'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
const EN_MONTHS = ['January','February','March','April','May','June',
  'July','August','September','October','November','December'];
const AR_DAYS = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const EN_DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const EN_HIJRI = ['Muharram','Safar',"Rabi' al-Awwal","Rabi' al-Thani",'Jumada al-Awwal','Jumada al-Thani',
  'Rajab',"Sha'ban",'Ramadan','Shawwal',"Dhu al-Qi'dah",'Dhu al-Hijjah'];

function arNum(n) { return String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); }
function getContent(day, arr) { return arr?.[day % arr.length]; }

const W = 1200, H = 610;
const CX = W / 2;

// Split text into lines that fit maxW, capped at maxLines
function wrapLines(ctx, text, maxW, font, maxLines = 8) {
  ctx.font = font;
  if (!text) return [''];
  const words = text.trim().split(/\s+/);
  const lines = [];
  for (const w of words) {
    const test = lines.length ? lines[lines.length - 1] + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && lines.length) {
      lines.push(w);
      if (lines.length >= maxLines) break;
    } else {
      lines[lines.length ? lines.length - 1 : 0] = test;
    }
  }
  return lines;
}

// Draw a text block: returns the y after drawing
function drawBlock(ctx, text, y, font, color, align, dir, lineH, maxW, maxLines) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.direction = dir;
  const lines = wrapLines(ctx, text, maxW, font, maxLines);
  for (const l of lines) {
    ctx.fillText(l, CX, y);
    y += lineH;
  }
  return y;
}

function drawCrescent(ctx, cx, cy, outerR, innerR, offsetX, offsetY) {
  // Draw a crescent moon: outer circle minus inner circle
  ctx.save();
  ctx.beginPath();
  // Outer circle (full moon)
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  // Inner circle (cutout) — offset to create crescent shape
  ctx.arc(cx + offsetX, cy + offsetY, innerR, 0, Math.PI * 2, true); // counter-clockwise to subtract
  ctx.closePath();
  ctx.restore();
}

function renderEnglish(canvas, d) {
  const ctx = canvas.getContext('2d');
  // bg — vertical gradient: top bright → bottom darker green (light effect)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#07b568');   // brighter top
  g.addColorStop(0.45, '#00AC5A'); // mid
  g.addColorStop(1, '#008044');   // darker bottom
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.direction = 'ltr';

  // Crescent watermark
  ctx.save(); ctx.translate(CX, H * 0.52); ctx.rotate(-0.35);
  ctx.beginPath(); ctx.arc(0, 0, 210, 0, Math.PI*2); ctx.arc(55, -30, 160, 0, Math.PI*2, true);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill(); ctx.restore();

  let y = 28;
  ctx.font = 'bold 56px Inter'; ctx.fillStyle = '#fbbf24';
  ctx.fillText(d.hijriEn, CX, y);

  y = 104;
  ctx.font = '24px Inter'; ctx.fillStyle = '#d1d5db';
  ctx.fillText(d.gregorianEn, CX, y);

  y = 148;
  ctx.strokeStyle = 'rgba(52,211,153,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(80, y); ctx.lineTo(W-80, y); ctx.stroke();

  y = 172;
  y = drawBlock(ctx, d.verseEn, y, '28px Inter', '#ffffff', 'center', 'ltr', 40, W-140, 4);

  y += 6;
  ctx.font = '22px Inter'; ctx.fillStyle = '#fbbf24';
  ctx.fillText(d.verseRefEn, CX, y);

  y += 42;
  ctx.strokeStyle = 'rgba(52,211,153,0.3)';
  ctx.beginPath(); ctx.moveTo(200, y); ctx.lineTo(W-200, y); ctx.stroke();

  y += 20;
  y = drawBlock(ctx, d.hadithEn, y, '22px Inter', '#ffffff', 'center', 'ltr', 32, W-140, 4);

  y += 8;
  ctx.font = '16px Inter'; ctx.fillStyle = '#ffffff';
  ctx.fillText(d.hadithRefEn, CX, y);

  ctx.font = 'bold 20px Inter'; ctx.fillStyle = '#fbbf24';
  ctx.fillText('HijriToday — Daily Verse & Hadith', CX, H - 48);
  ctx.font = 'bold 16px Inter'; ctx.fillStyle = '#fbbf24';
  ctx.fillText('www.hijritoday.org', CX, H - 24);
}

function renderArabic(canvas, d) {
  const ctx = canvas.getContext('2d');
  // bg — vertical gradient: top bright → bottom darker green
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#07b568');   // brighter top
  g.addColorStop(0.45, '#00AC5A'); // mid
  g.addColorStop(1, '#008044');   // darker bottom
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.direction = 'rtl';

  // Crescent watermark (opening faces right for RTL)
  ctx.save(); ctx.translate(CX, H * 0.52); ctx.rotate(0.35);
  ctx.beginPath(); ctx.arc(0, 0, 210, 0, Math.PI*2); ctx.arc(-55, -30, 160, 0, Math.PI*2, true);
  ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill(); ctx.restore();

  let y = 28;
  ctx.font = 'bold 64px "Noto Sans Arabic"'; ctx.fillStyle = '#fbbf24';
  ctx.fillText(d.hijriAr, CX, y);

  y = 108;
  ctx.font = '24px "Noto Sans Arabic"'; ctx.fillStyle = '#d1d5db';
  ctx.fillText(d.gregorianAr, CX, y);

  y = 150;
  ctx.strokeStyle = 'rgba(52,211,153,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(80, y); ctx.lineTo(W-80, y); ctx.stroke();

  y = 174;
  y = drawBlock(ctx, d.verseAr, y, '30px "Noto Sans Arabic"', '#ffffff', 'center', 'rtl', 46, W-140, 5);

  y += 6;
  ctx.font = '22px "Noto Sans Arabic"'; ctx.fillStyle = '#fbbf24';
  ctx.fillText(d.verseRefAr, CX, y);

  y += 44;
  ctx.strokeStyle = 'rgba(52,211,153,0.3)';
  ctx.beginPath(); ctx.moveTo(200, y); ctx.lineTo(W-200, y); ctx.stroke();

  y += 20;
  y = drawBlock(ctx, d.hadithAr, y, '24px "Noto Sans Arabic"', '#ffffff', 'center', 'rtl', 36, W-140, 5);

  y += 8;
  ctx.font = '18px "Noto Sans Arabic"'; ctx.fillStyle = '#ffffff';
  ctx.fillText(d.hadithRefAr, CX, y);

  ctx.font = 'bold 20px "Noto Sans Arabic"'; ctx.fillStyle = '#fbbf24';
  ctx.fillText('هجري توداي — آية وحديث اليوم', CX, H - 48);
  ctx.font = 'bold 16px "Noto Sans Arabic"'; ctx.fillStyle = '#fbbf24';
  ctx.fillText('www.hijritoday.org', CX, H - 24);
}

// ── Main ───────────────────────────────────────────────────────────────────
const day = Math.floor((new Date() - new Date(new Date().getUTCFullYear(), 0, 0)) / 86400000);
const now = new Date();
const gY = now.getUTCFullYear(), gM = now.getUTCMonth()+1, gD = now.getUTCDate(), gDW = now.getUTCDay();
const hijri = gregorianToHijri(gY, gM, gD);
const verse = getContent(day, DB.daily_verses);
const hadith = getContent(day, DB.daily_hadiths);
if (!verse || !hadith) { console.error('Missing daily content'); process.exit(1); }

const d = {
  hijriAr: `${arNum(hijri.day)} ${AR_MONTHS[hijri.month-1]} ${arNum(hijri.year)} هـ`,
  gregorianAr: `${AR_DAYS[gDW]}، ${gD} ${EN_MONTHS[gM-1]} ${gY}`,
  verseAr: verse.arabic || '',
  verseRefAr: `— ${verse.surah_name_ar || verse.surah_name_en} ${verse.surah}:${verse.ayah}`,
  hadithAr: hadith.ar || hadith.arabic || '',
  hadithRefAr: `— حديث${hadith.enNarrator ? ' '+hadith.enNarrator+'،' : ''} ${hadith.ref||''}`,
  hijriEn: `${hijri.day} ${EN_HIJRI[hijri.month-1]} ${hijri.year} AH`,
  gregorianEn: `${EN_DAYS[gDW]}, ${EN_MONTHS[gM-1]} ${gD}, ${gY}`,
  verseEn: verse.en || '',
  verseRefEn: `— ${verse.surah_name_en} ${verse.surah}:${verse.ayah}`,
  hadithEn: hadith.en || '',
  hadithRefEn: `— Hadith${hadith.enNarrator ? ' '+hadith.enNarrator+',' : ''} ${hadith.ref||''}`,
};

const outDir = './generated/og-test';
mkdirSync(outDir, { recursive: true });

for (const lang of ['ar', 'en']) {
  console.log(`Rendering ${lang.toUpperCase()}...`);
  const canvas = new Canvas(W, H);
  if (lang === 'ar') renderArabic(canvas, d);
  else renderEnglish(canvas, d);
  const png = canvas.toBufferSync('png');
  const fp = path.join(outDir, `today-${lang}-skia.png`);
  writeFileSync(fp, png);
  console.log(`  ✓ ${fp} (${(png.byteLength/1024).toFixed(0)} KB)`);
}
