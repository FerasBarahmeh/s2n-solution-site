// Mobile drawer: open/close, focus trap, Esc, scroll lock, close on link click.
// Without JS the menu icon is a link to the footer navigation; this module swaps
// it for the real button. Visual states live in CSS (.is-open).

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';
const desktop = window.matchMedia('(min-width: 1024px)');

export function init() {
  const button = document.querySelector('[data-js="menu-button"]');
  const fallback = document.querySelector('[data-js="menu-link"]');
  const drawer = document.querySelector('[data-js="drawer"]');
  const overlay = document.querySelector('[data-js="drawer-overlay"]');
  const closeBtn = drawer?.querySelector('[data-js="drawer-close"]');
  if (!button || !drawer || !overlay || !closeBtn) return;

  button.hidden = false;
  if (fallback) fallback.hidden = true;

  let isOpen = false;
  let hideTimer;

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function open() {
    if (isOpen) return;
    isOpen = true;
    clearTimeout(hideTimer);
    drawer.hidden = false;
    overlay.hidden = false;
    // Force a style flush so the slide-in transition starts from the closed state,
    // then open immediately (the drawer must be visible before it can take focus).
    void drawer.offsetWidth;
    drawer.classList.add('is-open');
    overlay.classList.add('is-open');
    button.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('is-scroll-locked');
    closeBtn.focus();
    document.addEventListener('keydown', onKeydown);
  }

  function close({ restoreFocus = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    drawer.classList.remove('is-open');
    overlay.classList.remove('is-open');
    button.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('is-scroll-locked');
    document.removeEventListener('keydown', onKeydown);
    hideTimer = setTimeout(
      () => {
        drawer.hidden = true;
        overlay.hidden = true;
      },
      reducedMotion() ? 0 : 300,
    );
    if (restoreFocus) button.focus();
  }

  function onKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    // Keep focus inside the drawer.
    const items = [...drawer.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  button.addEventListener('click', open);
  closeBtn.addEventListener('click', () => close());
  overlay.addEventListener('click', () => close());
  // Following a link closes the drawer; focus goes to the link target, not the button.
  drawer.addEventListener('click', (event) => {
    if (event.target.closest('a[href]')) close({ restoreFocus: false });
  });
  // Switching to the desktop layout closes it.
  desktop.addEventListener('change', (event) => {
    if (event.matches) close({ restoreFocus: false });
  });
}
