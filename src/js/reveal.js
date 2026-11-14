// Reveal on scroll + stat count-up. Runs only when the user allows motion.
// Content is visible by default: the hidden start state (CSS) applies only after this
// module adds .reveal-ready to <html>. Elements are revealed once, then unobserved.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** "40+" → { number: 40, prefix: '', suffix: '+', decimals: 0 }; null when not numeric. */
export function parseStat(text) {
  const m = String(text).trim().match(/^([^\d−-]*)([−-]?\d+(?:[.,]\d+)?)(.*)$/);
  if (!m) return null;
  const numeric = m[2].replace('−', '-').replace(',', '.');
  return { prefix: m[1], number: Number(numeric), suffix: m[3], decimals: (numeric.split('.')[1] ?? '').length };
}

function countUp(el, duration) {
  const stat = parseStat(el.dataset.countTo);
  if (!stat || !Number.isFinite(stat.number)) return;
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - (1 - t) ** 3;
    el.textContent = `${stat.prefix}${(stat.number * eased).toFixed(stat.decimals)}${stat.suffix}`;
    if (t < 1) requestAnimationFrame(step);
    else el.textContent = el.dataset.countTo; // exact final text
  };
  requestAnimationFrame(step);
}

export function init() {
  if (reduceMotion.matches || !('IntersectionObserver' in window)) return;

  const targets = document.querySelectorAll('[data-reveal]');
  const counters = document.querySelectorAll('[data-count-to]');
  if (!targets.length && !counters.length) return;

  document.documentElement.classList.add('reveal-ready');
  const countDuration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--duration-count')) * 1000 || 1200;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        if (el.dataset.countTo) countUp(el, countDuration);
        else el.classList.add('is-visible');
        observer.unobserve(el);
      }
    },
    { threshold: 0.15 },
  );

  targets.forEach((el) => observer.observe(el));
  counters.forEach((el) => observer.observe(el));
}
