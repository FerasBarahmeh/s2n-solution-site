// Hero film: "ProgramminG" is written on the building and becomes P2G.
// The page shows a still first; the film loads after the page and fades in over it. The still
// stays when motion is reduced, data saving is on, or the browser refuses to play.

const LARGE = '(min-width: 1024px)';
const REDUCED = '(prefers-reduced-motion: reduce)';

/** The whole film from memory: it loops without new requests and on servers without range support. */
async function loadFilm(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return URL.createObjectURL(await res.blob());
  } catch {
    return url;
  }
}

/** The thumbnails choose which project the card shows. Without JavaScript the first one stays. */
function initProjects(root) {
  const group = root.querySelector('[data-js="hero-switch"]');
  if (!group) return;
  const buttons = [...group.querySelectorAll('[data-project-target]')];
  const cards = [...root.querySelectorAll('[data-project]')];
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
      for (const card of cards) card.hidden = card.dataset.project !== button.dataset.projectTarget;
    });
  }
  group.hidden = false;
}

export function init() {
  const root = document.querySelector('[data-js="hero"]');
  if (root) initProjects(root);
  const video = root?.querySelector('[data-js="hero-video"]');
  const toggle = root?.querySelector('[data-js="hero-toggle"]');
  if (!video || !toggle) return;
  if (matchMedia(REDUCED).matches || navigator.connection?.saveData) return;

  const url = matchMedia(LARGE).matches ? video.dataset.srcLg : video.dataset.srcSm;
  let paused = false; // the visitor's choice; leaving the screen only pauses for a while
  let visible = true;

  const sync = () => {
    if (paused || !visible) video.pause();
    else video.play().catch(() => {}); // autoplay refused: the still stays
  };

  video.addEventListener('playing', () => {
    root.classList.add('is-playing');
    toggle.hidden = false;
  });
  // A policy that blocks in-memory media: play the file itself.
  video.addEventListener('error', () => {
    if (!video.src.startsWith('blob:')) return;
    video.src = url;
    sync();
  });
  toggle.addEventListener('click', () => {
    paused = !paused;
    root.classList.toggle('is-paused', paused);
    sync();
  });

  const start = async () => {
    video.src = await loadFilm(url);
    sync();
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(root);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
