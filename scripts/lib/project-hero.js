// View model of the project page hero: turns a project from content/projects.json into what
// partials/project-hero.html prints. All project-specific values live in the JSON.

const DEFAULT_THEME = 'default';

/** Splits "AssetFlow" + "Flow" into its plain and its coloured part. */
function splitName(name, accent) {
  if (!accent || !name.endsWith(accent)) return { nameStart: name, nameAccent: null };
  return { nameStart: name.slice(0, -accent.length), nameAccent: accent };
}

/** Actions that need a video are left out until there is one; the first remaining action is the main button. */
function resolveActions(actions, { hasVideo, homePath }) {
  return actions
    .filter((action) => !action.needsVideo || hasVideo)
    .map(({ labelKey, href, icon = null }, i) => ({
      labelKey,
      href: href.startsWith('/#') ? `${homePath}${href.slice(1)}` : href,
      iconStart: icon,
      arrow: !icon,
      primary: i === 0,
    }));
}

export function projectHero(project, { defaultActions, hasVideo, homePath }) {
  const hero = project.hero ?? {};
  return {
    theme: hero.theme ?? DEFAULT_THEME,
    ...splitName(project.name, hero.nameAccent),
    highlights: hero.highlights ?? [],
    actions: resolveActions(hero.actions ?? defaultActions, { hasVideo, homePath }),
  };
}
