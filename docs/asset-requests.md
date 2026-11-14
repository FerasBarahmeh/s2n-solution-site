# Asset Requests (for the B360 owner / designer)

Each item maps to an id in `src/assets/assets.json`. When a file arrives: put the original in `NewBrand/Assets`, update the manifest entry (`source`, `sha256`, `status: "active"`), run `npm run assets:import && npm run assets:build`.

| # | Asset id | What is needed | Why | Priority |
|---|---|---|---|---|
| 1 | `product-console` | Screenshot of the B360 Console **admin dashboard**, ≥ 1280 px wide (PNG, transparent or plain background) | No source exists; the PDF reused the attendance kiosk image | **High** — Solutions tab shows a placeholder |
| 2 | `product-parents` | Parents App screens, ≥ 1280 px wide | Current file is 482 px wide → blurry on retina screens | High |
| 3 | `product-teachers` | Teachers App screens, ≥ 1280 px wide | Current file is 492 px wide | High |
| 4 | `product-bracelet` | Original bracelet product photo (transparent PNG, ≥ 1000 px) | Current file was extracted from the PDF | Medium |
| 5 | `hero-boy` | Hero character at ≥ 1120 px wide (currently 817 px after trimming) | Sharper 2x image on retina desktops | Medium |
| 6 | `cta-kids` | Two-kids character at ≥ 840 px wide (currently 667 px after cropping) | Sharper 2x image | Low |
| 7 | `product-aicam` | AI camera image ≥ 1280 px wide (currently 787 px) | Sharper 2x image | Low |
| 8 | `product-bus` | Real bus-tracking screenshot (if bus tracking is confirmed — D3) | Current image is a 3D illustration, not the product | Medium (if D3 = yes) |
| 9 | favicon | Square "B" mark as SVG | Favicon and app icon | Medium |
| 10 | OG image | Approval of the generated social-sharing image (Sprint 10) | Link previews | Low |
