#!/usr/bin/env node
/**
 * ──────────────────────────────────────────────────────────────────────────────
 * Ummah Calendar — Date Mapping Generator
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * Generates SQL INSERT statements for the dates table, mapping Gregorian dates
 * to their corresponding Hijri dates for any year range.
 *
 * Usage:
 *   node scripts/generate-dates.js --start 2025 --end 2035
 *   node scripts/generate-dates.js --start 2026
 *   node scripts/generate-dates.js                     # defaults to current year
 *
 * Output can be piped to D1:
 *   node scripts/generate-dates.js --start 2025 --end 2030 | wrangler d1 execute ummah-calendar-db --file=-
 *
 * @module generate-dates
 */

'use strict';

// ──────────────────────────────────────────────────────────────────────────────
// Hijri Conversion (inlined for Node.js compatibility)
// ──────────────────────────────────────────────────────────────────────────────

const ISLAMIC_EPOCH_JD = 1948439.5;
const DAYS_PER_30_YEAR_CYCLE = 10631;
const LEAP_YEARS_IN_CYCLE = new Set([2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29]);
const DAYS_IN_MONTHS_NORMAL = [30, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 29];

function isHijriLeapYear(y) {
  return LEAP_YEARS_IN_CYCLE.has(((y - 1) % 30 + 30) % 30);
}
function hijriDaysInMonth(m, y) {
  return m === 12 ? (isHijriLeapYear(y) ? 30 : 29) : DAYS_IN_MONTHS_NORMAL[m - 1];
}
function gregorianToJD(y, m, d) {
  const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}
function jdToHijri(jd) {
  let rem = Math.floor(jd - ISLAMIC_EPOCH_JD) + 1;
  if (rem < 1) throw new Error(`Julian Day ${jd} is before the Islamic epoch`);
  let year = 1;
  const cycles = Math.floor((rem - 1) / DAYS_PER_30_YEAR_CYCLE);
  rem -= cycles * DAYS_PER_30_YEAR_CYCLE;
  year += cycles * 30;
  while (rem > 0) {
    const dim = isHijriLeapYear(year) ? 355 : 354;
    if (rem <= dim) break;
    rem -= dim;
    year++;
  }
  let month = 1;
  while (month <= 12) {
    const dim = hijriDaysInMonth(month, year);
    if (rem <= dim) break;
    rem -= dim;
    month++;
  }
  return { year, month, day: rem };
}
function gregorianToHijri(y, m, d) {
  return jdToHijri(gregorianToJD(y, m, d));
}

// ──────────────────────────────────────────────────────────────────────────────
// SQL Escaping
// ──────────────────────────────────────────────────────────────────────────────

function esc(val) {
  if (val === null || val === undefined) return 'NULL';
  return "'" + String(val).replace(/'/g, "''") + "'";
}

// ──────────────────────────────────────────────────────────────────────────────
// CLI Argument Parsing
// ──────────────────────────────────────────────────────────────────────────────

function parseArgs() {
  const args = process.argv.slice(2);
  let startYear = new Date().getFullYear();
  let endYear = startYear;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--start' && args[i + 1]) {
      startYear = parseInt(args[i + 1], 10);
      if (isNaN(startYear) || startYear < 1) {
        console.error('Error: --start must be a valid year (e.g., 2025)');
        process.exit(1);
      }
      i++;
    } else if (args[i] === '--end' && args[i + 1]) {
      endYear = parseInt(args[i + 1], 10);
      if (isNaN(endYear) || endYear < 1) {
        console.error('Error: --end must be a valid year (e.g., 2035)');
        process.exit(1);
      }
      i++;
    } else if (args[i] === '--help' || args[i] === '-h') {
      console.log('Usage: node generate-dates.js [--start YEAR] [--end YEAR]');
      console.log('');
      console.log('Options:');
      console.log('  --start YEAR  Start year (default: current year)');
      console.log('  --end YEAR    End year (default: same as start)');
      console.log('  --help, -h    Show this help message');
      console.log('');
      console.log('Examples:');
      console.log('  node generate-dates.js --start 2025 --end 2035');
      console.log('  node generate-dates.js --start 2026');
      process.exit(0);
    }
  }

  if (endYear < startYear) {
    console.error('Error: --end must be >= --start');
    process.exit(1);
  }

  return { startYear, endYear };
}

// ──────────────────────────────────────────────────────────────────────────────
// Date Generation
// ──────────────────────────────────────────────────────────────────────────────

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function generateDates(startYear, endYear) {
  const lines = [];

  lines.push('-- ──────────────────────────────────────────────────────────────────────────────');
  lines.push(`-- Ummah Calendar — Date Mappings (${startYear}–${endYear})`);
  lines.push(`-- Generated: ${new Date().toISOString()}`);
  lines.push('-- Run with: wrangler d1 execute ummah-calendar-db --file=-');
  lines.push('-- ──────────────────────────────────────────────────────────────────────────────');
  lines.push('');
  lines.push('BEGIN TRANSACTION;');
  lines.push('');

  let totalCount = 0;

  for (let year = startYear; year <= endYear; year++) {
    lines.push(`-- ── ${year} ────────────────────────────────────────────────────────────────────`);

    const startDate = new Date(Date.UTC(year, 0, 1));
    const endDate = new Date(Date.UTC(year, 11, 31));

    for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) {
      const gy = d.getUTCFullYear();
      const gm = d.getUTCMonth() + 1;
      const gd = d.getUTCDate();
      const dateStr = `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
      const hijri = gregorianToHijri(gy, gm, gd);
      const dayOfWeek = (Math.floor(gregorianToJD(gy, gm, gd)) + 1) % 7;

      lines.push(
        `INSERT INTO dates (gregorian_date, hijri_day, hijri_month, hijri_year, day_of_week, hijri_day_name) VALUES (${esc(dateStr)}, ${hijri.day}, ${hijri.month}, ${hijri.year}, ${dayOfWeek}, ${esc(DAY_NAMES[dayOfWeek])});`
      );
      totalCount++;
    }
    lines.push('');
  }

  lines.push('COMMIT;');
  lines.push('');
  lines.push(`-- Total rows: ${totalCount}`);

  return lines.join('\n');
}

// ──────────────────────────────────────────────────────────────────────────────
// Main
// ──────────────────────────────────────────────────────────────────────────────

const { startYear, endYear } = parseArgs();
const sql = generateDates(startYear, endYear);
process.stdout.write(sql);
