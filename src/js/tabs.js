// Solutions tabs — WAI-ARIA Tabs pattern (automatic activation).
// - Vertical tab list from 1024 px, horizontal scrolling chips below (aria-orientation follows).
// - Arrow keys are direction-aware: Left/Right are swapped in RTL. Home/End jump.
// - Deep links: #solutions/<id> or ?tab=<id> select a tab; selecting updates the URL hash.
// - Progressive enhancement: without JS every panel is visible and the tab list stays hidden.
// JS only toggles attributes (hidden, aria-selected, tabindex, aria-orientation) and classes.

const desktop = window.matchMedia('(min-width: 1024px)');

/**
 * Next tab index for a key press, or null if the key is not handled.
 * @param {number} current
 * @param {string} key  KeyboardEvent.key
 * @param {{ orientation: 'vertical' | 'horizontal', dir: 'ltr' | 'rtl', count: number }} options
 */
export function nextIndex(current, key, { orientation, dir, count }) {
  if (count < 1) return null;
  const forward = orientation === 'vertical' ? 'ArrowDown' : dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const backward = orientation === 'vertical' ? 'ArrowUp' : dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  switch (key) {
    case forward:
      return (current + 1) % count;
    case backward:
      return (current - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

/** Read a tab id from the URL: #solutions/<id> or ?tab=<id>. */
function tabFromUrl() {
  const hash = location.hash.match(/^#solutions\/([\w-]+)$/);
  if (hash) return hash[1];
  return new URLSearchParams(location.search).get('tab');
}

function setupTabs(root) {
  const tablist = root.querySelector('[role="tablist"]');
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
  if (!tablist || !tabs.length || panels.some((p) => !p)) return;

  const section = root.closest('section');
  let current = -1;

  function applyOrientation() {
    const vertical = desktop.matches;
    tablist.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
    tablist.classList.toggle('tabs__list--vertical', vertical);
    tablist.classList.toggle('tabs__list--scroll', !vertical);
  }

  function select(index, { focus = false, updateUrl = false } = {}) {
    if (index === current || index < 0 || index >= tabs.length) {
      if (focus) tabs[index]?.focus();
      return;
    }
    current = index;
    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[i].hidden = !active;
    });
    const tab = tabs[index];
    if (focus) tab.focus({ preventScroll: true });
    // Keep the selected chip visible in the horizontal list without scrolling the page.
    if (!desktop.matches) tab.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (updateUrl) history.replaceState(null, '', `#solutions/${tab.dataset.tab}`);
  }

  const indexOf = (id) => tabs.findIndex((t) => t.dataset.tab === id);

  // Enhance: show the tab list, hide inactive panels.
  applyOrientation();
  tablist.hidden = false;
  root.classList.add('is-enhanced');
  const fromUrl = indexOf(tabFromUrl());
  select(fromUrl >= 0 ? fromUrl : Math.max(0, indexOf(root.dataset.defaultTab)));
  if (fromUrl >= 0 && section) section.scrollIntoView();

  tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i, { focus: true, updateUrl: true })));

  tablist.addEventListener('keydown', (event) => {
    const next = nextIndex(current, event.key, {
      orientation: tablist.getAttribute('aria-orientation'),
      dir: getComputedStyle(tablist).direction,
      count: tabs.length,
    });
    if (next === null) return;
    event.preventDefault();
    select(next, { focus: true, updateUrl: true });
  });

  desktop.addEventListener('change', applyOrientation);

  // Links such as "See the solution" (#solutions/<id>) select the tab.
  window.addEventListener('hashchange', () => {
    const index = indexOf(tabFromUrl());
    if (index >= 0) {
      select(index);
      section?.scrollIntoView();
    }
  });
}

export function init() {
  document.querySelectorAll('[data-js="tabs"]').forEach(setupTabs);
}
