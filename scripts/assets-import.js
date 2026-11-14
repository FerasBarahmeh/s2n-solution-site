// Import originals from ../Assets into src/assets/ under descriptive names.
//
//   npm run assets:import            copy / clean everything listed in the manifest
//   npm run assets:import -- --dry-run   report only, write nothing
//
// Originals are opened read-only and never renamed, moved or edited.
// Raster files are copied byte-for-byte (crops/trims happen later, in assets:build).
// SVG logos are cleaned (cropped viewBox, no filters, fill attributes instead of classes).

import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ASSETS_DIR, SOURCE_DIR, listFiles, loadManifest, sha256File, sha256Text } from './lib/manifest.js';

const DRY = process.argv.includes('--dry-run');
const rows = [];
const warnings = [];
const errors = [];

/** Clean an Illustrator SVG export: keep shapes, inline fills, drop filters/metadata. */
export function cleanSvg(svg, { viewBox }) {
  const fills = new Map();
  for (const m of svg.matchAll(/\.(st\d+)\s*\{\s*fill:\s*(#[0-9a-fA-F]{3,8}|white|black)\s*;?\s*\}/g)) {
    fills.set(m[1], m[2].toLowerCase() === '#fff' ? '#ffffff' : m[2].toLowerCase());
  }
  const shapes = [...svg.matchAll(/<(path|circle|ellipse|rect|polygon)\b([^>]*?)\/?>/g)].map(([, tag, attrs]) => {
    const cls = attrs.match(/class="([^"]+)"/)?.[1];
    const fill = cls ? fills.get(cls) : null;
    const clean = attrs.replace(/\s*class="[^"]*"/, '').trim();
    return `<${tag} ${fill ? `fill="${fill}" ` : ''}${clean.replace(/\/$/, '').trim()}/>`;
  });
  if (shapes.length === 0) throw new Error('No shapes found in SVG');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${shapes.join('')}</svg>\n`;
}

async function main() {
  const manifest = await loadManifest();
  if (!existsSync(SOURCE_DIR)) {
    console.error(`Source folder not found: ${SOURCE_DIR}\nSet ASSETS_SRC to the originals folder.`);
    process.exitCode = 1;
    return;
  }

  // 1. Every original must be listed exactly once (asset or ignored).
  const originals = await listFiles(SOURCE_DIR);
  const listed = new Map();
  for (const a of manifest.assets) if (a.source) listed.set(a.source, `asset ${a.id}`);
  for (const i of manifest.ignored) listed.set(i.source, 'ignored');
  for (const file of originals) {
    if (!listed.has(file)) errors.push(`Original not in manifest (add it to "assets" or "ignored"): ${file}`);
  }
  for (const [source, where] of listed) {
    if (!originals.includes(source)) errors.push(`Manifest ${where} points to a missing original: ${source}`);
  }

  // 2. Duplicate detection by content hash.
  const byHash = new Map();
  for (const file of originals) {
    const hash = await sha256File(join(SOURCE_DIR, file));
    byHash.set(hash, [...(byHash.get(hash) ?? []), file]);
  }
  for (const files of byHash.values()) {
    if (files.length > 1) warnings.push(`Identical originals: ${files.join(' = ')}`);
  }

  // 3. Import each asset.
  for (const asset of manifest.assets) {
    const target = join(ASSETS_DIR, asset.file);

    if (!asset.source) {
      // Not from ../Assets (extracted from the PDF, or still missing).
      if (asset.status === 'missing') rows.push([asset.id, 'missing', asset.file]);
      else if (!existsSync(target)) errors.push(`${asset.id}: ${asset.file} is not present and has no source.`);
      else {
        const hash = await sha256File(target);
        if (asset.sha256 && hash !== asset.sha256) warnings.push(`${asset.id}: file changed since it was registered.`);
        rows.push([asset.id, 'present', asset.file]);
      }
      continue;
    }

    const sourcePath = join(SOURCE_DIR, asset.source);
    if (!existsSync(sourcePath)) continue; // already reported above
    const sourceHash = await sha256File(sourcePath);
    if (asset.sha256 && sourceHash !== asset.sha256) {
      warnings.push(`${asset.id}: original changed (manifest ${asset.sha256.slice(0, 12)}…, now ${sourceHash.slice(0, 12)}…). Review it, then update "sha256".`);
    }

    let content = null;
    if (asset.transform?.svgClean) {
      content = cleanSvg(await readFile(sourcePath, 'utf8'), asset.transform.svgClean);
    }

    const targetHash = existsSync(target) ? await sha256File(target) : null;
    const expected = content ? sha256Text(content) : sourceHash;
    if (targetHash === expected) {
      rows.push([asset.id, 'unchanged', asset.file]);
      continue;
    }

    if (!DRY) {
      await mkdir(dirname(target), { recursive: true });
      if (content) await writeFile(target, content);
      else await copyFile(sourcePath, target);
    }
    rows.push([asset.id, DRY ? 'would copy' : content ? 'cleaned' : 'copied', `${asset.source} → ${asset.file}`]);
  }

  for (const i of manifest.ignored) rows.push(['—', 'skipped', `${i.source} (${i.reason})`]);

  // Report.
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`${DRY ? '[dry run] ' : ''}Assets import from ${SOURCE_DIR}\n`);
  for (const [id, status, detail] of rows) console.log(`${pad(id, 18)} ${pad(status, 11)} ${detail}`);
  for (const w of warnings) console.log(`\n⚠ ${w}`);
  for (const e of errors) console.log(`\n✖ ${e}`);
  const counts = rows.reduce((acc, [, s]) => ({ ...acc, [s]: (acc[s] ?? 0) + 1 }), {});
  console.log(`\n${Object.entries(counts).map(([s, n]) => `${s}: ${n}`).join(' · ')}`);
  if (errors.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
