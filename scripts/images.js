// Generate responsive image derivatives (AVIF + WebP) for raster assets.
//
//   npm run assets:build            build what changed (cached by content + settings)
//   npm run assets:build -- --force rebuild everything
//
// Input:  src/assets/<file> + transform from the manifest (crop → trim → resize).
// Output: .cache/img/{id}-{width}.{avif|webp} and .cache/img/manifest.json, which the
//         picture helper (scripts/lib/assets.js) and the styleguide gallery read.
// Never upscales: widths above the (cropped/trimmed) source width are capped.

import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { ASSETS_DIR, CACHE_DIR, DERIVATIVES_PATH, isRaster, loadManifest, sha256File, sha256Text } from './lib/manifest.js';

const FORCE = process.argv.includes('--force');
const ENCODERS = {
  avif: { quality: 55, effort: 6 },
  webp: { quality: 80, effort: 5 },
};
const SETTINGS_VERSION = 1;

/** Apply manifest transforms and return a sharp pipeline + resulting size. */
async function prepare(file, transform = {}) {
  let image = sharp(file);
  let { width, height } = await image.metadata();

  if (transform.crop) {
    const { left = 0, right = 0, top = 0, bottom = 0 } = transform.crop;
    const region = {
      left: Math.round(width * left),
      top: Math.round(height * top),
      width: Math.round(width * (1 - left - right)),
      height: Math.round(height * (1 - top - bottom)),
    };
    image = sharp(await image.extract(region).toBuffer());
    ({ width, height } = region);
  }

  if (transform.trim) {
    const { data, info } = await image.trim({ threshold: 1 }).toBuffer({ resolveWithObject: true });
    image = sharp(data);
    ({ width, height } = info);
  }

  return { buffer: await image.toBuffer(), width, height };
}

async function main() {
  const manifest = await loadManifest();
  await mkdir(CACHE_DIR, { recursive: true });

  let previous = {};
  if (existsSync(DERIVATIVES_PATH) && !FORCE) {
    try {
      previous = JSON.parse(await readFile(DERIVATIVES_PATH, 'utf8')).assets ?? {};
    } catch {
      previous = {};
    }
  }

  const out = {};
  const report = [];
  const warnings = [];
  const started = Date.now();

  for (const asset of manifest.assets) {
    // Brand files with no widths (logos, OG images) are used as-is.
    if (!isRaster(asset) || asset.status === 'missing' || !asset.widths?.length) continue;
    const file = join(ASSETS_DIR, asset.file);
    if (!existsSync(file)) {
      warnings.push(`${asset.id}: ${asset.file} not found — run npm run assets:import`);
      continue;
    }

    const key = sha256Text(
      JSON.stringify({ v: SETTINGS_VERSION, src: await sha256File(file), t: asset.transform, w: asset.widths, e: ENCODERS, q: asset.quality ?? null }),
    );
    const cached = previous[asset.id];
    const allExist = cached?.sources?.every((s) => existsSync(join(CACHE_DIR, s.avif)) && existsSync(join(CACHE_DIR, s.webp)));
    if (cached?.key === key && allExist) {
      out[asset.id] = cached;
      report.push([asset.id, 'cached', cached.sources.map((s) => s.width).join('/'), '']);
      continue;
    }

    const prepared = await prepare(file, asset.transform);
    const widths = [...new Set(asset.widths.map((w) => Math.min(w, prepared.width)))].sort((a, b) => a - b);
    for (const w of asset.widths) {
      if (w > prepared.width) warnings.push(`${asset.id}: requested ${w}px but the source is only ${prepared.width}px wide (capped, not upscaled).`);
    }

    const sources = [];
    for (const width of widths) {
      const height = Math.round((prepared.height * width) / prepared.width);
      const base = sharp(prepared.buffer).resize({ width, withoutEnlargement: true });
      const entry = { width, height };
      // Optional per-asset quality, e.g. "quality": { "avif": 72, "webp": 90 } for images with small text.
      for (const [format, defaults] of Object.entries(ENCODERS)) {
        const options = { ...defaults, ...(asset.quality?.[format] ? { quality: asset.quality[format] } : {}) };
        const name = `${asset.id}-${width}.${format}`;
        await base.clone().toFormat(format, options).toFile(join(CACHE_DIR, name));
        entry[format] = name;
        entry[`${format}KB`] = Math.round((await stat(join(CACHE_DIR, name))).size / 1024);
      }
      sources.push(entry);
    }

    const first = sources[0];
    const budget = asset.budgetKB ?? 120;
    if (first.avifKB > budget) warnings.push(`${asset.id}: ${first.avif} is ${first.avifKB} KB (budget ${budget} KB at 1x).`);

    out[asset.id] = {
      key,
      status: asset.status,
      intrinsic: { width: prepared.width, height: prepared.height },
      aspectRatio: +(prepared.width / prepared.height).toFixed(4),
      sources,
    };
    report.push([asset.id, 'built', widths.join('/'), sources.map((s) => `${s.avifKB}/${s.webpKB} KB`).join(' · ')]);
  }

  await writeFile(DERIVATIVES_PATH, JSON.stringify({ generated: new Date().toISOString(), assets: out }, null, 2) + '\n');

  const pad = (s, n) => String(s).padEnd(n);
  console.log(`${pad('asset', 18)} ${pad('status', 7)} ${pad('widths', 10)} AVIF/WebP size`);
  for (const [id, status, widths, sizes] of report) console.log(`${pad(id, 18)} ${pad(status, 7)} ${pad(widths, 10)} ${sizes}`);
  for (const w of warnings) console.log(`⚠ ${w}`);
  console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(1)} s → ${CACHE_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
