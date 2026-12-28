// Entry module. Loads a behaviour only when its hook exists on the page.
// Behaviour modules toggle classes / ARIA attributes; all visuals live in CSS.

const modules = [
  ['[data-js="header"]', () => import('./header.js')],
  ['[data-js="menu-button"]', () => import('./drawer.js')],
  ['[data-js="hero"]', () => import('./hero.js')],
  ['[data-js="tabs"]', () => import('./tabs.js')],
  ['[data-js="demo-form"]', () => import('./demo-form.js')],
  ['[data-js="player"]', () => import('./player.js')],
  ['[data-reveal], [data-count-to]', () => import('./reveal.js')],
];

for (const [selector, load] of modules) {
  if (document.querySelector(selector)) {
    load()
      .then((mod) => mod.init())
      .catch((err) => console.error(`Failed to start ${selector}`, err));
  }
}
