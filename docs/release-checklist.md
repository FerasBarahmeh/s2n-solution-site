# Release Checklist (owner actions)

`npm run release` lists every open item automatically. Status on 2026-11-11: **10 blockers, all owner inputs** — the code is complete.

| # | Blocker (release rule) | What B360 provides | Where it goes |
|---|---|---|---|
| 1 | `release-privacy` | Privacy-policy URL (required: the site collects contact data and describes biometric/health features) | `src/content/site.json` → `privacyUrl` |
| 2 | `release-draft` | **Professional Arabic translation** of `src/locales/en.json` (D4) | replace `src/locales/ar.json`, set `"_meta": { "draft": false }` |
| 3 | `release-placeholder` | Console dashboard screenshot (asset request #1), **or** disable the Console tab | `../Assets` + `assets.json` (`product-console`), or `src/content/solutions.json` → `enabled: false` |
| 4 | `release-site-url` | Public https:// address | `.env` → `SITE_URL` |
| 5 | `release-assets` (×5) | Approve or replace interim assets: Parents App & Teachers App screenshots (low resolution), bus illustration (or disable Bus, D3), OG image, favicon | approve → add ids to `acceptedInterim` in `src/assets/assets.json`; replace → new originals + `npm run assets:import` |

## Decisions still open
- **D3** — bus tracking / student care: keep or remove (Bus tab, bus and health challenge cards, "bus tracking" in the hero text).
- **D6** — proof content (school logos ≥ 4, statistics, testimonial): optional; sections appear automatically when added to `src/content/proof.json`.
- **D7** — security statements (optional cards) and contact details (phone, WhatsApp, address, social links) in `src/content/site.json` / `security.json`.
- **O2** — FAQ answers (optional) in `src/content/faq.json`.
- Copy to confirm: "No commitment — we'll start with a conversation." and "We usually reply within one business day."

## Infrastructure (SD6)
- A Node-capable host (VPS + Nginx + systemd/PM2, or a Node platform) — see `docs/deployment.md`.
- SMTP mailbox for demo requests (host, port, user, password, sender, recipients).

## Manual QA still to run (needs a visible browser / devices)
- Lighthouse mobile on `/` and `/ar/` (target: Performance ≥ 90; Accessibility, Best Practices, SEO 100).
- axe DevTools scan; NVDA (Windows) and VoiceOver (iOS) pass of menu, tabs, form errors.
- Firefox, Safari (macOS + iOS), Samsung Internet.
- Watch the scroll animations once in a visible window.
