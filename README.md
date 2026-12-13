# S2N Solution Landing Page

HTML, CSS, vanilla JavaScript and Node.js. No frontend framework.

## Requirements
Node.js 20 or newer.

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | Development: rebuild on change + live reload → http://localhost:5173/ · `/ar/` · `/styleguide/` |
| `npm run build` | Production build into `public/` (hashed assets, pre-compressed) |
| `npm start` | Production Node server for `public/` → http://localhost:3000/ (reads `.env`) |
| `npm run check` | Static rules: tokens, logical properties, breakpoints, assets, lazy images |
| `npm run release` | Release checks (blocks drafts, placeholders, missing URLs, unapproved images) + production build |
| `npm run smoke -- <url>` | Post-deployment smoke test (pages, headers, 404, sitemap, API validation) |
| `npm run og` | Regenerate the social-sharing images (`src/assets/brand/og-*.png`) |
| `npm run assets:import` | Copy originals from `brand/` (S2N brand kit) into `src/assets/` under descriptive names (`--dry-run` to preview) |
| `npm run assets:build` | Generate AVIF/WebP image sizes into `.cache/img/` (`--force` to rebuild) |

First time: `npm install`, then `npm run assets:build`.

Production: see `docs/deployment.md`. What is still needed before going live: `docs/release-checklist.md`.

## Images
Read `.claude/skills/image-lazy-loading/SKILL.md`: images are referenced by asset id and lazy-loaded by default.

## Structure
```
server/     Node.js server (node:http): static files, security headers, compression, 404, /api/health
src/        Site source: views (templates), locales, content, styles, js, icons, fonts, assets
scripts/    Node tooling: dev server, check, build (not deployed)
public/     Build output (git-ignored)
docs/       Inventory, decisions, sprint validation notes
```

Read `src/styles/README.md` before writing CSS.

## Source assets
Originals live in `brand/` (the S2N brand kit v1.0) and are never modified. They are copied into `src/assets/` under descriptive names.
