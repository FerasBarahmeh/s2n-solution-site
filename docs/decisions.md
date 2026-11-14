# Decisions Log

Plan = `LandingPage-Implementation-Plan.md`. When the plan and the PDF disagree, the plan wins unless the owner decides otherwise.

| # | Date | Decision | Reason |
|---|---|---|---|
| 1 | 2026-11-11 | Owner approved SD1–SD8: Node build-time templates; separate `/` and `/ar/` pages; Node.js server in production; git in `B360/`; self-hosted fonts; Node-capable host (to choose); logo shadow removed in copies; no automated tests | Sprint 00 overview |
| 2 | 2026-11-11 | **Input borders use `--color-border-input` (#8A9690) instead of the plan's #C9D4CD.** | #C9D4CD on white is ≈ 1.5 : 1, below the 3 : 1 WCAG 1.4.11 minimum for form-field boundaries. #8A9690 gives ≈ 3.1 : 1. |
| 3 | 2026-11-11 | **Dark variants come from context.** Any element inside `.on-dark` / `.l-panel` (or with `.on-dark` itself) gets inverse text, link, border, icon, tint and focus-ring roles. Only buttons keep an explicit `btn--on-dark` modifier, because their fill changes. | One rule instead of a `--on-dark` modifier on every component; nothing to forget when composing sections. |
| 4 | 2026-11-11 | **Spacing scale is a semantic token.** Primitives are named by pixel value (`--spacing-16`); components use `--space-4`. | Components must use semantic tokens only; the 4-pt scale is the spacing API. |
| 5 | 2026-11-11 | **Fixed light-surface tokens** (`--color-fixed-*`) for elements that stay white on dark panels (white button, notification chip, form card). | Prevents the dark context from turning text white on a white surface. |
| 6 | 2026-11-11 | Component CSS grouped by family (`lists.css`, `navigation.css`, `form.css`, `disclosure.css`, `content.css`) instead of one file per component. | Fewer HTTP requests in development; related components evolve together. The build concatenates everything anyway. |
| 7 | 2026-11-11 | Standalone text links get a 44 px minimum height (`--tap-target`). | Meets the plan's 44 × 44 target rule; inline links inside paragraphs are exempt (WCAG 2.5.8). |
| 8 | 2026-11-11 | `:lang(en)` repeats the English font tokens. | An English block inside an Arabic page (or the reverse) would otherwise inherit the parent's fonts. |
| 9 | 2026-11-11 | Icons in Sprint 01 come from a hand-made sprite of Lucide shapes (`src/icons/sprite.svg`). | Enough for the styleguide; the full verified Lucide set is added in Sprint 03. |
| 10 | 2026-11-11 | Fonts self-hosted from Fontsource (owner approved the download). A separate `Montserrat Alternates Fallback` face is used for display headings. | Alternates 600 runs ~6 % wider than Montserrat; one shared fallback could not stay within 3 % for both. |
| 11 | 2026-11-11 | Asset originals are copied (never renamed or moved) into `src/assets/` with descriptive names; crops and trims are declared in the manifest and applied only to generated derivatives. | Originals stay untouched; copies stay byte-identical and verifiable by hash. |
| 12 | 2026-11-11 | Bracelet image extracted once from `Frame 1.pdf` with its transparency mask, using a PDF tool outside the project. | The only source of the product photo; no PDF library added to the project. |
| 13 | 2026-11-11 | Image derivatives are generated into `.cache/img/` (git-ignored) and served in development at `/_img/`. | Reproducible from sources; keeps the repository small. |
| 14 | 2026-11-11 | **Lazy loading is mandatory** (owner request): project skill `image-lazy-loading` + `img-loading` check rule. Only the hero image is eager. | Performance (LCP/bandwidth) and consistency for every future change. |
| 15 | 2026-11-11 | Hashed **folders** (`/assets/js-<hash>/`, `fonts-<hash>/`, `img-<hash>/`) instead of hashed file names for JS, fonts and images. | ES-module imports between JS files keep working without rewriting; still cache-busting and immutable. |
| 16 | 2026-11-11 | Section links are page-aware (`anchorBase`): `#id` on the home page, `/#id` on other pages. | 404 page links would otherwise point to missing ids. |
| 17 | 2026-11-11 | Development builds go to `.cache/dev-public/`; `public/` is production only. | `npm run dev` and `npm run build`/`check` can run at the same time. |
| 18 | 2026-11-11 | Strict CSP in production only; development omits it (live-reload script, styleguide inline styles). | Security without blocking development tooling. |
| 19 | 2026-11-11 | Favicon derived from the green "B" of the logo (interim). | No designer-supplied mark yet; awaiting approval. |

## Open
- Arabic copy is a developer draft (`_draft: true`) until the professional translation (D4).
