#!/usr/bin/env node
/**
 * Build printable Hijri ↔ Gregorian calendar PDFs.
 *
 * Produces one PDF per Gregorian year passed on the command line (defaults
 * to the current year and the next year). Each month occupies one A4 page:
 *   - Page header with the HijriToday logo wordmark and the source URL.
 *   - Month + year in big type (Gregorian).
 *   - Secondary line: the Hijri months that overlap this Gregorian month.
 *   - Weekday headers (Sun–Sat) and a 7×6 day grid with Gregorian day
 *     numbers on top and the corresponding Hijri day underneath.
 *   - Footnote: "Hijri tabular (Kuwaiti) — may differ from lunar sighting
 *     by ±1 day".
 *
 * Output path: public/pdf/HijriCalendar-<year>.pdf
 *
 * Runtime dependency: pdfkit (installed as a devDependency).
 */
import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ISLAMIC_EPOCH_JD, LEAP_YEARS_IN_CYCLE, DAYS_IN_MONTHS_NORMAL, DAYS_PER_30_YEAR_CYCLE,
  gregorianToJD, jdToHijri, isLeapYear, daysInMonth, gregorianToHijri,
} from '../src/lib/hijri.js';
import { jdToHijri as uqJdToHijri, gregorianToHijri as uqGregorianToHijri } from '../src/lib/hijri-umm-al-qura.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'public', 'pdf');
fs.mkdirSync(outDir, { recursive: true });

const isHijriLeapYear = isLeapYear;
const hijriDIM = daysInMonth;
const gToJD = gregorianToJD;
const jdToH = jdToHijri;
const gToH = gregorianToHijri;
const uqGToH = uqGregorianToHijri;

const HIJRI_MONTHS_EN = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", "Jumada al-Awwal",
  'Jumada al-Thani', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal',
  "Dhu al-Qi'dah", 'Dhu al-Hijjah',
];

function daysInGregorianMonth(y, m){ return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
function firstWeekdayOfMonth(y, m){ return new Date(Date.UTC(y, m-1, 1)).getUTCDay(); } // 0=Sun

const GREGORIAN_MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];
const WEEKDAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

// ── Colours & layout ────────────────────────────────────────────────────
const C = {
  ink:     '#0f172a',
  muted:   '#64748b',
  accent:  '#0f766e',   // teal
  gold:    '#b45309',
  soft:    '#f8fafc',
  border:  '#e2e8f0',
  cellBg:  '#ffffff',
  cellAlt: '#f1f5f9',
};

function drawHeader(doc, year){
  doc.save();
  // Logo wordmark (vector-style): crescent + text
  doc.circle(60, 54, 14).fillColor(C.accent).fill();
  doc.circle(65, 51, 12).fillColor('#ffffff').fill();
  doc.fillColor(C.ink).font('Helvetica-Bold').fontSize(18).text('HijriToday', 86, 44);
  doc.fillColor(C.muted).font('Helvetica').fontSize(9).text('hijritoday.org', 86, 66);

  doc.fillColor(C.muted).fontSize(10)
     .text(`Hijri / Gregorian ${year} — printable calendar`, 0, 46, { align: 'right', width: doc.page.width - 50 });

  // Separator line
  doc.strokeColor(C.border).lineWidth(0.6)
     .moveTo(50, 86).lineTo(doc.page.width - 50, 86).stroke();
  doc.restore();
}

function drawFooter(doc, algorithm = 'kuwaiti'){
  doc.save();
  const y = doc.page.height - 40;
  const algoLabel = algorithm === 'umm-al-qura'
    ? 'Umm al-Qura (KACST) — official Saudi calendar'
    : 'Kuwaiti tabular — may differ from lunar sighting by ±1 day';
  doc.strokeColor(C.border).lineWidth(0.6)
     .moveTo(50, y).lineTo(doc.page.width - 50, y).stroke();
  doc.fillColor(C.muted).font('Helvetica').fontSize(8)
     .text(`Hijri dates computed using the ${algoLabel}.`,
           50, y + 6, { width: doc.page.width - 100, align: 'center' });
  doc.fillColor(C.accent).font('Helvetica-Bold').fontSize(8)
     .text('https://hijritoday.org', 50, y + 20, { width: doc.page.width - 100, align: 'center', link: 'https://hijritoday.org' });
  doc.restore();
}

function drawMonthGrid(doc, year, month /* 1..12 */, algorithm = 'kuwaiti'){
  const g2hFn = algorithm === 'umm-al-qura' ? uqGToH : gToH;
  const dim = daysInGregorianMonth(year, month);
  const first = firstWeekdayOfMonth(year, month);

  // Compute the Hijri span for header subtitle
  const hStart = g2hFn(year, month, 1);
  const hEnd = g2hFn(year, month, dim);
  let subtitle;
  if (hStart.year === hEnd.year && hStart.month === hEnd.month) {
    subtitle = `${HIJRI_MONTHS_EN[hStart.month-1]} ${hStart.year} AH`;
  } else if (hStart.year === hEnd.year) {
    subtitle = `${HIJRI_MONTHS_EN[hStart.month-1]} – ${HIJRI_MONTHS_EN[hEnd.month-1]} ${hStart.year} AH`;
  } else {
    subtitle = `${HIJRI_MONTHS_EN[hStart.month-1]} ${hStart.year} AH – ${HIJRI_MONTHS_EN[hEnd.month-1]} ${hEnd.year} AH`;
  }

  doc.fillColor(C.ink).font('Helvetica-Bold').fontSize(28).text(`${GREGORIAN_MONTHS[month-1]} ${year}`, 50, 104);
  doc.fillColor(C.accent).font('Helvetica').fontSize(12).text(subtitle, 50, 138);

  // Grid metrics
  const gridTop = 176;
  const gridLeft = 50;
  const gridWidth = doc.page.width - 100;
  const cellW = gridWidth / 7;
  const headerH = 22;
  const cellH = (doc.page.height - 40 - gridTop - headerH) / 6;

  // Weekday header
  for (let i = 0; i < 7; i++) {
    const x = gridLeft + i * cellW;
    doc.rect(x, gridTop, cellW, headerH).fillColor(C.soft).fill();
    doc.fillColor(C.muted).font('Helvetica-Bold').fontSize(9)
       .text(WEEKDAYS[i], x, gridTop + 7, { width: cellW, align: 'center' });
  }
  doc.strokeColor(C.border).lineWidth(0.5).rect(gridLeft, gridTop, gridWidth, headerH).stroke();

  // Day cells
  const totalCells = 42; // 7×6
  for (let i = 0; i < totalCells; i++) {
    const col = i % 7;
    const row = Math.floor(i / 7);
    const x = gridLeft + col * cellW;
    const y = gridTop + headerH + row * cellH;
    const dayNumber = i - first + 1;
    const inMonth = dayNumber >= 1 && dayNumber <= dim;

    doc.rect(x, y, cellW, cellH).fillColor(inMonth ? C.cellBg : C.cellAlt).fill();
    doc.strokeColor(C.border).lineWidth(0.3).rect(x, y, cellW, cellH).stroke();

    if (!inMonth) continue;

    const h = g2hFn(year, month, dayNumber);
    const isFri = col === 5;
    const isMajor = (h.month === 9 && h.day === 1) ||          // Ramadan 1
                    (h.month === 10 && h.day === 1) ||         // Eid al-Fitr
                    (h.month === 12 && h.day === 10) ||        // Eid al-Adha
                    (h.month === 1 && h.day === 1) ||          // Hijri New Year
                    (h.month === 1 && h.day === 10);           // Ashura

    // Gregorian day (top-left)
    doc.fillColor(isFri ? C.accent : C.ink).font('Helvetica-Bold').fontSize(12)
       .text(String(dayNumber), x + 6, y + 5);

    // Hijri day (bottom-right)
    doc.fillColor(isMajor ? C.gold : C.muted).font('Helvetica').fontSize(9)
       .text(String(h.day), x, y + cellH - 14, { width: cellW - 6, align: 'right' });

    // Optional Hijri month marker on the 1st of every Hijri month
    if (h.day === 1) {
      doc.fillColor(C.gold).font('Helvetica-Oblique').fontSize(6.5)
         .text(HIJRI_MONTHS_EN[h.month-1], x + 4, y + cellH - 22, { width: cellW - 8, align: 'left' });
    }
  }
}

function buildYear(year, algorithm = 'kuwaiti'){
  const algoSuffix = algorithm === 'umm-al-qura' ? '-umm-al-qura' : '';
  const filename = `HijriCalendar-${year}${algoSuffix}.pdf`;
  const outFile = path.join(outDir, filename);
  const doc = new PDFDocument({ size: 'A4', margin: 0, info: {
    Title: `Hijri Calendar ${year}`,
    Author: 'HijriToday',
    Subject: `Hijri ↔ Gregorian calendar for ${year}`,
    Keywords: `hijri, islamic, calendar, gregorian, ${algorithm}`,
    Producer: 'HijriToday/pdfkit',
  }});
  const stream = fs.createWriteStream(outFile);
  doc.pipe(stream);

  for (let m = 1; m <= 12; m++) {
    if (m > 1) doc.addPage({ size: 'A4', margin: 0 });
    drawHeader(doc, year);
    drawMonthGrid(doc, year, m, algorithm);
    drawFooter(doc, algorithm);
  }

  doc.end();
  return new Promise((resolve, reject) => {
    stream.on('finish', () => {
      const size = fs.statSync(outFile).size;
      console.log(`→ wrote ${path.relative(root, outFile)} (${(size/1024).toFixed(1)} KB)`);
      resolve();
    });
    stream.on('error', reject);
  });
}

const years = process.argv.slice(2).length
  ? process.argv.slice(2).map(Number)
  : [new Date().getFullYear(), new Date().getFullYear() + 1];

for (const y of years) {
  await buildYear(y, 'kuwaiti');
  await buildYear(y, 'umm-al-qura');
}
