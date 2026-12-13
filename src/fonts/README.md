# Fonts (self-hosted, SIL Open Font License)

S2N type system (brand kit v1.0): **Sora** for display headings, **IBM Plex Sans** for text,
**IBM Plex Sans Arabic** for Arabic. Expected files — referenced by `src/styles/base/fonts.css`:

| File | Family | Weights | Subset |
|---|---|---|---|
| `sora-latin-variable.woff2` | Sora | 100–800 (variable) | Latin |
| `ibm-plex-sans-latin-variable.woff2` | IBM Plex Sans | 100–700 (variable) | Latin |
| `ibm-plex-sans-arabic-400.woff2` | IBM Plex Sans Arabic | 400 | Arabic |
| `ibm-plex-sans-arabic-600.woff2` | IBM Plex Sans Arabic | 600 | Arabic |
| `ibm-plex-sans-arabic-700.woff2` | IBM Plex Sans Arabic | 700 | Arabic |

Licences: `OFL-Sora.txt`, `OFL-IBM-Plex.txt`, `OFL-IBM-Plex-Sans-Arabic.txt`.

Source: Fontsource packages via jsDelivr (`@fontsource-variable/sora@5`, `@fontsource-variable/ibm-plex-sans@5`, `@fontsource/ibm-plex-sans-arabic@5`), downloaded 2026-11-14. Payload: English 79 KB (Sora + Plex Sans), Arabic up to 133 KB (three weights).

Fallbacks while fonts load (`fonts.css`), measured against the real fonts in Chromium on Windows:

| Fallback | Based on | size-adjust | Width difference |
|---|---|---|---|
| IBM Plex Sans Fallback | Arial | 101.7 % | 0.0 % (body) |
| Sora Fallback | Arial | 115.5 % | 0.0 % (H1, 600) |
| IBM Plex Sans Arabic Fallback | Tahoma | 89 % | +3.2 % (body) / −3.1 % (H1, 700) |
