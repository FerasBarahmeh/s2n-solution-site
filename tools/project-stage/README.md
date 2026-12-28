# Project page heroes: pictures

- `render.mjs` puts real screenshots on devices, adds the reflection and writes `src/assets/projects/{id}/{id}-stage-{en,ar}.webp` (transparent, 1800x1100).
- `scenes.mjs` lists the devices of each project: laptop, phone or checkout screen.
- `city.mjs` makes the shared background `src/assets/images/hero-lake.webp` from `city-source.png` (the owner's picture) and `sky.webp`.

Needs `playwright` (the site itself does not). After a change run `npm run assets:build`.

## Add a project

1. Add a scene to `scenes.mjs` with real screenshots of the product and run `node tools/project-stage/render.mjs {id}`.
2. List the two pictures in `src/assets/assets.json`.
3. In `src/content/projects.json` set `stageImage` and `hero` (theme, nameAccent, highlights, optional actions).
4. For a new accent colour add `--color-project-{theme}` in `semantic.css` and a `.project-hero--{theme}` rule in `project-hero.css`. Without a theme the page uses teal.
