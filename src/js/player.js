// Project video player (project pages).
// Lazy by design: the poster is a plain link (works without JavaScript) and no video
// is requested until the visitor presses play. YouTube uses the privacy-enhanced
// youtube-nocookie domain; MP4 files stream with preload="none" until then.

const YT_ID = /^[\w-]{6,20}$/;

function mediaFor({ youtube, src, title }) {
  if (youtube && YT_ID.test(youtube)) {
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
    iframe.title = title || '';
    iframe.loading = 'lazy';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    return iframe;
  }
  if (src) {
    const video = document.createElement('video');
    video.src = src;
    video.controls = true;
    video.autoplay = true;
    video.playsInline = true;
    video.preload = 'none';
    video.setAttribute('aria-label', title || '');
    return video;
  }
  return null;
}

function setup(player) {
  const screen = player.querySelector('.player__screen');
  const start = player.querySelector('[data-js="player-start"]');
  const items = [...player.querySelectorAll('[data-js="player-item"]')];
  const nums = player.querySelectorAll('[data-js="player-num"]');
  const titleEl = player.querySelector('[data-js="player-title"]');

  const play = (data) => {
    const media = mediaFor(data);
    if (!media) return false;
    media.className = 'player__media';
    screen.querySelector('.player__media')?.remove();
    screen.append(media);
    screen.classList.add('is-playing');
    media.focus();
    return true;
  };

  start?.addEventListener('click', (event) => {
    const active = items.find((b) => b.getAttribute('aria-pressed') === 'true');
    if (play((active ?? start).dataset)) event.preventDefault();
  });

  for (const button of items) {
    button.addEventListener('click', () => {
      for (const b of items) b.setAttribute('aria-pressed', String(b === button));
      for (const n of nums) n.textContent = button.dataset.number;
      if (titleEl) titleEl.textContent = button.dataset.title;
      play(button.dataset);
      screen.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }
}

export function init() {
  document.querySelectorAll('[data-js="player"]').forEach(setup);
}
