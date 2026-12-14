// Renders the website visuals from their HTML compositions with headless Chrome (no extra dependency),
// then writes optimised PNG masters into src/assets/ for the image pipeline (npm run assets:build).
//
//   node design/visuals/render.mjs              render everything
//   node design/visuals/render.mjs cover og     only names containing one of the words
//
// Compositions: design/visuals/assetflow/*.html (?lang=en|ar). Their screenshots in assetflow/raw/ are real
// AssetFlow tenant-portal captures of a neutral demo tenant (see assetflow/README.md).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const OUT = join(HERE, 'out');
const CHROME = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/opt/pw-browsers/chromium',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('Chrome not found: set CHROME_PATH');

const LANGS = ['en', 'ar'];
// name → composition, query, size, destination under src/assets/
const VISUALS = [
  { name: 'assetflow-cover', page: 'assetflow/cover.html', size: [1600, 1200] },
  { name: 'assetflow-overview', page: 'assetflow/poster.html', size: [1920, 1080] },
  { name: 'assetflow-dashboard', page: 'assetflow/gallery.html', query: 'shot=1', size: [1200, 627] },
  { name: 'assetflow-register', page: 'assetflow/gallery.html', query: 'shot=2', size: [1200, 627] },
  { name: 'assetflow-booking', page: 'assetflow/gallery.html', query: 'shot=3', size: [1200, 627] },
  { name: 'assetflow-schedule', page: 'assetflow/gallery.html', query: 'shot=4', size: [1200, 627] },
  { name: 'assetflow-mobile', page: 'assetflow/gallery.html', query: 'shot=5', size: [1200, 627] },
  { name: 'og-assetflow', page: 'assetflow/og.html', size: [1200, 630] },
].map((v) => ({ ...v, dest: v.name.startsWith('og-') ? `brand/${v.name}` : `images/${v.name}` }));

const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
mkdirSync(join(ROOT, 'src/assets/images'), { recursive: true });

for (const v of VISUALS.filter((x) => !only.length || only.some((w) => x.name.includes(w)))) {
  for (const lang of LANGS) {
    const [w, h] = v.size;
    const url = `${pathToFileURL(join(HERE, v.page)).href}?lang=${lang}${v.query ? `&${v.query}` : ''}`;
    const raw = join(OUT, `${v.name}-${lang}.raw.png`);
    execFileSync(CHROME, [
      '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1',
      `--window-size=${w},${h}`, '--virtual-time-budget=6000', '--default-background-color=00000000', `--screenshot=${raw}`, url,
    ], { stdio: 'ignore' });
    const img = sharp(readFileSync(raw));
    const meta = await img.metadata();
    if (meta.width !== w || meta.height !== h) throw new Error(`${v.name}-${lang}: got ${meta.width}x${meta.height}, want ${w}x${h}`);
    const dest = join(ROOT, 'src/assets', `${v.dest}-${lang}.png`);
    const info = await sharp(readFileSync(raw)).flatten({ background: '#ffffff' }).png({ compressionLevel: 9, palette: false }).toFile(dest);
    console.log(`${v.dest}-${lang}.png  ${w}x${h}  ${(info.size / 1024).toFixed(0)} KB`);
  }
}
