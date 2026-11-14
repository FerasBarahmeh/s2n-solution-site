// Picture helper: turns an asset id into responsive <picture> markup.
// Used by the build (Sprint 03 template tag {{picture "id" …}}) and by the styleguide gallery
// (which calls the same logic through /_assets/picture in the dev server).

import { readFile } from 'node:fs/promises';
import { DERIVATIVES_PATH, loadManifest } from './manifest.js';

const escapeAttr = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let cache = null;

// Transparent 1×1 GIF used as the <img> source when a picture is limited to a media query.
const BLANK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** Load the asset manifest and the generated derivatives once. */
export async function loadAssets({ fresh = false } = {}) {
  if (cache && !fresh) return cache;
  const manifest = await loadManifest();
  let derivatives = {};
  try {
    derivatives = JSON.parse(await readFile(DERIVATIVES_PATH, 'utf8')).assets ?? {};
  } catch {
    derivatives = {};
  }
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  cache = { manifest, derivatives, byId };
  return cache;
}

/**
 * Build <picture> markup for an asset.
 * @param {object} assets   result of loadAssets()
 * @param {string} id       asset id from the manifest
 * @param {object} options
 * @param {string} options.sizes     the `sizes` attribute (layout width), e.g. "(min-width: 1024px) 560px, 80vw"
 * @param {boolean} [options.eager]  LCP images: eager + fetchpriority=high (default lazy)
 * @param {string} [options.alt]     resolved alt text (required unless the asset is decorative)
 * @param {string} [options.className] class for the <img>
 * @param {string} [options.baseUrl] URL prefix where derivatives are served (default "/assets/img/")
 * @param {string} [options.media]   only load the image when this media query matches, e.g. "(min-width: 1024px)".
 *                                   Use it for images hidden on some screen sizes: browsers download lazy images
 *                                   even inside display:none, so outside the query a 1×1 inline placeholder is used.
 */
export function pictureHtml(assets, id, { sizes, eager = false, alt, className = '', baseUrl = '/assets/img/', media } = {}) {
  const asset = assets.byId.get(id);
  if (!asset) throw new Error(`Unknown asset id "${id}"`);
  if (asset.status === 'missing') throw new Error(`Asset "${id}" is missing — use a placeholder stage instead`);
  const d = assets.derivatives[id];
  if (!d?.sources?.length) throw new Error(`Asset "${id}" has no derivatives — run npm run assets:build`);
  if (!sizes) throw new Error(`pictureHtml("${id}"): "sizes" is required`);

  const altText = asset.decorative ? '' : alt;
  if (!asset.decorative && !altText) throw new Error(`Asset "${id}" needs alt text (altKey ${asset.altKey})`);

  const srcset = (format) => d.sources.map((s) => `${baseUrl}${s[format]} ${s.width}w`).join(', ');
  const fallback = d.sources[0];
  const loading = eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';

  const mediaAttr = media ? ` media="${escapeAttr(media)}"` : '';
  const imgSrc = media ? BLANK_PIXEL : baseUrl + fallback.webp;

  return [
    '<picture>',
    `<source type="image/avif"${mediaAttr} srcset="${escapeAttr(srcset('avif'))}" sizes="${escapeAttr(sizes)}">`,
    `<source type="image/webp"${mediaAttr} srcset="${escapeAttr(srcset('webp'))}" sizes="${escapeAttr(sizes)}">`,
    `<img src="${escapeAttr(imgSrc)}" width="${fallback.width}" height="${fallback.height}"` +
      ` alt="${escapeAttr(altText)}"${className ? ` class="${escapeAttr(className)}"` : ''} ${loading} decoding="async">`,
    '</picture>',
  ].join('');
}
