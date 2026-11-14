# Fonts (self-hosted, SIL Open Font License)

Expected files — referenced by `src/styles/base/fonts.css`:

| File | Family | Weights | Subset |
|---|---|---|---|
| `montserrat-latin-variable.woff2` | Montserrat | 400–700 (variable) | Latin |
| `montserrat-alternates-latin-600.woff2` | Montserrat Alternates | 600 | Latin |
| `cairo-arabic-variable.woff2` | Cairo | 400–700 (variable) | Arabic |
| `cairo-latin-variable.woff2` | Cairo | 400–700 (variable) | Latin |

Licences: `OFL-Montserrat.txt`, `OFL-Montserrat-Alternates.txt`, `OFL-Cairo.txt`.

Source: Fontsource packages (`@fontsource-variable/montserrat@5`, `@fontsource/montserrat-alternates@5`, `@fontsource-variable/cairo@5`) via jsDelivr, downloaded 2026-11-11. Payload: English 60 KB (Montserrat + Alternates), Arabic 65 KB (Cairo Arabic + Latin).

Fallbacks while fonts load (`fonts.css`), measured against the real fonts in Chromium on Windows:

| Fallback | Based on | size-adjust | Width difference |
|---|---|---|---|
| Montserrat Fallback | Arial | 111 % | −0.1 % (body) |
| Montserrat Alternates Fallback | Arial | 119.5 % | −0.1 % (H1) |
| Cairo Fallback | Tahoma | 104 % | −2.2 % (H1) / +1.9 % (body) |
