// Generate the social-sharing images (Open Graph, 1200 × 630) for EN and AR.
//
//   npm run og      → src/assets/brand/og-en.png, og-ar.png
//
// Composition: navy panel with the Blue/Teal glow, white P2G logo, the slogan,
// the hero eyebrow, and the route mark drawn large on the inline-end side
// (mirrored layout for Arabic), with a journey-gradient bar along the bottom.
// Text uses system fonts available to the SVG renderer (librsvg/Pango):
// Sora if installed, otherwise Segoe UI / Arial; Arabic via Segoe UI / Tahoma.
// Run once and commit the PNGs (they change only when the slogan or logo changes).

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { ASSETS_DIR } from './lib/manifest.js';

const W = 1200;
const H = 630;
// P2G brand kit v1.0 (brand/tokens.css).
const NAVY = '#0B1F3A';
const BLUE = '#2457E6';
const TEAL = '#0E9AA7';
const CYAN = '#1CC8DB';
const SKY = '#6D93FF';

const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Split a headline into lines of at most `max` characters (word-based). */
function wrap(text, max) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if ((line + ' ' + word).trim().length > max && line) {
      lines.push(line);
      line = word;
    } else line = `${line} ${word}`.trim();
  }
  if (line) lines.push(line);
  return lines;
}

/** The P2G route mark (logo symbol), scaled and placed with its top-left at (x, y). */
function routeMark(x, y, scale) {
  return `
    <g transform="translate(${x} ${y}) scale(${scale})">
      <g fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 54V6H20A14 14 0 0 1 20 34H8"/>
        <path d="M53 19A13 13 0 0 1 79 19C79 36 64 46 53 54H81"/>
        <path d="M127 15A14 14 0 0 0 100 20V40A14 14 0 0 0 128 40V32H116"/>
      </g>
      <circle cx="53" cy="19" r="6" fill="${SKY}"/>
      <circle cx="81" cy="54" r="6" fill="${CYAN}"/>
    </g>`;
}

async function render(locale) {
  const dict = JSON.parse(await readFile(join(ASSETS_DIR, '..', 'locales', `${locale}.json`), 'utf8'));
  const rtl = locale === 'ar';
  const lines = wrap(dict.meta.slogan, rtl ? 16 : 14);
  const textX = rtl ? W - 80 : 80;
  const font = rtl ? "'Segoe UI', Tahoma, Arial, sans-serif" : "Sora, 'Segoe UI', Arial, sans-serif";
  const markScale = 3.1; // 136 × 62 → ~420 × 190
  const markX = rtl ? 70 : W - 70 - 136 * markScale;

  const background = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <defs>
        <radialGradient id="glow" cx="${rtl ? '15%' : '85%'}" cy="0%" r="80%">
          <stop offset="0" stop-color="${BLUE}" stop-opacity="0.5"/>
          <stop offset="1" stop-color="${BLUE}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="glow2" cx="${rtl ? '85%' : '15%'}" cy="100%" r="70%">
          <stop offset="0" stop-color="${TEAL}" stop-opacity="0.35"/>
          <stop offset="1" stop-color="${TEAL}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="journey" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="${NAVY}"/>
          <stop offset="0.45" stop-color="${BLUE}"/>
          <stop offset="0.8" stop-color="${TEAL}"/>
          <stop offset="1" stop-color="${CYAN}"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="${NAVY}"/>
      <rect width="100%" height="100%" fill="url(#glow)"/>
      <rect width="100%" height="100%" fill="url(#glow2)"/>
      ${routeMark(markX, 220, markScale)}
      <g font-family="${font}" fill="#FFFFFF" text-anchor="start" ${rtl ? 'direction="rtl"' : ''}>
        ${lines.map((l, i) => `<text x="${textX}" y="${300 + i * 74}" font-size="64" font-weight="700">${escapeXml(l)}</text>`).join('')}
        <text x="${textX}" y="${300 + lines.length * 74 + 24}" font-size="28" fill="#A9B8D0">${escapeXml(dict.hero.eyebrow)}</text>
      </g>
      <rect x="0" y="${H - 12}" width="${W}" height="12" fill="url(#journey)"/>
    </svg>`);

  const logo = await sharp(join(ASSETS_DIR, 'brand', 'logo-p2g-white.svg'), { density: 300 }).resize({ width: 260 }).png().toBuffer();

  return sharp(background)
    .composite([{ input: logo, top: 72, left: rtl ? W - 80 - 260 : 80 }])
    .png({ compressionLevel: 9 })
    .toFile(join(ASSETS_DIR, 'brand', `og-${locale}.png`));
}

for (const locale of ['en', 'ar']) {
  const info = await render(locale);
  console.log(`✔ og-${locale}.png ${info.width}×${info.height} · ${Math.round(info.size / 1024)} KB`);
}
