// Build the site into public/.
//
//   npm run build              production build (hashed assets, pre-compressed files)
//   node scripts/build.js --dev   development build (used by npm run dev; placeholders shown)
//
// Steps: render src/views/*.html once per locale → bundle CSS in layer order → copy JS,
// fonts, brand files and only the image derivatives that the pages use → pre-compress.
// Output is deterministic: the same sources always give the same files and hashes.

import { cp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { brotliCompressSync, constants as zc, gzipSync } from 'node:zlib';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { render, TemplateError } from './lib/template.js';
import { loadAssets, pictureHtml } from './lib/assets.js';
import { CACHE_DIR } from './lib/manifest.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');
export const PUBLIC_DIR = join(ROOT, 'public');
export const DEV_PUBLIC_DIR = join(ROOT, '.cache', 'dev-public');
const LOCALES = ['en', 'ar'];
// Where the hero's wall texts stand on the 1984px wide picture (content/hero.json).
const WALL = { frame: 1984, x: 1530, width: 216 };
const PAGES = [
  { view: 'index', out: 'index.html' },
  { view: '404', out: '404.html' },
  // Pages the server redirects to after a form submitted without JavaScript.
  { view: 'demo-result', out: 'demo-sent.html', vars: { resultSent: true } },
  { view: 'demo-result', out: 'demo-error.html', vars: { resultSent: false } },
];

const hashOf = (...parts) => {
  const h = createHash('sha256');
  for (const p of parts) h.update(p);
  return h.digest('hex').slice(0, 10);
};

async function listFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full)));
    else out.push(full);
  }
  return out.sort();
}

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const dig = (obj, path) => path.split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);

/* -------------------------------------------------------------------------- */
/* CSS bundle                                                                 */
/* -------------------------------------------------------------------------- */

async function bundleCss(fontsUrl, { minify }) {
  const entry = await readFile(join(SRC, 'styles', 'main.css'), 'utf8');
  const layerStatement = entry.match(/@layer [^;{]+;/)?.[0];
  if (!layerStatement) throw new Error('main.css must declare the @layer order');
  const imports = [...entry.matchAll(/@import url\('([^']+)'\);/g)].map((m) => m[1]);

  let css = `${layerStatement}\n`;
  for (const file of imports) {
    let part = await readFile(join(SRC, 'styles', file), 'utf8');
    // Font URLs are relative to src/styles/base/ → rewrite to the hashed fonts folder.
    part = part.replace(/url\('\.\.\/\.\.\/fonts\/([^']+)'\)/g, `url('${fontsUrl}$1')`);
    css += `\n/* ${file} */\n${part}`;
  }
  if (minify) {
    css = css
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .join('\n');
  }
  return css + '\n';
}

/* -------------------------------------------------------------------------- */
/* Icons                                                                      */
/* -------------------------------------------------------------------------- */

async function loadIcons() {
  const sprite = await readFile(join(SRC, 'icons', 'sprite.svg'), 'utf8');
  const icons = new Map();
  for (const m of sprite.matchAll(/<symbol id="([^"]+)" viewBox="([^"]+)">([\s\S]*?)<\/symbol>/g)) {
    icons.set(m[1], { viewBox: m[2], body: m[3] });
  }
  return icons;
}

/* -------------------------------------------------------------------------- */
/* Build                                                                      */
/* -------------------------------------------------------------------------- */

export async function build({ dev = false, quiet = false, outDir } = {}) {
  // Dev builds never touch public/, so npm run dev and npm run check/build can run side by side.
  // Build into a staging folder and swap it in only when everything succeeded,
  // so a failed rebuild never leaves an empty site behind.
  const FINAL = outDir ?? (dev ? DEV_PUBLIC_DIR : PUBLIC_DIR);
  const OUT = `${FINAL}.tmp`;
  const started = Date.now();
  const assets = await loadAssets({ fresh: true });
  const icons = await loadIcons();
  const site = await readJson(join(SRC, 'content', 'site.json'));
  const navigation = await readJson(join(SRC, 'content', 'navigation.json'));
  const hero = await readJson(join(SRC, 'content', 'hero.json'));
  const steps = (await readJson(join(SRC, 'content', 'steps.json'))).items;
  const security = (await readJson(join(SRC, 'content', 'security.json'))).items;

  const proof = await readJson(join(SRC, 'content', 'proof.json'));
  const faq = (await readJson(join(SRC, 'content', 'faq.json'))).items;
  const meaning = await readJson(join(SRC, 'content', 'meaning.json'));
  const projects = (await readJson(join(SRC, 'content', 'projects.json'))).items;
  const flags = {
    hasLogos: proof.logos.length >= 4,
    hasResults: proof.stats.length > 0 || Boolean(proof.testimonial),
    hasFaq: faq.length > 0,
  };
  const solutions = (await readJson(join(SRC, 'content', 'solutions.json'))).items
    .filter((s) => s.enabled)
    .map((s) => ({ ...s, hasImage: Boolean(s.assetId) && assets.byId.get(s.assetId)?.status !== 'missing' }));
  const solutionIds = new Set(solutions.map((s) => s.id));
  const defaultSolution = (solutions.find((s) => s.hasImage) ?? solutions[0])?.id ?? '';
  const challenges = (await readJson(join(SRC, 'content', 'challenges.json'))).items
    .filter((c) => c.enabled)
    .map((c) => ({ ...c, solutionEnabled: solutionIds.has(c.solutionId) }));
  const locales = Object.fromEntries(await Promise.all(LOCALES.map(async (l) => [l, await readJson(join(SRC, 'locales', `${l}.json`))])));

  // Hashed folder names (content-based, so URLs change only when content does).
  const fontFiles = (await listFiles(join(SRC, 'fonts'))).filter((f) => f.endsWith('.woff2'));
  const jsFiles = (await listFiles(join(SRC, 'js'))).filter((f) => f.endsWith('.js'));
  const brandFiles = await listFiles(join(SRC, 'assets', 'brand'));
  const videoFiles = await listFiles(join(SRC, 'assets', 'video'));
  const fontsHash = hashOf(...(await Promise.all(fontFiles.map((f) => readFile(f)))));
  const jsHash = hashOf(...(await Promise.all(jsFiles.map((f) => readFile(f)))));
  const brandHash = hashOf(...(await Promise.all(brandFiles.map((f) => readFile(f)))));
  const videoHash = hashOf(...(await Promise.all(videoFiles.map((f) => readFile(f)))));
  const imgHash = hashOf(JSON.stringify(Object.values(assets.derivatives).map((d) => d.key)));

  const urls = {
    fonts: `/assets/fonts-${fontsHash}/`,
    js: `/assets/js-${jsHash}/`,
    brand: `/assets/brand-${brandHash}/`,
    img: `/assets/img-${imgHash}/`,
    video: `/assets/video-${videoHash}/`,
  };

  const css = await bundleCss(urls.fonts, { minify: !dev });
  const cssName = `main.${hashOf(css)}.css`;
  urls.css = `/assets/${cssName}`;

  await rm(OUT, { recursive: true, force: true });
  await mkdir(join(OUT, 'assets'), { recursive: true });
  await writeFile(join(OUT, 'assets', cssName), css);

  const used = { pictures: new Set(), brand: new Set(), og: new Map() };
  const siteUrl = (process.env.SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
  const year = String(new Date().getFullYear());

  for (const locale of LOCALES) {
    const dict = locales[locale];
    const meta = dict._meta;
    const t = (key, where) => {
      const value = dig(dict, key);
      if (typeof value !== 'string') throw new TemplateError(`${where}: missing translation "${key}" (${locale})`);
      return value.replace('{year}', year);
    };

    const basePath = locale === 'en' ? '/' : `/${locale}/`;
    // An image can be one asset id, or { ar, en } ids when the picture differs per language.
    const pickImage = (a) => (a && typeof a === 'object' ? (a[locale] ?? a.en ?? null) : a ?? null);
    const usableImage = (id) => Boolean(id) && assets.byId.get(id)?.status !== 'missing';
    // Optional real images per project (content/projects.json); without one the decorative mock shows.
    const localProjects = projects.map((p) => {
      const cardImage = pickImage(p.cardImage);
      const stageImage = pickImage(p.stageImage);
      return { ...p, cardImage: usableImage(cardImage) ? cardImage : null, stageImage: usableImage(stageImage) ? stageImage : null };
    });
    // The Arabic page uses the mirrored film, so the wall texts move to the other side with it.
    const mirrored = meta.dir === 'rtl';
    const heroWall = hero.wall.map(({ y, angle, ...item }) => ({
      ...item,
      x: mirrored ? WALL.frame - WALL.x - WALL.width : WALL.x,
      y: mirrored ? Number((y + WALL.width * Math.tan((angle * Math.PI) / 180)).toFixed(1)) : y,
      angle: mirrored ? -angle : angle,
    }));
    // Hero project cards link to the project's page, or to the project form (content/hero.json).
    const heroProjects = hero.projects.map((p) => ({ ...p, href: p.projectId ? `${basePath}projects/${p.projectId}/` : '#demo' }));
    const other = locale === 'en' ? 'ar' : 'en';
    const context = {
      dev,
      locale,
      lang: meta.lang,
      dir: meta.dir,
      site,
      heroNav: navigation.hero,
      nav: navigation.items.filter((item) => !item.requires || flags[item.requires] || site[item.requires]),
      ...flags,
      proof,
      faq,
      // FAQPage structured data from the same items ("<" escaped so it cannot close the tag).
      faqJsonLd: flags.hasFaq
        ? JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faq.map((item) => ({
              '@type': 'Question',
              name: t(item.questionKey, 'content/faq.json'),
              acceptedAnswer: { '@type': 'Answer', text: t(item.answerKey, 'content/faq.json') },
            })),
          }).replaceAll('<', '\\u003c')
        : '',
      hero: { ...hero, image: pickImage(hero.image), film: pickImage(hero.film), wall: heroWall, wallAlign: mirrored ? 'xMinYMax' : 'xMaxYMax', projects: heroProjects },
      meaning,
      projects: localProjects,
      steps,
      security,
      solutions,
      defaultSolution,
      challenges,
      challengeCount: challenges.length,
      hasSocial: Object.values(site.social).some(Boolean) || Boolean(site.whatsapp),
      hasContact: Boolean(site.email || site.phone || site.whatsapp),
      hasLegal: Boolean(site.privacyUrl || site.termsUrl),
      urls,
      paths: {
        home: basePath,
        en: '/',
        ar: '/ar/',
        alternate: other === 'en' ? '/' : '/ar/',
      },
      isEn: locale === 'en',
      isAr: locale === 'ar',
      canonical: `${siteUrl}${basePath}`,
      alternates: { en: `${siteUrl}/`, ar: `${siteUrl}/ar/` },
      // Social-sharing image (absolute URL) and organisation structured data.
      ogImage: `${siteUrl}${urls.brand}og-${locale}.png`,
      organizationJsonLd: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'P2G Solution',
        slogan: dict.meta.slogan,
        url: `${siteUrl}/`,
        logo: `${siteUrl}${urls.brand}logo-p2g-color.svg`,
        ...(site.email ? { email: site.email } : {}),
        ...(Object.values(site.social).some(Boolean) ? { sameAs: Object.values(site.social).filter(Boolean) } : {}),
      }).replaceAll('<', '\\u003c'),
      // Messages for demo-form.js, embedded as a JSON data block ("<" escaped so it cannot close the tag).
      formMessagesJson: JSON.stringify({
        errors: dict.form.errors,
        submit: dict.form.submit,
        sending: dict.form.sending,
        timeout: dict.form.timeout,
        rateLimited: dict.form.rateLimited,
        reference: dict.form.reference,
        labels: { name: dict.form.name, company: dict.form.company, role: dict.form.role, phone: dict.form.phone, email: dict.form.email, stage: dict.form.stage, message: dict.form.message },
      }).replaceAll('<', '\\u003c'),
      // Preload only the fonts that are installed in src/fonts/ (see src/fonts/README.md).
      fontPreloads: (locale === 'ar' ? ['ibm-plex-sans-arabic-400.woff2'] : ['ibm-plex-sans-latin-variable.woff2', 'sora-latin-variable.woff2']).filter((name) => fontFiles.some((f) => f.endsWith(name))),
    };

    const env = {
      t,
      loadPartial: (name, where) => {
        const file = join(SRC, 'views', `${name}.html`);
        if (!existsSync(file)) throw new TemplateError(`${where}: partial "${name}" not found (${relative(ROOT, file)})`);
        return { source: readText(file), file: relative(ROOT, file) };
      },
      picture: (id, args, where) => {
        const asset = assets.byId.get(id);
        if (!asset) throw new TemplateError(`${where}: unknown asset id "${id}"`);
        used.pictures.add(id);
        try {
          return pictureHtml(assets, id, {
            sizes: args.sizes,
            eager: args.eager,
            className: args.class ?? '',
            alt: asset.altKey ? t(asset.altKey, where) : '',
            baseUrl: urls.img,
            media: args.media,
          });
        } catch (err) {
          throw new TemplateError(`${where}: ${err.message}`);
        }
      },
      icon: (name, args, where) => {
        const icon = icons.get(name);
        if (!icon) throw new TemplateError(`${where}: unknown icon "${name}"`);
        const cls = ['icon', args.size ? `icon--${args.size}` : '', args.dir ? 'icon--dir' : '', args.class ?? ''].filter(Boolean).join(' ');
        return `<svg class="${cls}" viewBox="${icon.viewBox}" aria-hidden="true" focusable="false">${icon.body}</svg>`;
      },
      asset: (id, where) => {
        const asset = assets.byId.get(id);
        if (!asset) throw new TemplateError(`${where}: unknown asset id "${id}"`);
        if (!asset.file.startsWith('brand/')) throw new TemplateError(`${where}: {{asset}} is for brand files; use {{picture}} for images`);
        used.brand.add(asset.file.slice('brand/'.length));
        return `${urls.brand}${asset.file.slice('brand/'.length)}`;
      },
    };

    // One page per project: /projects/{id}/ (and /ar/projects/{id}/).
    const projectPages = localProjects.map((project, i) => {
      const next = projects[(i + 1) % projects.length];
      const path = (l, id = project.id) => `${l === 'en' ? '/' : `/${l}/`}projects/${id}/`;
      const ready = (v) => Boolean(v.youtube || v.src);
      // projects.json: videos = [{ groupKey, videos: [...] }]. Flatten for numbering; keep the groups for the list.
      const flat = (project.videos ?? []).flatMap((g) => g.videos ?? []);
      // The player starts on the first video that has a link.
      const startAt = Math.max(0, flat.findIndex(ready));
      const videos = flat.map((v, n) => ({ ...v, number: n + 1, ready: ready(v), first: n === startAt }));
      let counter = 0;
      const videoGroups = (project.videos ?? []).map((g) => ({ groupKey: g.groupKey ?? null, items: (g.videos ?? []).map(() => videos[counter++]) }));
      // An image can be one asset id, or { ar, en } ids when the picture has text in it.
      const pick = pickImage;
      const usable = usableImage;
      // Per-project social-sharing image (a brand/ PNG); the site image otherwise.
      const og = assets.byId.get(pick(project.ogImage) ?? '');
      const ogName = og ? og.file.split('/').at(-1) : null;
      if (og) used.og.set(ogName, og.file);
      const poster = pick(project.poster);
      const hasPoster = usable(poster);
      // Screenshots: supplied ones always; empty frames only in development builds.
      const gallery = (project.gallery ?? [])
        .map((g, n) => ({ ...g, asset: pick(g.asset), large: n === 0 }))
        .map((g) => ({ ...g, hasImage: usable(g.asset) }))
        .filter((g) => g.hasImage || dev);
      const named = (key) => t(key, 'build.js').replace('{name}', project.name);
      return {
        view: 'project',
        out: `projects/${project.id}/index.html`,
        vars: {
          project,
          projectList: [project],
          nextProject: next.id === project.id ? null : { ...next, href: path(locale, next.id) },
          videos,
          video: videos[startAt] ?? null,
          videoReady: videos.some((v) => v.ready),
          videoGroups,
          totalDuration: (() => {
            if (!videos.length || videos.some((v) => !/^\d+:\d\d$/.test(v.duration ?? ''))) return null;
            const secs = videos.reduce((sum, v) => { const [m, sec] = v.duration.split(':').map(Number); return sum + m * 60 + sec; }, 0);
            return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
          })(),
          tourTitle: named('projects.page.tourTitle'),
          videoCount: videos.length,
          hasPlaylist: videos.length > 1,
          hasPoster,
          poster,
          gallery,
          galleryTitle: named('projects.page.galleryTitle'),
          journeyTitle: named('projects.page.journeyTitle'),
          ...(og ? { ogImage: `${siteUrl}${urls.brand}${ogName}`, ogImageAltText: t(og.altKey, 'content/projects.json') } : {}),
          pageTitle: `${project.name} · ${t(project.categoryKey, 'build.js')} | P2G Solution`,
          pageDescription: t(project.descriptionKey, 'build.js'),
          canonical: `${siteUrl}${path(locale)}`,
          alternates: { en: `${siteUrl}${path('en')}`, ar: `${siteUrl}${path('ar')}` },
          paths: { home: basePath, en: path('en'), ar: path('ar'), alternate: path(other) },
        },
      };
    });

    for (const page of [...PAGES, ...projectPages]) {
      const file = join(SRC, 'views', `${page.view}.html`);
      // Section links: "#id" on the home page, "/#id" (or "/ar/#id") on other pages.
      const isHome = page.view === 'index';
      const heroImage = assets.derivatives[pickImage(hero.image)];
      const pageContext = {
        ...context,
        ...page.vars,
        anchorBase: isHome ? '' : basePath,
        // Preload the LCP image with the same srcset/sizes as its <picture>.
        preloadImage:
          isHome && heroImage
            ? { srcset: heroImage.sources.map((s) => `${urls.img}${s.avif} ${s.width}w`).join(', '), sizes: hero.sizes }
            : null,
      };
      const html = render(readText(file), pageContext, { ...env, file: relative(ROOT, file) });
      const target = join(OUT, locale === 'en' ? '' : locale, page.out);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, html);
    }
  }

  // Static files: JS modules, fonts, used brand files, used image derivatives.
  await cp(join(SRC, 'js'), join(OUT, urls.js), { recursive: true });
  await mkdir(join(OUT, urls.fonts), { recursive: true });
  for (const f of fontFiles) await cp(f, join(OUT, urls.fonts, f.split(sep).at(-1)));
  await mkdir(join(OUT, urls.video), { recursive: true });
  for (const f of videoFiles) await cp(f, join(OUT, urls.video, f.split(sep).at(-1)));
  await mkdir(join(OUT, urls.brand), { recursive: true });
  for (const name of used.brand) await cp(join(SRC, 'assets', 'brand', name), join(OUT, urls.brand, name));
  for (const [name, file] of used.og) await cp(join(SRC, 'assets', file), join(OUT, urls.brand, name));
  await mkdir(join(OUT, urls.img), { recursive: true });
  for (const id of used.pictures) {
    for (const s of assets.derivatives[id]?.sources ?? []) {
      for (const name of [s.avif, s.webp]) await cp(join(CACHE_DIR, name), join(OUT, urls.img, name));
    }
  }
  if (existsSync(join(SRC, 'assets', 'brand', 'favicon.svg'))) {
    await cp(join(SRC, 'assets', 'brand', 'favicon.svg'), join(OUT, 'favicon.svg'));
  }
  // Social-sharing images and the logo referenced by structured data.
  for (const name of ['og-en.png', 'og-ar.png', 'logo-p2g-color.svg']) {
    const file = join(SRC, 'assets', 'brand', name);
    if (existsSync(file)) await cp(file, join(OUT, urls.brand, name));
  }

  // robots.txt and sitemap.xml (both languages, with hreflang alternates).
  await writeFile(join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
  const alternates = `<xhtml:link rel="alternate" hreflang="en" href="${siteUrl}/"/><xhtml:link rel="alternate" hreflang="ar" href="${siteUrl}/ar/"/><xhtml:link rel="alternate" hreflang="x-default" href="${siteUrl}/"/>`;
  await writeFile(
    join(OUT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
      ['/', '/ar/'].map((p) => `  <url><loc>${siteUrl}${p}</loc>${alternates}</url>\n`).join('') +
      projects
        .flatMap((project) => {
          const en = `${siteUrl}/projects/${project.id}/`;
          const ar = `${siteUrl}/ar/projects/${project.id}/`;
          const alt = `<xhtml:link rel="alternate" hreflang="en" href="${en}"/><xhtml:link rel="alternate" hreflang="ar" href="${ar}"/><xhtml:link rel="alternate" hreflang="x-default" href="${en}"/>`;
          return [en, ar].map((loc) => `  <url><loc>${loc}</loc>${alt}</url>\n`);
        })
        .join('') +
      '</urlset>\n',
  );

  // Pre-compress text files for the server (production only).
  let compressed = 0;
  if (!dev) {
    for (const file of await listFiles(OUT)) {
      if (!/\.(html|css|js|svg|json|txt|xml)$/.test(file)) continue;
      const body = await readFile(file);
      if (body.length < 1024) continue;
      await writeFile(`${file}.br`, brotliCompressSync(body, { params: { [zc.BROTLI_PARAM_QUALITY]: 11 } }));
      await writeFile(`${file}.gz`, gzipSync(body, { level: 9 }));
      compressed++;
    }
  }

  const files = await listFiles(OUT);
  const size = (await Promise.all(files.filter((f) => !/\.(br|gz)$/.test(f)).map((f) => stat(f)))).reduce((a, s) => a + s.size, 0);

  // Swap the finished build in.
  await swapIn(OUT, FINAL);

  if (!quiet) {
    console.log(
      `✔ ${dev ? 'dev' : 'production'} build → ${relative(ROOT, FINAL)}/ in ${Date.now() - started} ms · ${files.length} files · ${Math.round(size / 1024)} KB` +
        (compressed ? ` · ${compressed} pre-compressed` : ''),
    );
  }
  return { urls, files: files.length };
}

function readText(file) {
  return readFileSync(file, 'utf8');
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Replace `target` with the finished `staging` folder.
 * Synced folders (OneDrive) and antivirus can lock fresh files for a moment on Windows,
 * so the rename is retried; if it keeps failing, the files are copied instead.
 */
async function swapIn(staging, target) {
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      await rm(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
      await rename(staging, target);
      return;
    } catch (err) {
      if (!['EPERM', 'EBUSY', 'EACCES', 'ENOTEMPTY'].includes(err.code)) throw err;
      await wait(50 * (attempt + 1));
    }
  }
  await cp(staging, target, { recursive: true, force: true });
  await rm(staging, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

// CLI
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  build({ dev: process.argv.includes('--dev') })
  .catch((err) => {
    console.error(err instanceof TemplateError ? `✖ ${err.message}` : err);
    process.exitCode = 1;
  });
}
