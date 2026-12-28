// Static quality rules for the design system (no test framework, no dependencies).
// Usage: npm run check
//
// Rules
//   1 no-color-literal      no #hex / rgb() / hsl() outside styles/tokens/
//   2 no-raw-value          no raw lengths or durations in layout/components/sections/utilities
//   3 no-physical-direction no left/right properties (use logical properties)
//   4 breakpoints           @media width queries: min-width only, values 480/768/1024/1280px
//   5 no-important          no !important
//   6 no-primitive          primitive tokens only inside styles/tokens/
//   7 no-justify            no text-align: justify
//   8 defined-vars          every var(--x) without a fallback is defined somewhere
//
// Asset rules (src/assets/assets.json)
//   assets-manifest         valid manifest: unique ids, known status, files present, alt keys
//   assets-unlisted         every file in src/assets/{images,brand} is in the manifest
//   assets-originals        every file in brand/ (P2G kit) is listed (as asset or ignored)
//   assets-hash-name        no hash-named files in src/
//   assets-path             no ../Assets paths in src/ — reference assets by id
//   assets-unknown-id       {{picture "id"}} / data-asset="id" point to a known id
//   img-loading             every <img>/<iframe> declares loading; eager only with
//                           fetchpriority="high" or data-above-fold (see .claude/skills/image-lazy-loading)
//
// Exceptions: add `/* check-allow: <rule> — reason */` on the same line.

import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const STYLES = join(ROOT, 'src', 'styles');
const EXTRA_CSS_DIRS = [join(ROOT, 'src', 'styleguide')]; // scanned for rule 8 only

const ALLOWED_BREAKPOINTS = new Set(['480px', '768px', '1024px', '1280px']);
const STRICT_DIRS = ['layout', 'components', 'sections', 'utilities'];
const ALLOWED_RAW = new Set(['0', '1px', '-1px', '2px', '100%', '50%', '-100%']);

async function listCss(dir) {
  const out = [];
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listCss(full)));
    else if (entry.name.endsWith('.css')) out.push(full);
  }
  return out;
}

/** Replace comments with spaces (keeps line numbers) but remember allow-markers per line. */
function stripComments(text) {
  const allow = new Map();
  let out = '';
  let i = 0;
  let line = 1;
  while (i < text.length) {
    if (text[i] === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      const comment = text.slice(i, end === -1 ? text.length : end + 2);
      const m = comment.match(/check-allow:\s*([\w-]+)/);
      if (m) allow.set(line, (allow.get(line) ?? new Set()).add(m[1]));
      for (const ch of comment) {
        if (ch === '\n') {
          out += '\n';
          line++;
        } else out += ' ';
      }
      i += comment.length;
      continue;
    }
    if (text[i] === '\n') line++;
    out += text[i];
    i++;
  }
  return { code: out, allow };
}

/** Remove url(...) and string contents so data URIs / font names don't trigger rules. */
function maskStrings(line) {
  return line
    .replace(/url\((?:[^()]|\([^()]*\))*\)/g, (m) => ' '.repeat(m.length))
    .replace(/'[^']*'|"[^"]*"/g, (m) => ' '.repeat(m.length));
}

const problems = [];
const notes = [];
const report = (file, line, rule, message) => problems.push({ file: relative(ROOT, file), line, rule, message });

const RE_COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklch|oklab)\(/;
const RE_VALUE = /(?<![\w-])(-?\d*\.?\d+)(px|rem|em|vw|vh|svh|dvh|lvh|ch|ex|vmin|vmax|%|ms|s)(?![\w-])/g;
const RE_PHYSICAL =
  /(?:^|[\s;{])(?:(?:margin|padding|border|inset|scroll-margin|scroll-padding)-(?:left|right)(?:-[a-z]+)?|left|right|border-(?:top|bottom)-(?:left|right)-radius)\s*:|text-align\s*:\s*(?:left|right)\b|float\s*:\s*(?:left|right)\b|clear\s*:\s*(?:left|right)\b/;
const RE_VAR_USE = /var\(\s*(--[\w-]+)\s*(,)?/g;
const RE_VAR_DEF = /(--[\w-]+)\s*:/g;

async function main() {
  const files = await listCss(STYLES);
  const extra = (await Promise.all(EXTRA_CSS_DIRS.map(listCss))).flat();

  const sources = new Map();
  for (const file of [...files, ...extra]) sources.set(file, stripComments(await readFile(file, 'utf8')));

  // Collect definitions (rule 8) and primitive names (rule 6).
  const defined = new Set();
  const primitives = new Set();
  for (const [file, { code }] of sources) {
    for (const m of code.matchAll(RE_VAR_DEF)) {
      defined.add(m[1]);
      if (file.endsWith(`tokens${sep}primitives.css`)) primitives.add(m[1]);
    }
  }
  // Custom properties set inline by HTML/JS in the styleguide are not CSS definitions; ignore those files for rule 8 uses.

  for (const file of files) {
    const rel = relative(STYLES, file);
    const top = rel.split(sep)[0];
    const inTokens = top === 'tokens';
    const strict = STRICT_DIRS.includes(top);
    const { code, allow } = sources.get(file);
    const lines = code.split('\n');
    let reducedMotionDepth = -1;
    let depth = 0;

    lines.forEach((raw, idx) => {
      const lineNo = idx + 1;
      const allowed = allow.get(lineNo) ?? new Set();
      const line = maskStrings(raw);
      const trimmed = line.trim();
      const isAtMedia = trimmed.startsWith('@media');

      // Track prefers-reduced-motion block for rule 5.
      if (isAtMedia && /prefers-reduced-motion\s*:\s*reduce/.test(trimmed)) reducedMotionDepth = depth;
      const opens = (line.match(/\{/g) ?? []).length;
      const closes = (line.match(/\}/g) ?? []).length;

      // Rule 1
      if (!inTokens && RE_COLOR.test(line) && !allowed.has('no-color-literal')) {
        report(file, lineNo, 'no-color-literal', `Colour literal — use a semantic colour token. → ${trimmed}`);
      }

      // Rule 2 (declarations only; media queries are handled by rule 4)
      if (strict && !isAtMedia && line.includes(':') && !allowed.has('no-raw-value')) {
        for (const m of line.matchAll(RE_VALUE)) {
          const value = m[1] + m[2];
          const normalized = value.replace(/^(-?)0+(\d)/, '$1$2');
          if (ALLOWED_RAW.has(normalized)) continue;
          if (/^-?0?\.?0+(px|rem|em|%|ms|s)?$/.test(value)) continue;
          report(file, lineNo, 'no-raw-value', `Raw value "${value}" — use a token. → ${trimmed}`);
        }
      }

      // Rule 3
      if (RE_PHYSICAL.test(line) && !allowed.has('no-physical-direction')) {
        report(file, lineNo, 'no-physical-direction', `Physical direction — use logical properties (inline-start/end). → ${trimmed}`);
      }

      // Rule 4
      if (isAtMedia) {
        const widthFeatures = [...trimmed.matchAll(/\((min|max)-width\s*:\s*([^)]+)\)/g)];
        if (/\bwidth\s*[<>]=?/.test(trimmed)) {
          report(file, lineNo, 'breakpoints', `Use (min-width: …) syntax. → ${trimmed}`);
        }
        for (const [, kind, value] of widthFeatures) {
          if (kind === 'max') report(file, lineNo, 'breakpoints', `max-width query — write mobile-first min-width. → ${trimmed}`);
          else if (!ALLOWED_BREAKPOINTS.has(value.trim())) {
            report(file, lineNo, 'breakpoints', `Breakpoint "${value.trim()}" — allowed: 480/768/1024/1280px. → ${trimmed}`);
          }
        }
      }

      // Rule 5
      if (/!important/.test(line) && reducedMotionDepth === -1 && !allowed.has('important')) {
        report(file, lineNo, 'no-important', `!important — fix the cascade (layers) instead. → ${trimmed}`);
      }

      // Rule 6
      if (!inTokens) {
        for (const m of line.matchAll(RE_VAR_USE)) {
          if (primitives.has(m[1]) && !allowed.has('no-primitive')) {
            report(file, lineNo, 'no-primitive', `Primitive token ${m[1]} — use a semantic token. → ${trimmed}`);
          }
        }
      }

      // Rule 7
      if (/text-align\s*:\s*justify/.test(line)) {
        report(file, lineNo, 'no-justify', `Justified text is not allowed. → ${trimmed}`);
      }

      // Rule 8
      for (const m of line.matchAll(RE_VAR_USE)) {
        const hasFallback = Boolean(m[2]);
        if (!hasFallback && !defined.has(m[1]) && !allowed.has('defined-vars')) {
          report(file, lineNo, 'defined-vars', `${m[1]} is never defined. → ${trimmed}`);
        }
      }

      depth += opens - closes;
      if (reducedMotionDepth !== -1 && depth <= reducedMotionDepth) reducedMotionDepth = -1;
    });
  }

  // Rule 8 for styleguide CSS too (typos there would hide real token problems).
  for (const file of extra) {
    const { code } = sources.get(file);
    code.split('\n').forEach((line, idx) => {
      for (const m of line.matchAll(RE_VAR_USE)) {
        if (!m[2] && !defined.has(m[1])) report(file, idx + 1, 'defined-vars', `${m[1]} is never defined.`);
      }
    });
  }

  const assetCount = await checkAssets();
  const pageCount = await checkI18nAndPages();

  for (const note of notes) console.log(`ℹ ${note}`);
  if (problems.length === 0) {
    console.log(
      `✔ check passed — ${files.length} stylesheets, ${defined.size} custom properties, ${assetCount} assets, ${pageCount} pages, 0 problems.`,
    );
    return;
  }

  const byRule = new Map();
  for (const p of problems) byRule.set(p.rule, (byRule.get(p.rule) ?? 0) + 1);
  for (const p of problems) console.log(`${p.file}:${p.line}  [${p.rule}]  ${p.message}`);
  console.log(`\n✖ ${problems.length} problem(s): ${[...byRule].map(([r, n]) => `${r} ${n}`).join(', ')}`);
  process.exitCode = 1;
}

async function listAll(dir) {
  const out = [];
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listAll(full)));
    else out.push(full);
  }
  return out;
}

const STATUSES = new Set(['active', 'interim', 'missing']);

async function checkAssets() {
  const manifestPath = join(ROOT, 'src', 'assets', 'assets.json');
  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  } catch (err) {
    report(manifestPath, 1, 'assets-manifest', `Cannot read manifest: ${err.message}`);
    return 0;
  }

  const ids = new Set();
  const files = new Set();
  for (const a of manifest.assets ?? []) {
    const where = `asset "${a.id}"`;
    if (!a.id || ids.has(a.id)) report(manifestPath, 1, 'assets-manifest', `Missing or duplicate id: ${where}`);
    ids.add(a.id);
    if (!STATUSES.has(a.status)) report(manifestPath, 1, 'assets-manifest', `${where}: unknown status "${a.status}"`);
    if (!/^(images|brand|video)\/[a-z0-9-]+\.(png|jpe?g|webp|svg|mp4)$/.test(a.file ?? '')) {
      report(manifestPath, 1, 'assets-manifest', `${where}: file "${a.file}" must be images|brand|video/kebab-case-name.ext`);
    }
    files.add(a.file);
    if (a.status !== 'missing' && !existsSync(join(ROOT, 'src', 'assets', a.file))) {
      report(manifestPath, 1, 'assets-manifest', `${where}: ${a.file} not found — run npm run assets:import`);
    }
    if (!a.decorative && !a.altKey) report(manifestPath, 1, 'assets-manifest', `${where}: non-decorative asset needs an altKey`);
  }

  // Files on disk that the manifest does not know.
  const assetsDir = join(ROOT, 'src', 'assets');
  for (const full of await listAll(assetsDir)) {
    const rel = relative(assetsDir, full).split(sep).join('/');
    if (rel === 'assets.json') continue;
    if (!files.has(rel)) report(full, 1, 'assets-unlisted', `${rel} is not in the asset manifest.`);
  }

  // Every original in ../Assets is listed (only when the originals folder is available).
  const originalsDir = join(ROOT, 'brand'); // P2G brand kit
  if (existsSync(originalsDir)) {
    const listed = new Set([...(manifest.assets ?? []).map((a) => a.source), ...(manifest.ignored ?? []).map((i) => i.source)]);
    for (const full of await listAll(originalsDir)) {
      const rel = relative(originalsDir, full).split(sep).join('/');
      if (!listed.has(rel)) report(manifestPath, 1, 'assets-originals', `Original not in manifest: brand/${rel}`);
    }
  }

  // Source files: no hash names, no ../Assets paths, only known ids.
  const srcFiles = await listAll(join(ROOT, 'src'));
  const eagerPictures = [];
  for (const full of srcFiles) {
    const rel = relative(ROOT, full);
    if (/[0-9a-f]{32,}/i.test(relative(join(ROOT, 'src'), full))) {
      report(full, 1, 'assets-hash-name', `Hash-named file: ${rel} — give it a descriptive name.`);
    }
    if (!/\.(html|js|css|json)$/.test(full) || full === manifestPath) continue;
    const text = await readFile(full, 'utf8');
    text.split(/\r?\n/).forEach((line, idx) => {
      if (/(^|[^\w])\.\.\/+(\.\.\/)*Assets\b|\bAssets\/images\//.test(line)) {
        report(full, idx + 1, 'assets-path', 'Path into ../Assets — reference the asset by id instead.');
      }
      if (full.endsWith('.html')) {
        for (const tag of line.matchAll(/<(img|iframe)\b[^>]*>/gi)) {
          const t = tag[0];
          const loading = t.match(/\sloading="(lazy|eager)"/i)?.[1];
          if (!loading) report(full, idx + 1, 'img-loading', `<${tag[1]}> without loading="lazy" — lazy-load by default.`);
          else if (loading === 'eager' && !/fetchpriority="high"|data-above-fold/.test(t)) {
            report(full, idx + 1, 'img-loading', 'loading="eager" needs fetchpriority="high" (LCP) or data-above-fold.');
          }
        }
        for (const m of line.matchAll(/\{\{\s*picture\s+"([^"]+)"[^}]*\beager\b/g)) {
          eagerPictures.push(`${relative(ROOT, full)}:${idx + 1} (${m[1]})`);
        }
      }
      for (const m of line.matchAll(/\{\{\s*picture\s+"([^"]+)"|data-asset="([^"]+)"/g)) {
        const id = m[1] ?? m[2];
        if (!ids.has(id)) report(full, idx + 1, 'assets-unknown-id', `Unknown asset id "${id}".`);
      }
    });
  }

  if (eagerPictures.length > 1) {
    report(manifestPath, 1, 'img-loading', `Only the LCP image may be eager; found ${eagerPictures.length}: ${eagerPictures.join(', ')}`);
  }

  return ids.size;
}

const flatten = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) =>
    k.startsWith('_') ? [] : v && typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );

// i18n and built pages (runs a production build into public/)
//   i18n-parity        en.json and ar.json have exactly the same keys
//   i18n-used          every {{t "key"}} in the views and every *Key in content exists
//   html-unresolved    no {{…}} left in the output
//   html-alt           every <img> has an alt attribute
//   html-anchor        every href="#id" points to an existing id on the page
//   html-duplicate-id  ids are unique per page
//   html-empty-href    no empty href / href="#"
async function checkI18nAndPages() {
  const localesDir = join(ROOT, 'src', 'locales');
  const en = JSON.parse(await readFile(join(localesDir, 'en.json'), 'utf8'));
  const ar = JSON.parse(await readFile(join(localesDir, 'ar.json'), 'utf8'));
  const enKeys = new Set(flatten(en));
  const arKeys = new Set(flatten(ar));
  for (const k of enKeys) if (!arKeys.has(k)) report(join(localesDir, 'ar.json'), 1, 'i18n-parity', `Missing key "${k}" (present in en.json)`);
  for (const k of arKeys) if (!enKeys.has(k)) report(join(localesDir, 'en.json'), 1, 'i18n-parity', `Missing key "${k}" (present in ar.json)`);

  const used = new Set();
  const viewFiles = (await listAll(join(ROOT, 'src', 'views'))).filter((f) => f.endsWith('.html'));
  for (const file of viewFiles) {
    const text = await readFile(file, 'utf8');
    text.split(/\r?\n/).forEach((line, idx) => {
      for (const m of line.matchAll(/\{\{t "([^"]+)"\}\}/g)) {
        used.add(m[1]);
        if (!m[1].startsWith('_') && !enKeys.has(m[1])) report(file, idx + 1, 'i18n-used', `Unknown translation key "${m[1]}"`);
      }
    });
  }
  for (const file of (await listAll(join(ROOT, 'src', 'content'))).filter((f) => f.endsWith('.json'))) {
    // Every value of a field named *Key (string) or *Keys (array) is a translation key.
    const walk = (node) => {
      if (Array.isArray(node)) return node.forEach(walk);
      if (!node || typeof node !== 'object') return;
      for (const [field, value] of Object.entries(node)) {
        const keys = /Key$/.test(field) && typeof value === 'string' ? [value] : /Keys$/.test(field) && Array.isArray(value) ? value : [];
        for (const key of keys) {
          used.add(key);
          if (!enKeys.has(key)) report(file, 1, 'i18n-used', `Unknown translation key "${key}"`);
        }
        walk(value);
      }
    };
    walk(JSON.parse(await readFile(file, 'utf8')));
  }
  const manifest = JSON.parse(await readFile(join(ROOT, 'src', 'assets', 'assets.json'), 'utf8'));
  for (const a of manifest.assets) if (a.altKey) used.add(a.altKey);
  // Keys the build passes to browser scripts (e.g. dict.form.errors → every form.errors.* key).
  const buildSource = await readFile(join(ROOT, 'scripts', 'build.js'), 'utf8');
  for (const m of buildSource.matchAll(/dict\.([\w.]+)/g)) {
    for (const k of enKeys) if (k === m[1] || k.startsWith(`${m[1]}.`)) used.add(k);
  }
  const unused = [...enKeys].filter((k) => !used.has(k));
  if (unused.length) {
    notes.push(`${unused.length} translation key(s) not used yet: ${unused.slice(0, 6).join(', ')}${unused.length > 6 ? ' …' : ''}`);
  }

  const { build } = await import('./build.js');
  try {
    await build({ dev: false, quiet: true });
  } catch (err) {
    report(join(ROOT, 'src', 'views'), 1, 'html-unresolved', `Build failed: ${err.message}`);
    return 0;
  }

  const pages = (await listAll(join(ROOT, 'public'))).filter((f) => f.endsWith('.html'));
  for (const page of pages) {
    const html = await readFile(page, 'utf8');
    const lineOf = (index) => html.slice(0, index).split('\n').length;
    for (const m of html.matchAll(/\{\{[^}]*\}\}/g)) report(page, lineOf(m.index), 'html-unresolved', `Unresolved template tag ${m[0]}`);
    for (const m of html.matchAll(/<img\b[^>]*>/g)) {
      if (!/\salt="/.test(m[0])) report(page, lineOf(m.index), 'html-alt', 'Image without alt attribute');
    }
    const ids = new Set();
    for (const m of html.matchAll(/\sid="([^"]+)"/g)) {
      if (ids.has(m[1])) report(page, lineOf(m.index), 'html-duplicate-id', `Duplicate id "${m[1]}"`);
      ids.add(m[1]);
    }
    for (const m of html.matchAll(/\shref="([^"]*)"/g)) {
      const href = m[1];
      if (href === '' || href === '#') report(page, lineOf(m.index), 'html-empty-href', 'Empty link target');
      // "#solutions/pay" is a deep link into the #solutions section.
      else if (href.startsWith('#') && !ids.has(href.slice(1).split('/')[0])) {
        report(page, lineOf(m.index), 'html-anchor', `Link to missing id ${href}`);
      }
    }
  }

  await checkRelease({ en, ar, pages });
  return pages.length;
}

// Release guard — `npm run check -- --release` turns these into errors; normal runs list them as notes.
//   release-privacy      the Security section needs a privacy-policy URL (content/site.json)
//   release-draft        no locale may be marked "_meta.draft": true
//   release-placeholder  no development placeholders or [CONTENT NEEDED] / [VERIFY] / TODO markers in the pages
async function checkRelease({ en, ar, pages }) {
  const RELEASE = process.argv.includes('--release');
  const flag = (file, rule, message) => (RELEASE ? report(file, 1, rule, message) : notes.push(`release: ${message}`));

  const sitePath = join(ROOT, 'src', 'content', 'site.json');
  const site = JSON.parse(await readFile(sitePath, 'utf8'));
  if (!site.privacyUrl) flag(sitePath, 'release-privacy', 'privacyUrl is empty — the Security section and footer need the privacy policy link.');

  for (const [name, dict] of [['en', en], ['ar', ar]]) {
    if (dict._meta?.draft) flag(join(ROOT, 'src', 'locales', `${name}.json`), 'release-draft', `${name}.json is a draft translation.`);
  }

  for (const page of pages) {
    const html = await readFile(page, 'utf8');
    if (/dev-placeholder|solutions__placeholder|\[CONTENT NEEDED\]|\[VERIFY\]|\bTODO\b/.test(html)) {
      flag(page, 'release-placeholder', `${relative(ROOT, page)} still contains placeholders (e.g. a "screenshot coming soon" stage).`);
    }
  }

  // release-site-url: canonical, hreflang, sitemap and OG image need the real public URL.
  const siteUrl = process.env.SITE_URL ?? '';
  if (!/^https:\/\//.test(siteUrl)) {
    flag(join(ROOT, '.env.example'), 'release-site-url', 'SITE_URL is not set to the public https:// address (canonical, hreflang, sitemap, OG image).');
  }

  // release-assets: interim images shown on the page need the owner's approval
  // (add their ids to "acceptedInterim" in src/assets/assets.json once approved).
  const manifestPath = join(ROOT, 'src', 'assets', 'assets.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const accepted = new Set(manifest.acceptedInterim ?? []);
  const home = await readFile(join(ROOT, 'public', 'index.html'), 'utf8').catch(() => '');
  for (const asset of manifest.assets) {
    if (asset.status !== 'interim' || accepted.has(asset.id)) continue;
    const fileName = asset.file.split('/').pop();
    const onPage = home.includes(`/${asset.id}-`) || home.includes(fileName) || (asset.id === 'favicon' && home.includes('favicon.svg'));
    if (onPage) flag(manifestPath, 'release-assets', `interim asset "${asset.id}" is used on the page and not approved (acceptedInterim).`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
