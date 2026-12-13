---
name: image-lazy-loading
description: Rules for adding or changing any image, picture, iframe or background image in the S2N Solution landing page. Use whenever markup, templates, CSS or JS in this project adds or edits an <img>, <picture>, <iframe>, {{picture}} tag, asset id or image-based background — images must be lazy-loaded by default, with only the single LCP image loaded eagerly.
---

# Image lazy loading (S2N)

Every image on the S2N page is **lazy-loaded by default**. Only the one image that is the Largest Contentful Paint (the hero character) loads eagerly. `npm run check` enforces this (rule `img-loading`).

## Rules

1. **Use the picture helper, never a hand-written `<img>` for content images.**
   - Templates: `{{picture "asset-id" sizes="…"}}` (Sprint 03+).
   - Node code: `pictureHtml(assets, id, { sizes, alt })` from `scripts/lib/assets.js`.
   - The helper outputs AVIF + WebP `srcset`, explicit `width`/`height`, `loading="lazy"` and `decoding="async"` automatically.
2. **Lazy is the default. Do not pass `eager`** unless the image is the LCP element above the fold.
   - The only eager image on the page is `hero-boy` (`{{picture "hero-boy" … eager}}`), which also gets `fetchpriority="high"` and is preloaded in `<head>`.
   - Never mark more than one image eager. Never lazy-load the LCP image (it delays LCP).
3. **Every `<img>` must declare `loading`.**
   - `loading="lazy"` — everything below the fold, plus anything in drawers, tabs, accordions or hidden panels.
   - `loading="eager"` is allowed only with `fetchpriority="high"` (the LCP image) or `data-above-fold` (small above-the-fold images such as the header logo SVG).
4. **Always give dimensions** (`width` + `height`, or a CSS `aspect-ratio` on the container) so lazy images reserve their space and cause no layout shift (CLS < 0.05).
5. **Always provide `sizes`** that match the rendered layout width (e.g. `(min-width: 1024px) 560px, 80vw`) so the browser picks the smallest suitable file.
6. **Hidden content stays lazy.** Images inside non-selected tabs, closed accordions or the mobile drawer must be lazy; the browser fetches them only when they become visible.
   - **Images hidden at some screen sizes** (e.g. a desktop-only character inside `.u-hide-below-lg`): Chrome still downloads lazy images inside `display: none`. Add `media="…"` to the tag — `{{picture "steps-boy" sizes="220px" media="(min-width: 1024px)"}}` — so the image sources apply only where it is visible and other screens get a 1×1 inline placeholder (no request).
7. **Iframes** (maps, videos) use `loading="lazy"` too, plus a `title`.
8. **No content images as CSS backgrounds.** Backgrounds cannot be lazy-loaded natively or carry alt text. Decorative gradients and token-based effects are fine.
9. **Alt text:** decorative images (characters, shapes) get `alt=""`; product images get alt text from the locale files via the manifest's `altKey`.
10. **Reference assets by id** from `src/assets/assets.json`, never by file path or hash name.

## Checklist before committing
- [ ] Image added through the helper / `{{picture}}` with an asset id
- [ ] `sizes` matches the layout
- [ ] `loading="lazy"` unless it is the single LCP image
- [ ] Width/height or aspect-ratio present
- [ ] `npm run check` passes (includes `img-loading`)
- [ ] Lighthouse: no "Defer offscreen images" warning, LCP image not lazy

## Examples

```html
<!-- Hero (the only eager image) -->
{{picture "hero-boy" sizes="(min-width: 1024px) 560px, (min-width: 768px) 420px, 300px" eager}}

<!-- Everything else -->
{{picture "product-pay" sizes="(min-width: 1024px) 640px, 90vw"}}

<!-- Small above-the-fold SVG -->
<img src="/assets/brand/logo-s2n-color.svg" alt="S2N Solution" width="132" height="29" loading="eager" data-above-fold>
```
