// Generate the social-sharing images (Open Graph, 1200 × 630) for EN and AR.
//
//   npm run og      → src/assets/brand/og-en.png, og-ar.png
//
// Composition: deep-green panel with the brand glow, white logo, the hero headline,
// and the hero character on the inline-end side (mirrored layout for Arabic).
// Text uses system fonts available to the SVG renderer (librsvg/Pango):
// Montserrat if installed, otherwise Segoe UI / Arial; Arabic via Segoe UI / Tahoma.
// Run once and commit the PNGs (they change only when the headline or logo changes).

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { ASSETS_DIR } from './lib/manifest.js';

const W = 1200;
const H = 630;
const GREEN_800 = '#005430';
const GREEN_500 = '#089a44';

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

async function render(locale) {
  const dict = JSON.parse(await readFile(join(ASSETS_DIR, '..', 'locales', `${locale}.json`), 'utf8'));
  const rtl = locale === 'ar';
  const lines = wrap(dict.hero.title, rtl ? 22 : 24);
  const textX = rtl ? W - 80 : 80;
  // With direction="rtl", SVG text-anchor "start" already means the right-hand side.
  const anchor = 'start';
  const font = rtl ? "'Segoe UI', Tahoma, Arial, sans-serif" : "Montserrat, 'Segoe UI', Arial, sans-serif";

  const background = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <defs>
        <radialGradient id="glow" cx="${rtl ? '15%' : '85%'}" cy="0%" r="80%">
          <stop offset="0" stop-color="${GREEN_500}" stop-opacity="0.45"/>
          <stop offset="1" stop-color="${GREEN_500}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="${GREEN_800}"/>
      <rect width="100%" height="100%" fill="url(#glow)"/>
      <g font-family="${font}" fill="#ffffff" text-anchor="${anchor}" ${rtl ? 'direction="rtl"' : ''}>
        ${lines.map((l, i) => `<text x="${textX}" y="${270 + i * 66}" font-size="54" font-weight="700">${escapeXml(l)}</text>`).join('')}
        <text x="${textX}" y="${270 + lines.length * 66 + 30}" font-size="26" fill-opacity="0.8">${escapeXml(dict.hero.eyebrow)}</text>
      </g>
    </svg>`);

  const logo = await sharp(join(ASSETS_DIR, 'brand', 'logo-b360-white.svg'), { density: 300 }).resize({ width: 240 }).png().toBuffer();
  const boy = await sharp(join(ASSETS_DIR, 'images', 'character-boy-sitting-bracelet.png'))
    .trim({ threshold: 1 })
    .resize({ height: 560 })
    .png()
    .toBuffer();
  const boyMeta = await sharp(boy).metadata();

  return sharp(background)
    .composite([
      { input: logo, top: 72, left: rtl ? W - 80 - 240 : 80 },
      { input: boy, top: H - boyMeta.height, left: rtl ? 40 : W - boyMeta.width - 40 },
    ])
    .png({ compressionLevel: 9 })
    .toFile(join(ASSETS_DIR, 'brand', `og-${locale}.png`));
}

for (const locale of ['en', 'ar']) {
  const info = await render(locale);
  console.log(`✔ og-${locale}.png ${info.width}×${info.height} · ${Math.round(info.size / 1024)} KB`);
}
