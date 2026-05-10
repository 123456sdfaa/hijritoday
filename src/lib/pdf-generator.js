/**
 * ──────────────────────────────────────────────────────────────────────────────
 * HijriToday — Runtime PDF Generator (pdf-lib, Worker-compatible)
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * Generates a 12-page A4 PDF with Hijri ↔ Gregorian calendar for a given year.
 * Supports an optional date-adjustment offset (-2 … +2) that shifts all Hijri
 * dates in the grid.
 *
 * This module is a faithful port of scripts/build-pdf.mjs (pdfkit) to pdf-lib
 * so it can run inside a Cloudflare Worker without Node.js file-system APIs.
 *
 * @module pdf-generator
 */

import { PDFDocument, rgb, StandardFonts, degrees } from 'pdf-lib';
import {
  ISLAMIC_EPOCH_JD, LEAP_YEARS_IN_CYCLE, DAYS_IN_MONTHS_NORMAL, DAYS_PER_30_YEAR_CYCLE,
  gregorianToJD, jdToHijri, isLeapYear, daysInMonth,
} from './hijri.js';
import { jdToHijri as uqJdToHijri } from './hijri-umm-al-qura.js';

const isHijriLeapYear = isLeapYear;
const hijriDIM = daysInMonth;
const gToJD = gregorianToJD;
const jdToH = jdToHijri;
const uqJdToH = uqJdToHijri;

const HIJRI_MONTHS_EN = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Awwal',
  'Jumada al-Thani', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal',
  "Dhu al-Qi'dah", 'Dhu al-Hijjah',
];

const GREGORIAN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Convert Gregorian date to Hijri, with optional day adjustment and algorithm */
function gToH(y, m, d, adjustment = 0, algorithm = 'kuwaiti') {
  const jdToHijriFn = algorithm === 'umm-al-qura' ? uqJdToH : jdToH;
  if (adjustment === 0) return jdToHijriFn(gToJD(y, m, d));
  const jd = gToJD(y, m, d);
  const hijri = jdToHijriFn(jd);
  const adjustedJd = jd + adjustment;
  return jdToHijriFn(adjustedJd);
}

function daysInGregorianMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function firstWeekdayOfMonth(y, m) {
  return new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); // 0=Sun
}

// ── Colours ──────────────────────────────────────────────────────────────────
const C = {
  ink: rgb(0.059, 0.090, 0.165),       // #0f172a
  muted: rgb(0.392, 0.451, 0.545),      // #64748b
  accent: rgb(0.059, 0.463, 0.431),     // #0f766e
  gold: rgb(0.706, 0.325, 0.035),       // #b45309
  soft: rgb(0.973, 0.984, 0.988),       // #f8fafc
  border: rgb(0.886, 0.910, 0.941),     // #e2e8f0
  cellBg: rgb(1, 1, 1),                 // #ffffff
  cellAlt: rgb(0.945, 0.961, 0.976),    // #f1f5f9
  white: rgb(1, 1, 1),
};

// ── A4 dimensions (points) ──────────────────────────────────────────────────
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 50;
const GRID_LEFT = MARGIN;
const GRID_TOP = 176;
const HEADER_H = 22;
const CELL_W = (PAGE_W - 2 * MARGIN) / 7;
const CELL_H = (PAGE_H - 40 - GRID_TOP - HEADER_H) / 6;

// ── Drawing helpers ──────────────────────────────────────────────────────────

function drawHeader(page, fonts, year) {
  const { helveticaBold, helvetica } = fonts;

  // Logo: crescent approximation (circle + overlapping circle for cutout)
  page.drawCircle({ x: 60, y: PAGE_H - 54, size: 14, color: C.accent });
  page.drawCircle({ x: 65, y: PAGE_H - 51, size: 12, color: C.white });

  // Wordmark
  page.drawText('HijriToday', {
    x: 86, y: PAGE_H - 64,
    size: 18, font: helveticaBold, color: C.ink,
  });
  page.drawText('hijritoday.org', {
    x: 86, y: PAGE_H - 78,
    size: 9, font: helvetica, color: C.muted,
  });

  // Right-aligned subtitle
  const subtitle = `Hijri / Gregorian ${year} — printable calendar`;
  const subW = helvetica.widthOfTextAtSize(subtitle, 10);
  page.drawText(subtitle, {
    x: PAGE_W - MARGIN - subW, y: PAGE_H - 58,
    size: 10, font: helvetica, color: C.muted,
  });

  // Separator line
  page.drawLine({
    start: { x: MARGIN, y: PAGE_H - 86 },
    end: { x: PAGE_W - MARGIN, y: PAGE_H - 86 },
    thickness: 0.6, color: C.border,
  });
}

function drawFooter(page, fonts) {
  const { helveticaBold } = fonts;
  const y = 40;

  page.drawLine({
    start: { x: MARGIN, y: y + 14 },
    end: { x: PAGE_W - MARGIN, y: y + 14 },
    thickness: 0.6, color: C.border,
  });

  const url = 'https://hijritoday.org';
  const urlW = helveticaBold.widthOfTextAtSize(url, 8);
  page.drawText(url, {
    x: (PAGE_W - urlW) / 2, y: y,
    size: 8, font: helveticaBold, color: C.accent,
  });
}

function drawMonthGrid(page, fonts, year, month, adjustment, algorithm) {
  const { helveticaBold, helvetica, helveticaOblique } = fonts;
  const dim = daysInGregorianMonth(year, month);
  const first = firstWeekdayOfMonth(year, month);

  // Hijri span for subtitle
  const hStart = gToH(year, month, 1, adjustment);
  const hEnd = gToH(year, month, dim, adjustment);
  let subtitle;
  if (hStart.year === hEnd.year && hStart.month === hEnd.month) {
    subtitle = `${HIJRI_MONTHS_EN[hStart.month - 1]} ${hStart.year} AH`;
  } else if (hStart.year === hEnd.year) {
    subtitle = `${HIJRI_MONTHS_EN[hStart.month - 1]} \u2013 ${HIJRI_MONTHS_EN[hEnd.month - 1]} ${hStart.year} AH`;
  } else {
    subtitle = `${HIJRI_MONTHS_EN[hStart.month - 1]} ${hStart.year} AH \u2013 ${HIJRI_MONTHS_EN[hEnd.month - 1]} ${hEnd.year} AH`;
  }

  // Month title (pdf-lib y is from bottom)
  const titleY = PAGE_H - 104;
  page.drawText(`${GREGORIAN_MONTHS[month - 1]} ${year}`, {
    x: MARGIN, y: titleY,
    size: 28, font: helveticaBold, color: C.ink,
  });

  const subY = PAGE_H - 138;
  page.drawText(subtitle, {
    x: MARGIN, y: subY,
    size: 12, font: helvetica, color: C.accent,
  });

  // Weekday header row
  for (let i = 0; i < 7; i++) {
    const x = GRID_LEFT + i * CELL_W;
    const y = PAGE_H - GRID_TOP;
    page.drawRectangle({
      x, y: y - HEADER_H, width: CELL_W, height: HEADER_H,
      color: C.soft,
    });
    const dayW = helveticaBold.widthOfTextAtSize(WEEKDAYS[i], 9);
    page.drawText(WEEKDAYS[i], {
      x: x + (CELL_W - dayW) / 2, y: y - 15,
      size: 9, font: helveticaBold, color: C.muted,
    });
  }
  // Header border
  page.drawRectangle({
    x: GRID_LEFT, y: PAGE_H - GRID_TOP - HEADER_H,
    width: PAGE_W - 2 * MARGIN, height: HEADER_H,
    borderColor: C.border, borderWidth: 0.5,
  });

  // Day cells (7 columns × 6 rows)
  const totalCells = 42;
  for (let i = 0; i < totalCells; i++) {
    const col = i % 7;
    const row = Math.floor(i / 7);
    const x = GRID_LEFT + col * CELL_W;
    const cellTop = PAGE_H - GRID_TOP - HEADER_H - row * CELL_H;
    const dayNumber = i - first + 1;
    const inMonth = dayNumber >= 1 && dayNumber <= dim;

    // Cell background
    page.drawRectangle({
      x, y: cellTop - CELL_H, width: CELL_W, height: CELL_H,
      color: inMonth ? C.cellBg : C.cellAlt,
    });
    page.drawRectangle({
      x, y: cellTop - CELL_H, width: CELL_W, height: CELL_H,
      borderColor: C.border, borderWidth: 0.3,
    });

    if (!inMonth) continue;

    const h = gToH(year, month, dayNumber, adjustment, algorithm);
    const isFri = col === 5;
    const isMajor =
      (h.month === 9 && h.day === 1) ||       // Ramadan 1
      (h.month === 10 && h.day === 1) ||      // Eid al-Fitr
      (h.month === 12 && h.day === 10) ||     // Eid al-Adha
      (h.month === 1 && h.day === 1) ||       // Hijri New Year
      (h.month === 1 && h.day === 10);        // Ashura

    // Gregorian day (top-left)
    page.drawText(String(dayNumber), {
      x: x + 6, y: cellTop - 16,
      size: 12, font: helveticaBold,
      color: isFri ? C.accent : C.ink,
    });

    // Hijri day (bottom-right)
    const hDayStr = String(h.day);
    const hDayW = helvetica.widthOfTextAtSize(hDayStr, 9);
    page.drawText(hDayStr, {
      x: x + CELL_W - hDayW - 6, y: cellTop - CELL_H + 6,
      size: 9, font: helvetica,
      color: isMajor ? C.gold : C.muted,
    });

    // Hijri month marker on the 1st of every Hijri month
    if (h.day === 1) {
      const monthName = HIJRI_MONTHS_EN[h.month - 1];
      page.drawText(monthName, {
        x: x + 4, y: cellTop - CELL_H + 18,
        size: 6.5, font: helveticaOblique, color: C.gold,
      });
    }
  }
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Generate a 12-page A4 PDF calendar for the given Gregorian year.
 *
 * @param {number} year  - Gregorian year (2000–2099)
 * @param {number} adjustment - Hijri day offset (-2 … +2, default 0)
 * @returns {Promise<Uint8Array>} PDF bytes
 */
export async function generateCalendarPdf(year, adjustment = 0, algorithm = 'kuwaiti') {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Hijri Calendar ${year}`);
  pdfDoc.setAuthor('HijriToday');
  pdfDoc.setSubject(`Hijri \u2194 Gregorian calendar for ${year}`);
  pdfDoc.setKeywords(['hijri', 'islamic', 'calendar', 'gregorian', algorithm]);
  pdfDoc.setProducer('HijriToday/pdf-lib');

  // Embed standard fonts (available everywhere, no external files needed)
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const helveticaOblique = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
  const fonts = { helvetica, helveticaBold, helveticaOblique };

  for (let m = 1; m <= 12; m++) {
    const page = pdfDoc.addPage([PAGE_W, PAGE_H]);
    drawHeader(page, fonts, year);
    drawMonthGrid(page, fonts, year, m, adjustment, algorithm);
    drawFooter(page, fonts);
  }

  return pdfDoc.save();
}
