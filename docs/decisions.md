# Decisions Log — P2G Solution (formerly S2N Solution)

This site started as a copy of the B360 landing page code (baseline commit). The B360 log is kept in
`../app/docs/decisions.md`; the architecture decisions there (tokens, logical properties, lazy loading,
build-time templates, Node server) still apply here.

| # | Date | Decision | Reason |
|---|---|---|---|
| 1 | 2026-11-14 | **Rebrand by tokens.** S2N colours, radii and fonts replace the B360 primitives; components keep using the same semantic roles. Primary = Blue `#2457E6`, deep brand / panels = Navy `#0B1F3A`, accent = Teal `#0E9AA7` (decoration only; `#0B7F86` for small text). | One change point; every component follows. |
| 2 | 2026-11-14 | **Input borders use `#8593A8`** (3.1 : 1 on white) instead of S2N Line `#D5DDEA`. | WCAG 1.4.11 needs 3 : 1 for form-field boundaries. |
| 3 | 2026-11-14 | **The brand meaning is the page's backbone.** S2N reads "S to N", like A to Z; slogan "From idea to solution." The logo's own symbol (S, the 2 with a Blue idea dot and a Teal solution dot, N) is drawn inline in the hero, and the Blue → Teal route reappears in the meaning section, the process track, service cards and the form's "what happens next" list. | The name explains the end-to-end offer; reusing the mark makes the idea visual rather than only textual. |
| 4 | 2026-11-14 | New **"What S2N means"** section replaces the B360 character illustrations: S (the idea), 2 (every step between: analysis, architecture, development, testing, deployment), N (the complete, working solution). | Requested by S2N. |
| 5 | 2026-11-14 | Services shown as four cards (not tabs); products **AssetFlow** and **Hesbatuk** get their own "Our work" section with decorative mock interfaces built from tokens. | No product screenshots exist yet; mocks are marked decorative and can be swapped for real images through `assets.json`. |
| 6 | 2026-11-14 | Demo form becomes **"Start a project"**: `school` → `company`, `students` → `stage` (idea / requirements / replace / extend), roles and interests follow S2N's services. | B360 fields did not fit a software company. |
| 7 | 2026-11-14 | Asset originals are the S2N brand kit in `brand/` (was `../Assets`). | The kit is the source of truth for logos and tokens. |
| 8 | 2026-11-14 | The route mark's draw-in animation leaves no dashes at rest (fill-mode backwards). | A renderer that mis-scales `pathLength` could otherwise leave the mark half drawn. |
| 9 | 2026-11-14 | Fonts self-hosted from Fontsource (owner approved the download): Sora variable, IBM Plex Sans variable, IBM Plex Sans Arabic 400/600/700. Fallbacks re-tuned against them. | Brand type system; no third-party font requests at runtime. |
| 10 | 2026-12-27 | **Rename to P2G Solution.** Same colours, type and layout; the logo keeps the 2 with its Blue and Teal dots and redraws S and N as P and G in the same stroke. P is the problem, G the finished program, the 2 every step between; the slogan stays. Entries above use the old name. The s2nsolution.com domain, mailbox, social links and the `s2n-site` Worker name are unchanged until a new domain is chosen. | Requested by the owner: P2G comes from "programming", we provide programs that solve your problem. |

## Open
- Contact email, phone, social handles, domain and privacy policy URL: to be supplied by S2N.
- Arabic copy is a developer draft (`_draft: true`) until reviewed by S2N.
- Real screenshots of AssetFlow and Hesbatuk, and links to them, if they are public.
- The SOLUTION wordmark in the logo SVG is live text; outline it to paths with a vector tool.
