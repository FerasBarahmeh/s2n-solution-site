// Styleguide behaviour (development only — never shipped).
// Toggles direction/language/outlines/motion live and renders token tables
// from the computed CSS, so the page always reflects the real tokens.

const root = document.documentElement;
const STORAGE_KEY = 'b360-styleguide';

/* -------------------------------------------------------------------------- */
/* Toggles                                                                    */
/* -------------------------------------------------------------------------- */

const toggles = {
  dir: (on) => root.setAttribute('dir', on ? 'rtl' : 'ltr'),
  lang: (on) => root.setAttribute('lang', on ? 'ar' : 'en'),
  outline: (on) => (on ? root.setAttribute('data-debug', 'outline') : root.removeAttribute('data-debug')),
  motion: (on) => (on ? root.setAttribute('data-motion', 'reduce') : root.removeAttribute('data-motion')),
};

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: toggles still work for this visit */
  }
}

const state = loadState();
const status = document.querySelector('[data-sg-status]');

function applyToggle(name, on) {
  toggles[name](on);
  const btn = document.querySelector(`[data-sg="${name}"]`);
  btn?.setAttribute('aria-pressed', String(on));
  state[name] = on;
}

function refreshDynamic() {
  renderTypeTable();
  renderLayoutTokens();
  renderContrast();
  if (status) status.textContent = `dir=${root.dir} · lang=${root.lang}`;
}

for (const name of Object.keys(toggles)) applyToggle(name, Boolean(state[name]));

document.querySelectorAll('[data-sg]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const name = btn.dataset.sg;
    applyToggle(name, btn.getAttribute('aria-pressed') !== 'true');
    saveState(state);
    requestAnimationFrame(refreshDynamic);
  });
});

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const cssVar = (name, el = root) => getComputedStyle(el).getPropertyValue(name).trim();

/** Resolve any CSS colour (incl. var()) to [r, g, b, a] via a probe element. */
const probe = document.createElement('span');
probe.hidden = true;
document.body.append(probe);

function resolveColor(value, context = root) {
  context.append(probe);
  probe.style.color = value;
  const rgb = getComputedStyle(probe).color;
  const nums = rgb.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 1];
  return [nums[0], nums[1], nums[2], nums[3] ?? 1];
}

function blend([r, g, b, a], [br, bg, bb]) {
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a)];
}

function luminance([r, g, b]) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'style') node.setAttribute('style', v);
    else if (k === 'class') node.className = v;
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
};

/* -------------------------------------------------------------------------- */
/* Colour swatches                                                            */
/* -------------------------------------------------------------------------- */

const SWATCHES = {
  'Brand & actions': ['--color-primary', '--color-primary-hover', '--color-primary-active', '--color-on-primary', '--color-secondary', '--color-secondary-hover', '--color-accent'],
  Surfaces: ['--color-bg', '--color-surface', '--color-surface-alt', '--color-surface-tint', '--color-surface-tint-strong', '--color-surface-inverse', '--color-surface-inverse-strong', '--color-surface-on-inverse', '--color-overlay'],
  Text: ['--color-text', '--color-text-secondary', '--color-text-muted', '--color-text-heading', '--color-text-inverse', '--color-text-inverse-muted', '--color-link', '--color-link-hover', '--color-icon'],
  Borders: ['--color-border', '--color-border-strong', '--color-border-input', '--color-border-inverse', '--color-border-inverse-strong', '--color-divider'],
  Status: ['--color-success', '--color-success-bg', '--color-success-border', '--color-warning', '--color-warning-bg', '--color-warning-border', '--color-error', '--color-error-bg', '--color-error-border', '--color-info', '--color-info-bg', '--color-info-border'],
  'Interaction states': ['--color-focus-ring', '--color-focus-ring-inverse', '--color-focus-glow', '--color-hover-overlay', '--color-hover-overlay-inverse', '--color-disabled-bg', '--color-disabled-text', '--color-disabled-border'],
  'Fixed light surface (not re-mapped on dark)': ['--color-fixed-surface', '--color-fixed-text', '--color-fixed-text-muted', '--color-fixed-heading', '--color-fixed-tint', '--color-fixed-icon', '--color-fixed-hover'],
};

function renderSwatches() {
  const host = document.querySelector('[data-sg-swatches]');
  if (!host) return;
  for (const [group, names] of Object.entries(SWATCHES)) {
    const grid = el('div', { class: 'sg-swatch-grid' });
    for (const name of names) {
      grid.append(
        el(
          'div',
          { class: 'sg-swatch' },
          el('div', { class: 'sg-swatch__chip' }, el('span', { style: `background:var(${name})` })),
          el('div', { class: 'sg-swatch__meta' }, el('code', {}, name), el('br'), cssVar(name)),
        ),
      );
    }
    host.append(el('div', {}, el('h3', { class: 'text-h4' }, group), grid));
  }
}

/* -------------------------------------------------------------------------- */
/* Contrast table                                                             */
/* -------------------------------------------------------------------------- */

const PAIRS = [
  ['--color-text', '--color-bg', 4.5, 'Body text'],
  ['--color-text-secondary', '--color-bg', 4.5, 'Secondary text'],
  ['--color-text-muted', '--color-bg', 4.5, 'Muted text'],
  ['--color-text-muted', '--color-surface-alt', 4.5, 'Muted text on alt surface'],
  ['--color-text-heading', '--color-bg', 4.5, 'Heading'],
  ['--color-text-heading', '--color-surface-tint', 4.5, 'Badge text'],
  ['--color-link', '--color-bg', 4.5, 'Link'],
  ['--color-on-primary', '--color-primary', 4.5, 'Primary button'],
  ['--color-on-primary', '--color-primary-hover', 4.5, 'Primary button hover'],
  ['--color-fixed-heading', '--color-fixed-surface', 4.5, 'Button on dark / chip'],
  ['--color-text-inverse', '--color-surface-inverse', 4.5, 'Text on dark panel'],
  ['--color-text-inverse-muted', '--color-surface-inverse', 4.5, 'Muted text on dark panel'],
  ['--color-success', '--color-success-bg', 4.5, 'Success alert'],
  ['--color-warning', '--color-warning-bg', 4.5, 'Warning alert'],
  ['--color-error', '--color-error-bg', 4.5, 'Error alert'],
  ['--color-info', '--color-info-bg', 4.5, 'Info alert'],
  ['--color-error', '--color-bg', 4.5, 'Field error text'],
  ['--color-accent', '--color-bg', 3, 'Accent (icons / large text only)'],
  ['--color-border-input', '--color-bg', 3, 'Input border (UI boundary)'],
  ['--color-border-inverse-strong', '--color-surface-inverse', 3, 'Outline button on dark (UI boundary)'],
  ['--color-focus-ring', '--color-bg', 3, 'Focus ring on light'],
  ['--color-focus-ring-inverse', '--color-surface-inverse', 3, 'Focus ring on dark'],
];

function renderContrast() {
  const body = document.querySelector('[data-sg-contrast] tbody');
  if (!body) return;
  body.replaceChildren();
  for (const [fgName, bgName, min, label] of PAIRS) {
    const bg = resolveColor(`var(${bgName})`);
    const bgOpaque = blend(bg, [255, 255, 255]);
    const fg = blend(resolveColor(`var(${fgName})`), bgOpaque);
    const ratio = contrast(fg, bgOpaque);
    const pass = ratio >= min;
    body.append(
      el(
        'tr',
        {},
        el('td', {}, el('span', { class: 'sg-sample', style: `color:var(${fgName});background:var(${bgName})` }, label)),
        el('td', {}, el('code', {}, fgName)),
        el('td', {}, el('code', {}, bgName)),
        el('td', {}, `${ratio.toFixed(2)} : 1`),
        el('td', {}, `${min} : 1`),
        el('td', { class: pass ? 'sg-pass' : 'sg-fail' }, pass ? 'Pass' : 'Fail'),
      ),
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Type, spacing, layout, effects                                             */
/* -------------------------------------------------------------------------- */

const TYPE = [
  ['.text-display (H1)', 'text-display'],
  ['.text-h2 (H2)', 'text-h2'],
  ['.text-h3 (H3)', 'text-h3'],
  ['.text-h4 (H4)', 'text-h4'],
  ['.text-lead', 'text-lead'],
  ['.text-body', 'text-body'],
  ['.text-small', 'text-small'],
  ['.text-eyebrow', 'text-eyebrow'],
];

function renderTypeTable() {
  const body = document.querySelector('[data-sg-type] tbody');
  if (!body) return;
  body.replaceChildren();
  for (const [label, cls] of TYPE) {
    const sample = el('span', { class: cls }, 'Aa');
    body.append(sample);
    const cs = getComputedStyle(sample);
    const row = el(
      'tr',
      {},
      el('th', { scope: 'row' }, label),
      el('td', {}, cs.fontSize),
      el('td', {}, cs.lineHeight),
      el('td', {}, cs.fontWeight),
      el('td', {}, cs.fontFamily.split(',')[0].replaceAll('"', '')),
    );
    sample.remove();
    body.append(row);
  }
}

const SPACE = Array.from({ length: 12 }, (_, i) => `--space-${i + 1}`);

function renderSpace() {
  const host = document.querySelector('[data-sg-space]');
  if (!host) return;
  for (const name of SPACE) {
    host.append(
      el(
        'div',
        { class: 'sg-ruler__row' },
        el('code', {}, `${name} · ${cssVar(name)}`),
        el('span', { class: 'sg-ruler__bar', style: `inline-size:var(${name})` }),
      ),
    );
  }
}

const LAYOUT_TOKENS = [
  ['--gutter', 'Grid gap (16 → 24 from md)'],
  ['--page-pad-inline', 'Container side padding (20 → 32 → 40)'],
  ['--section-pad-block', 'Section padding (fluid 64 → 96)'],
  ['--section-header-gap', 'Header → content (fluid 32 → 48)'],
  ['--container-max', 'Content max width (1240)'],
  ['--panel-max', 'Inset panel max width (1400)'],
  ['--header-height', 'Header height (64 → 80 from lg)'],
  ['--tap-target', 'Minimum touch target'],
  ['--measure', 'Body text line length'],
  ['--dir', 'Direction multiplier (1 LTR / −1 RTL)'],
];

function renderLayoutTokens() {
  const body = document.querySelector('[data-sg-layout-tokens] tbody');
  if (body) {
    body.replaceChildren();
    for (const [name, role] of LAYOUT_TOKENS) {
      body.append(el('tr', {}, el('th', { scope: 'row' }, el('code', {}, name)), el('td', {}, cssVar(name)), el('td', {}, role)));
    }
  }
  const vp = document.querySelector('[data-sg-viewport]');
  if (vp) {
    const w = window.innerWidth;
    const bp = w >= 1280 ? 'xl' : w >= 1024 ? 'lg' : w >= 768 ? 'md' : w >= 480 ? 'sm' : 'base';
    vp.textContent = `${w}px (${bp})`;
  }
}

function renderEffects() {
  const radius = document.querySelector('[data-sg-radius]');
  for (const name of ['--radius-sm', '--radius-md', '--radius-tile', '--radius-lg', '--radius-xl', '--radius-2xl', '--radius-full']) {
    radius?.append(el('div', { class: 'sg-demo', style: `border-radius:var(${name})` }, name));
  }
  const shadow = document.querySelector('[data-sg-shadow]');
  for (const name of ['--shadow-sm', '--shadow-md', '--shadow-lg', '--shadow-focus']) {
    shadow?.append(el('div', { class: 'sg-demo', style: `box-shadow:var(${name});border-radius:var(--radius-md)` }, name));
  }
  const misc = document.querySelector('[data-sg-misc] tbody');
  const names = [
    '--duration-fast', '--duration-tab', '--duration-base', '--duration-slow', '--duration-draw', '--ease-out', '--ease-in-out',
    '--z-base', '--z-raised', '--z-dropdown', '--z-sticky', '--z-overlay', '--z-drawer', '--z-modal', '--z-toast', '--z-skip-link',
    '--border-width', '--border-width-strong', '--border-width-indicator', '--focus-ring-width', '--opacity-disabled',
  ];
  for (const name of names) misc?.append(el('tr', {}, el('th', { scope: 'row' }, el('code', {}, name)), el('td', {}, cssVar(name))));
}

const ICONS = ['arrow-right', 'check', 'chevron-down', 'menu', 'x', 'layout-dashboard', 'message-circle', 'heart-pulse', 'wallet', 'clipboard-check', 'bus', 'shield-check', 'lock', 'user-check', 'database', 'mail', 'phone', 'info', 'circle-alert', 'circle-check', 'triangle-alert', 'smartphone', 'credit-card', 'camera', 'graduation-cap'];

function renderIcons() {
  const host = document.querySelector('[data-sg-icons]');
  if (!host) return;
  const ns = 'http://www.w3.org/2000/svg';
  for (const id of ICONS) {
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', `../icons/sprite.svg#${id}`);
    svg.append(use);
    host.append(el('figure', {}, svg, el('figcaption', {}, id)));
  }
}

/* -------------------------------------------------------------------------- */
/* Drawer demo (the production drawer script is built in Sprint 03)          */
/* -------------------------------------------------------------------------- */

const drawer = document.querySelector('[data-sg-drawer]');
const overlay = document.querySelector('[data-sg-drawer-overlay]');
let lastTrigger = null;

function setDrawer(open, trigger) {
  drawer.classList.toggle('is-open', open);
  overlay.classList.toggle('is-open', open);
  document.querySelectorAll('[data-sg-drawer-open]').forEach((b) => b.setAttribute('aria-expanded', String(open)));
  if (open) {
    lastTrigger = trigger;
    drawer.querySelector('[data-sg-drawer-close]')?.focus();
  } else {
    lastTrigger?.focus();
  }
}

document.querySelectorAll('[data-sg-drawer-open]').forEach((b) => b.addEventListener('click', () => setDrawer(true, b)));
drawer?.querySelector('[data-sg-drawer-close]')?.addEventListener('click', () => setDrawer(false));
overlay?.addEventListener('click', () => setDrawer(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && drawer?.classList.contains('is-open')) setDrawer(false);
});

/* -------------------------------------------------------------------------- */
/* Asset gallery (Sprint 02) — markup comes from the real picture helper      */
/* -------------------------------------------------------------------------- */

async function renderAssets() {
  const host = document.querySelector('[data-sg-assets]');
  if (!host) return;
  let manifest;
  let derivatives = {};
  try {
    manifest = await (await fetch('../assets/assets.json')).json();
    derivatives = (await (await fetch('/_img/manifest.json')).json()).assets ?? {};
  } catch {
    host.append(el('p', { class: 'alert alert--warning' }, 'Run npm run assets:build to generate the gallery images.'));
    return;
  }

  for (const asset of manifest.assets) {
    if (asset.category === 'brand') continue;
    const d = derivatives[asset.id];
    const stage = el('div', { class: `media-stage media-stage--4x3${asset.status === 'missing' ? ' media-stage--placeholder' : ''}` });
    const dark = el('div', { class: 'sg-asset__dark' });

    if (asset.status === 'missing') {
      stage.append(el('p', {}, `${asset.id}`, el('br'), '— missing, requested —'));
    } else {
      const params = new URLSearchParams({ id: asset.id, sizes: '(min-width: 1024px) 380px, 90vw', alt: `${asset.id} (sample alt)` });
      const html = await (await fetch(`/_assets/picture?${params}`)).text();
      stage.innerHTML = html;
      dark.innerHTML = html;
    }

    const sizes = d?.sources?.map((s) => `${s.width}w: ${s.avifKB} KB AVIF / ${s.webpKB} KB WebP`).join(' · ') ?? '—';
    host.append(
      el(
        'article',
        { class: 'card sg-asset' },
        stage,
        dark,
        el('h3', { class: 'card__title' }, asset.id),
        el(
          'div',
          { class: 'sg-asset__meta' },
          el('span', { class: `sg-status--${asset.status}` }, `● ${asset.status}${asset.decorative ? ' · decorative' : ` · alt: ${asset.altKey}`}`),
          el('span', {}, el('code', {}, asset.file)),
          el('span', {}, `from: ${asset.source ?? asset.origin ?? '—'}`),
          el('span', {}, d ? `intrinsic ${d.intrinsic.width}×${d.intrinsic.height} · ${sizes}` : 'no derivatives'),
          el('span', {}, `used in: ${asset.usage.join(', ')}`),
          asset.notes ? el('span', {}, asset.notes) : '',
        ),
      ),
    );
  }
}

/* -------------------------------------------------------------------------- */

renderAssets();
renderSwatches();
renderSpace();
renderEffects();
renderIcons();
refreshDynamic();
window.addEventListener('resize', () => requestAnimationFrame(renderLayoutTokens));
// Fonts can change metrics after load.
document.fonts?.ready.then(renderTypeTable);
