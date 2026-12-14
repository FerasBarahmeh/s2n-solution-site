// S2N site image generator — Hesbatuk project images.
//
//   node tools/image-gen/render.mjs            render every scene
//   node tools/image-gen/render.mjs cover      render scenes whose name contains "cover"
//
// Each scene is an HTML page in scenes/ that frames REAL Hesbatuk screens (sources.mjs)
// in S2N styling (brand tokens, the site's own fonts and white logo). Screens are placed
// unchanged; only the frame/background is S2N. Pages are rendered by the installed
// Chrome/Edge in headless mode at 2× device scale (the CSS layout is half the output size).
//
// Output (the masters; npm run assets:build makes the AVIF/WebP sizes the site serves):
//   src/assets/images/{name}.webp   content images, WebP q92
//   src/assets/brand/{name}.png     social-sharing (OG) images, PNG
//   tools/image-gen/out/contact-sheet.png
// Each scene that has text or a direction is rendered once per language (en LTR, ar RTL).

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { BLUR, SCREENS } from './sources.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const SCALE = 2;
const BOTH = ['en', 'ar'];

// w × h = output pixels. The page is laid out at w/2 × h/2 CSS pixels.
export const SCENES = [
  { name: 'hesbatuk-card', template: 'hesbatuk-card', w: 1200, h: 900, langs: BOTH },
  { name: 'hesbatuk-stage', template: 'hesbatuk-stage', w: 1600, h: 1200, langs: BOTH },
  { name: 'hesbatuk-cover', template: 'hesbatuk-cover', w: 1600, h: 1000, langs: BOTH },
  { name: 'og-hesbatuk', template: 'hesbatuk-og', w: 1200, h: 630, langs: BOTH, brand: true },
  { name: 'hesbatuk-screen-pos', template: 'hesbatuk-screen', w: 2400, h: 1254, vars: { MAIN: 'pos', EXTRA: 'paid' } },
  { name: 'hesbatuk-screen-shifts', template: 'hesbatuk-screen', w: 2400, h: 1254, vars: { MAIN: 'shifts' } },
  { name: 'hesbatuk-screen-stock', template: 'hesbatuk-screen', w: 2400, h: 1254, vars: { MAIN: 'stock' } },
  { name: 'hesbatuk-screen-delivery', template: 'hesbatuk-screen', w: 2400, h: 1254, vars: { MAIN: 'delivery' } },
  { name: 'hesbatuk-screen-updates', template: 'hesbatuk-screen', w: 2400, h: 1254, vars: { MAIN: 'updates' } },
];

const BROWSERS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

const dataUri = (buf, mime) => `data:${mime};base64,${buf.toString('base64')}`;
const dig = (obj, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

/** Every output file of a scene, one per language (or one when it has no language). */
export const outputs = (s) =>
  (s.langs ?? [null]).map((lang) => {
    const base = lang ? `${s.name}-${lang}` : s.name;
    return { lang, base, file: s.brand ? join(ROOT, 'src/assets/brand', `${base}.png`) : join(ROOT, 'src/assets/images', `${base}.webp`) };
  });

async function common() {
  const font = (file) => readFile(join(ROOT, 'src/fonts', file)).then((b) => dataUri(b, 'font/woff2'));
  const fonts = `
@font-face{font-family:'Sora';font-weight:100 800;src:url(${await font('sora-latin-variable.woff2')}) format('woff2')}
@font-face{font-family:'IBM Plex Sans';font-weight:100 700;src:url(${await font('ibm-plex-sans-latin-variable.woff2')}) format('woff2')}
@font-face{font-family:'IBM Plex Sans Arabic';font-weight:400;src:url(${await font('ibm-plex-sans-arabic-400.woff2')}) format('woff2')}
@font-face{font-family:'IBM Plex Sans Arabic';font-weight:600;src:url(${await font('ibm-plex-sans-arabic-600.woff2')}) format('woff2')}
@font-face{font-family:'IBM Plex Sans Arabic';font-weight:700;src:url(${await font('ibm-plex-sans-arabic-700.woff2')}) format('woff2')}`;
  const shared = await readFile(join(HERE, 'scenes/shared.css'), 'utf8');
  // The S2N white logo, inlined byte-for-byte so its live "SOLUTION" text gets Sora.
  const logoWhite = (await readFile(join(ROOT, 'src/assets/brand/logo-s2n-white.svg'), 'utf8')).replace(/^<\?xml[^>]*>\s*/, '');
  const locales = {
    en: JSON.parse(await readFile(join(ROOT, 'src/locales/en.json'), 'utf8')),
    ar: JSON.parse(await readFile(join(ROOT, 'src/locales/ar.json'), 'utf8')),
  };
  const screens = {};
  for (const [id, src] of Object.entries(SCREENS)) {
    let img = sharp(join(ROOT, src.file));
    if (src.crop) img = img.extract(src.crop);
    let buf = await img.png().toBuffer();
    for (const box of BLUR[id] ?? []) {
      const patch = await sharp(buf).extract(box).blur(14).toBuffer();
      buf = await sharp(buf).composite([{ input: patch, left: box.left, top: box.top }]).png().toBuffer();
    }
    const { width, height } = await sharp(buf).metadata();
    screens[id] = { uri: dataUri(buf, 'image/png'), ratio: `${width} / ${height}` };
  }
  return { head: `<style>${fonts}\n${shared}</style>`, logoWhite, locales, screens };
}

async function page(scene, lang, c) {
  const l = lang ?? 'en';
  let html = await readFile(join(HERE, 'scenes', `${scene.template}.html`), 'utf8');
  const extra = scene.vars?.EXTRA ? `<div class="screen screen--float extra"><img src="{{IMG:${scene.vars.EXTRA}}}" alt=""></div>` : '';
  const vars = { EXTRA_BLOCK: extra, ...scene.vars, LANG: l, DIR: l === 'ar' ? 'rtl' : 'ltr', SIZE: `--w:${scene.w / SCALE}px;--h:${scene.h / SCALE}px`, HEAD: c.head, LOGO_WHITE: c.logoWhite };
  for (const [k, v] of Object.entries(vars)) html = html.replaceAll(`{{${k}}}`, v);
  html = html.replace(/\{\{T:([\w.]+)\}\}/g, (_, key) => {
    const v = dig(c.locales[l], key);
    if (typeof v !== 'string') throw new Error(`${scene.template}: missing translation ${key} (${l})`);
    return v;
  });
  html = html.replace(/\{\{IMG:(\w+)\}\}/g, (_, id) => c.screens[id].uri).replace(/\{\{RATIO:(\w+)\}\}/g, (_, id) => c.screens[id].ratio);
  if (/\{\{/.test(html)) throw new Error(`${scene.template}: unreplaced ${html.match(/\{\{[^}]*\}\}/)[0]}`);
  return html;
}

function findBrowser() {
  const exe = BROWSERS.find((p) => existsSync(p));
  if (!exe) throw new Error('No Chrome/Edge found. Set CHROME_PATH to a Chromium-based browser.');
  return exe;
}

async function main() {
  const filter = process.argv[2];
  const scenes = SCENES.filter((s) => !filter || s.name.includes(filter));
  const browser = findBrowser();
  const work = await mkdtemp(join(tmpdir(), 's2n-image-gen-'));
  const c = await common();
  await mkdir(join(ROOT, 'src/assets/images'), { recursive: true });
  await mkdir(join(HERE, 'out'), { recursive: true });

  try {
    for (const scene of scenes) {
      for (const out of outputs(scene)) {
        const html = join(work, `${out.base}.html`);
        const shot = join(work, `${out.base}.png`);
        await writeFile(html, await page(scene, out.lang, c));
        execFileSync(browser, [
          '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
          `--user-data-dir=${join(work, 'profile')}`, `--force-device-scale-factor=${SCALE}`,
          `--window-size=${scene.w / SCALE},${scene.h / SCALE}`, '--virtual-time-budget=5000', `--screenshot=${shot}`, pathToFileURL(html).href,
        ], { stdio: 'ignore' });
        // Exact output size (guards against a browser adding a pixel row).
        const img = sharp(shot).resize(scene.w, scene.h, { fit: 'cover', position: 'left top' });
        if (scene.brand) await img.png({ compressionLevel: 9, palette: false }).toFile(out.file);
        else await img.webp({ quality: 92, effort: 6, smartSubsample: true }).toFile(out.file);
        console.log(`✓ ${out.base} ${scene.w}×${scene.h}`);
      }
    }
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  await contactSheet();
}

/** Every image on one sheet, labelled with its file name and size. */
async function contactSheet() {
  const W = 2000, PAD = 32, LABEL = 34, COLS = 3, COL = Math.floor((W - PAD * (COLS + 1)) / COLS);
  const items = SCENES.flatMap((s) => outputs(s).map((o) => ({ ...o, w: s.w, h: s.h }))).filter((o) => existsSync(o.file));
  const tiles = [];
  let y = PAD;
  for (let i = 0; i < items.length; i += COLS) {
    let rowH = 0;
    for (const [j, o] of items.slice(i, i + COLS).entries()) {
      const h = Math.round((COL * o.h) / o.w);
      const left = PAD + j * (COL + PAD);
      tiles.push({ input: await sharp(o.file).resize(COL, h).png().toBuffer(), left, top: y });
      const label = `<svg xmlns="http://www.w3.org/2000/svg" width="${COL}" height="${LABEL}"><text x="0" y="23" font-family="Segoe UI, sans-serif" font-size="19" fill="#44546A">${o.file.slice(ROOT.length + 1).replaceAll('\\', '/')} · ${o.w}×${o.h}</text></svg>`;
      tiles.push({ input: Buffer.from(label), left, top: y + h + 6 });
      rowH = Math.max(rowH, h + LABEL + 6);
    }
    y += rowH + PAD;
  }
  await sharp({ create: { width: W, height: y, channels: 3, background: '#E8EEF7' } }).composite(tiles).png().toFile(join(HERE, 'out/contact-sheet.png'));
  console.log('✓ tools/image-gen/out/contact-sheet.png');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
