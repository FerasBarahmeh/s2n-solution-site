# Component Inventory

Source: implementation plan §2–§3 and `Frame 1.pdf`. "Sprint 01 (CSS)" = styled in the design system and shown in the styleguide. "Sprint NN" = built with that section.

| Component | Variants | States | Used in | Built |
|---|---|---|---|---|
| `btn` | primary, secondary, ghost, text · on-dark · md, lg · block, block-mobile | hover, active, focus-visible, disabled, aria-disabled, aria-busy | Header, Hero, How it works, Final CTA, Drawer, Form | Sprint 01 (CSS) |
| `badge` | default, dot, plain · dark via context | — | Hero, all section headers, Solutions (audience) | Sprint 01 (CSS) |
| `icon` | sm 16, md 20, lg 24 · dir (mirrors in RTL) | — | Everywhere | Sprint 01 (CSS) · full icon set Sprint 03 |
| `icon-tile` | default · dark via context | — | Challenges, Security | Sprint 01 (CSS) |
| `card` | default, interactive, elevated, fill | hover/focus (interactive) | Challenges, Security, Results (testimonial), Final CTA (form card) | Sprint 01 (CSS) |
| `section-header` | default · dark via context | — | All sections | Sprint 01 (CSS) |
| `feature-list` | default · dark via context | — | Solutions panels | Sprint 01 (CSS) |
| `link` | arrow · dark via context | hover, focus-visible | Solutions, Security, Challenges (O5) | Sprint 01 (CSS) |
| `logo` | sm, md, lg · colour/white file | — | Header, Drawer, Footer | Sprint 01 (CSS) · files Sprint 02 |
| `nav` | horizontal, vertical | hover, current, focus | Header, Drawer, Footer | Sprint 01 (CSS) · behaviour Sprint 03 |
| `lang-switch` | default · dark via context | current, hover, focus | Header, Drawer, Footer | Sprint 01 (CSS) · links Sprint 03 |
| `drawer` + `drawer-overlay` | — | open, closed | Header (mobile) | Sprint 01 (CSS) · behaviour Sprint 03 |
| `icon-btn` | — | hover, focus | Header menu/close | Sprint 01 (CSS) |
| `form`, `field`, `field__select` | input, select, textarea · form__row | hover, focus, invalid, disabled | Final CTA form | Sprint 01 (CSS) · behaviour Sprint 07 |
| `choice-chip` | — | hover, checked, focus, disabled | Final CTA form ("Interested in") | Sprint 01 (CSS) |
| `alert` | success, warning, error, info | — | Form states | Sprint 01 (CSS) |
| `tabs` | vertical list, scrolling chips | selected, hover, focus-visible | Solutions | Sprint 01 (CSS) · behaviour Sprint 05 |
| `accordion` | — | open, hover, focus-visible | FAQ | Sprint 01 (CSS) · content Sprint 08 |
| `steps` / `step` | timeline (< md), 2×2 (md), row with connectors (≥ lg) | — | How it works | Sprint 01 (CSS) |
| `stat` | — | — | Results | Sprint 01 (CSS) · content Sprint 08 |
| `chip` | — | — | Hero | Sprint 01 (CSS) · motion Sprint 09 |
| `media-stage` | 16:10, 4:3, placeholder | — | Solutions | Sprint 01 (CSS) · images Sprint 02/05 |
| `l-panel` | overflow, clip | — | Hero, How it works, Final CTA | Sprint 01 (CSS) |
| `l-container`, `l-section`, `l-grid`, `l-stack`, `l-cluster`, `l-split` | see `src/styles/README.md` | — | All sections | Sprint 01 (CSS) |
| Header (section) | sticky, scrolled | — | Page | Sprint 03 |
| Hero composition | — | — | Hero | Sprint 04 |
| Proof logo row | — | — | Proof strip | Sprint 08 |
| Contact list | — | — | Final CTA, Footer | Sprint 03 / 07 |
| Footer columns, bottom bar | — | — | Footer | Sprint 03 |
