/**
 * build-templates.mjs
 *
 * Injects shared head.html and footer.html into all HTML pages.
 *
 * Each page uses markers in its HTML:
 *   <!-- SHARED_HEAD_START -->
 *   ... page-specific meta, OG, schema ...
 *   <!-- SHARED_HEAD_END -->
 *
 *   <!-- SHARED_FOOTER_START -->
 *   <!-- SHARED_FOOTER_END -->
 *
 * The script replaces everything from <!DOCTYPE> to <!-- SHARED_HEAD_END -->
 * with head.html (keeping the page-specific content between the markers),
 * and replaces everything from <!-- SHARED_FOOTER_START --> to </html>
 * with footer.html.
 *
 * Usage: node scripts/build-templates.mjs
 */

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { resolve, join } from 'path';

const ROOT = resolve(import.meta.dirname, '..');
const TEMPLATES_DIR = join(ROOT, 'templates');
const PUBLIC_DIR = join(ROOT, 'public');

const headTemplate = readFileSync(join(TEMPLATES_DIR, 'head.html'), 'utf-8');
const footerTemplate = readFileSync(join(TEMPLATES_DIR, 'footer.html'), 'utf-8');

function processFile(filePath) {
  let html = readFileSync(filePath, 'utf-8');
  const original = html;

  // ── Replace head section ──
  // Match from <!DOCTYPE to <!-- SHARED_HEAD_END -->
  const headEndMarker = '<!-- SHARED_HEAD_END -->';
  const headEndIdx = html.indexOf(headEndMarker);
  if (headEndIdx === -1) {
    console.log(`  ⚠ Skipped (no SHARED_HEAD_END): ${filePath}`);
    return false;
  }

  // Extract page-specific content between markers
  const headStartMarker = '<!-- SHARED_HEAD_START -->';
  const headStartIdx = html.indexOf(headStartMarker);
  if (headStartIdx === -1) {
    console.log(`  ⚠ Skipped (no SHARED_HEAD_START): ${filePath}`);
    return false;
  }

  const pageSpecificHead = html
    .slice(headStartIdx + headStartMarker.length, headEndIdx)
    .trim();

  // Build new head: template + page-specific content
  const newHead = headTemplate
    .replace('<!-- PAGE_META -->', pageSpecificHead)
    // Remove the markers from page-specific content
    .replace('<!-- SHARED_HEAD_START -->', '')
    .replace('<!-- SHARED_HEAD_END -->', '');

  // Replace from start of file to headEndMarker (inclusive)
  html = newHead + '\n' + html.slice(headEndIdx + headEndMarker.length);

  // ── Replace footer section ──
  const footerStartMarker = '<!-- SHARED_FOOTER_START -->';
  const footerEndMarker = '<!-- SHARED_FOOTER_END -->';
  const footerStartIdx = html.indexOf(footerStartMarker);
  const footerEndIdx = html.indexOf(footerEndMarker);

  if (footerStartIdx !== -1 && footerEndIdx !== -1) {
    html =
      html.slice(0, footerStartIdx) +
      footerTemplate +
      '\n' +
      html.slice(footerEndIdx + footerEndMarker.length);
  }

  if (html !== original) {
    writeFileSync(filePath, html, 'utf-8');
    return true;
  }
  return false;
}

// Process all HTML files in public/
const files = readdirSync(PUBLIC_DIR).filter((f) => f.endsWith('.html'));
console.log(`Processing ${files.length} HTML files...\n`);

let changed = 0;
for (const file of files) {
  const filePath = join(PUBLIC_DIR, file);
  if (processFile(filePath)) {
    console.log(`  ✓ Updated: ${file}`);
    changed++;
  }
}

console.log(`\nDone. ${changed}/${files.length} files updated.`);
