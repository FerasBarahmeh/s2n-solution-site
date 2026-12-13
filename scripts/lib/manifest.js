// Shared helpers for the asset manifest (src/assets/assets.json).

import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const ASSETS_DIR = join(ROOT, 'src', 'assets');
export const MANIFEST_PATH = join(ASSETS_DIR, 'assets.json');
export const CACHE_DIR = join(ROOT, '.cache', 'img');
export const DERIVATIVES_PATH = join(CACHE_DIR, 'manifest.json');
/** Originals folder (read-only). Override with ASSETS_SRC. */
export const SOURCE_DIR = process.env.ASSETS_SRC ? join(process.cwd(), process.env.ASSETS_SRC) : join(ROOT, 'brand'); // S2N brand kit (originals)

export async function loadManifest() {
  return JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));
}

export async function sha256File(path) {
  return createHash('sha256').update(await readFile(path)).digest('hex');
}

export function sha256Text(text) {
  return createHash('sha256').update(text).digest('hex');
}

/** Recursively list files under dir; returns paths relative to dir with forward slashes. */
export async function listFiles(dir) {
  const out = [];
  async function walk(current) {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else out.push(relative(dir, full).split(sep).join('/'));
    }
  }
  await walk(dir);
  return out.sort();
}

/** Raster assets that get AVIF/WebP derivatives. */
export const isRaster = (asset) => /\.(png|jpe?g|webp)$/i.test(asset.file);
