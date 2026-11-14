// Header: shrink state after scrolling, scroll-spy for nav links,
// and keep the current #section when switching language.

const SCROLL_THRESHOLD = 16;

export function init() {
  const header = document.querySelector('[data-js="header"]');
  if (!header) return;

  // 1. Shrink after scrolling (CSS handles height, background and shadow).
  let ticking = false;
  const update = () => {
    header.classList.toggle('is-scrolled', window.scrollY > SCROLL_THRESHOLD);
    ticking = false;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  update();

  // 2. Scroll-spy: mark the link of the section in the middle of the viewport.
  const links = [...document.querySelectorAll('[data-js-nav-link]')];
  const sections = [...new Set(links.map((a) => a.hash))]
    .map((hash) => document.getElementById(hash.slice(1)))
    .filter(Boolean);

  if (sections.length && 'IntersectionObserver' in window) {
    const setCurrent = (id) => {
      for (const link of links) {
        if (link.hash === `#${id}`) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    for (const section of sections) observer.observe(section);
  }

  // 3. Language switch keeps the current section (/#solutions → /ar/#solutions).
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-js-lang]');
    if (link && location.hash && !link.hash) link.hash = location.hash;
  });
}
