# S2N Solution CSS Architecture

One stylesheet for English (LTR) and Arabic (RTL). No preprocessor, no framework.

## Layer order
Declared once in `main.css`. A later layer always wins, whatever the selector specificity:

```
reset → tokens → base → layout → components → sections → utilities
```

Only `.u-hide-below-md` / `.u-hide-below-lg` live outside the layers (they must beat component `display` values).

## File map
| Folder | Contains | May use |
|---|---|---|
| `tokens/primitives.css` | Raw values: palette, sizes, spacing (`--spacing-16`), radii, durations | — |
| `tokens/semantic.css` | **Role tokens** components use (`--color-primary`, `--space-4`, `--radius-xl`, `--z-sticky` …), responsive token values, the dark context | primitives |
| `tokens/locale.css` | Per-language font/tracking/line-height (`:lang(ar)`, `:lang(en)`) and direction helpers (`[dir]` → `--dir`) | primitives, semantic |
| `base/` | Reset, `@font-face`, element typography + `.text-*` styles, focus/reduced motion | semantic |
| `layout/` | `l-container`, `l-section`, `l-panel`, `l-grid`, `l-stack`, `l-cluster`, `l-split` | semantic only |
| `components/` | Reusable UI blocks (see below) | semantic only |
| `sections/` | Page-section styles (`hero.css` …) — from Sprint 03 | semantic only |
| `utilities/` | Small set of `u-*` helpers | semantic only |

## Components
| File | Blocks |
|---|---|
| `button.css` | `btn` (+ `--primary/--secondary/--ghost/--text`, `--on-dark`, `--lg`, `--block`, `--block-mobile`) |
| `badge.css` | `badge` (+ `--dot`, `--plain`) |
| `icon.css` | `icon` (+ sizes, `--dir`), `icon-tile` |
| `card.css` | `card` (+ `--interactive`, `--elevated`, `--fill`) |
| `section-header.css` | `section-header` |
| `lists.css` | `feature-list`, `link` |
| `navigation.css` | `logo`, `nav`, `lang-switch`, `drawer`, `drawer-overlay`, `icon-btn` |
| `form.css` | `form`, `field`, `field__select`, `choice-chip`, `alert` |
| `disclosure.css` | `tabs`, `accordion` |
| `content.css` | `steps`/`step`, `stat`, `chip`, `media-stage` |

## Naming
| Kind | Pattern | Example |
|---|---|---|
| Layout | `l-{name}` | `l-grid`, `l-span-6` |
| Component | `block`, `block__element`, `block--modifier` | `card__title`, `btn--primary` |
| Section | `section`, `section__element` | `hero__media` |
| Utility | `u-{name}` | `u-visually-hidden` |
| State | `is-{state}` or ARIA attributes | `is-open`, `[aria-selected='true']` |
| JS hook | `data-js="{name}"` | never styled |

Rules: no IDs in CSS · no `!important` · one class (+ one attribute/pseudo-class) max · components never set outer margins (layout primitives handle spacing) · JavaScript toggles classes/attributes, never styles.

## Tokens: how to choose
- **Colour** → a `--color-*` role. Never a hex value. Never a primitive like `--blue-600`.
- **Spacing** → `--space-1…12` (4-pt scale) or a `--gap-*` alias.
- **Component sizes** → `--control-h-*`, `--icon-*`, `--tap-target` … (add a token to `semantic.css` if missing).
- **Light content on a dark panel** (white button, chip, form card) → `--color-fixed-*` tokens, which are not re-mapped.

## Dark context
`.on-dark` (and every `.l-panel`) re-maps text, link, border, icon, tint and focus-ring roles to their inverse values. Components inside adapt automatically. Buttons change fill too, so they also need `btn--on-dark`.

## RTL rules
1. Direction comes from `<html dir>`, language from `<html lang>`.
2. Use **logical properties only**: `margin-inline-start`, `padding-inline`, `inset-inline-end`, `border-block-end`, `text-align: start`. `npm run check` rejects `left`/`right`.
3. Directional icons get `.icon--dir` (mirrored with `scale`, so `translate` stays free for hover nudges).
4. Directional movement multiplies by `--dir` (`1` LTR, `−1` RTL): `translate: calc(var(--nudge-distance) * var(--dir)) 0`.
5. Phone numbers / emails inside Arabic: wrap in `.u-ltr` (or `dir="ltr"` on inputs).

## Breakpoints (mobile-first)
`@media (min-width: 480px | 768px | 1024px | 1280px)` only. No `max-width` queries.

## Adding a component
1. Check the inventory (`docs/component-inventory.md`) — reuse before you add.
2. Create `components/{name}.css` inside `@layer components { … }` and import it in `main.css`.
3. Use semantic tokens only; add any missing token to `semantic.css` first.
4. Add every variant and state to `src/styleguide/index.html`; check LTR + RTL and 375 / 768 / 1024 / 1440.
5. Run `npm run check`.

## Do / don't
| Do | Don't |
|---|---|
| `padding-inline: var(--space-4)` | `padding-left: 16px` |
| `color: var(--color-text-secondary)` | `color: #3d4f45` / `var(--ink-700)` |
| `@media (min-width: 768px)` | `@media (max-width: 767px)` |
| `text-align: start` | `text-align: left` / `justify` |
| `.card__title` | `.cards .card h3` |
