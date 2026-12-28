// Product pictures for the project page heroes: real screens on devices, with their reflection, transparent.
// Run: node tools/project-stage/render.mjs [scene]   then: npm run assets:build
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { SCENES } from './scenes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const SIZE = { width: 1800, height: 1250 };
const WATER = 985;
const CUT = 150; // empty top

/** Reflection: soft, a little rippled, fading with depth. */
async function reflect(png) {
  const { data, info } = await sharp(png).blur(2.2).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  for (let y = 0; y < info.height; y++) {
    const depth = Math.max(0, y - WATER + 90) / (SIZE.height - WATER + 90);
    const fade = 0.5 * Math.max(0, 1 - depth) ** 1.3;
    const shift = Math.round(Math.sin(y * 0.55) * 2.4 * depth + Math.sin(y * 0.17) * 2 * depth);
    for (let x = 0; x < info.width; x++) {
      const from = (y * info.width + Math.min(info.width - 1, Math.max(0, x + shift))) * 4;
      const to = (y * info.width + x) * 4;
      for (let c = 0; c < 3; c++) out[to + c] = data[from + c] * 0.8;
      out[to + 3] = data[from + 3] * fade;
    }
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

const only = process.argv[2];
const browser = await chromium.launch();
const jobs = Object.entries(SCENES).filter(([id]) => !only || id.startsWith(only)).flatMap(([id, scene]) => ['en', 'ar'].map((locale) => ({ id, scene, locale })));
await Promise.all(jobs.map(async ({ id, scene, locale }) => {
  const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 2 });
  await page.goto(pathToFileURL(join(HERE, 'scene.html')).href);
  const url = (path) => pathToFileURL(join(ROOT, path)).href;
  const { items: list, scale } = scene(locale);
  const items = list.map((item) => ({ ...item, screen: url(item.screen), ...(item.panel ? { panel: { ...item.panel, screen: url(item.panel.screen) } } : {}) }));
  await page.evaluate(([stage, dir]) => window.build(stage, dir), [{ items, scale }, locale === 'ar' ? -1 : 1]);
  const shoot = async () => sharp(await page.screenshot({ omitBackground: true })).resize(SIZE.width).png().toBuffer();
  const devices = await shoot();
  await page.evaluate(() => document.body.classList.add('reflection'));
  const reflection = await reflect(await shoot());
  const file = join(ROOT, 'src/assets/projects', id.split('-')[0], `${id}-${locale}.webp`);
  const picture = await sharp(reflection).composite([{ input: devices }]).png().toBuffer();
  await sharp(picture).extract({ left: 0, top: CUT, width: SIZE.width, height: SIZE.height - CUT }).webp({ quality: 92, alphaQuality: 95 }).toFile(file);
  console.log(file);
}));
await browser.close();
