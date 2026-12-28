// Arabic version of the hero film: the building stands on the left, the sign stays readable.
//
//   node tools/hero-film/mirror.mjs                 film (lg, sm) and still
//   node tools/hero-film/mirror.mjs --frames 9 12   test frames only (frame-<t>.png in the temp folder)
//
// The scene is flipped. What the film adds to the empty sign panel (film minus plate.png) is moved
// to the flipped panel with that panel's perspective and added to its empty wall.
// Needs ffmpeg on the PATH.

import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(HERE, '..', '..', 'src', 'assets');
const TMP = mkdtempSync(join(tmpdir(), 'hero-mirror-'));
const W = 1984;
const H = 992;
const FILM = join(ASSETS, 'video', 'hero-lg.mp4');
const PLATE = join(HERE, 'plate.png');

// Sign panel on the wall (the quad of film.py) and the same panel in the flipped scene.
const PANEL = [[1176, 356], [1457.5, 269], [1457.5, 438], [1176, 495]];
const FLIPPED = [[W - 1457.5, 269], [W - 1176, 356], [W - 1176, 495], [W - 1457.5, 438]];
const FROM = { x: 1150, y: 240, w: 340, h: 280 };
const TO = { x: W - FROM.x - FROM.w, y: FROM.y };

/** Projective transform that maps the four points a to b. */
function homography(a, b) {
  const m = a.flatMap(([x, y], i) => [
    [x, y, 1, 0, 0, 0, -b[i][0] * x, -b[i][0] * y, b[i][0]],
    [0, 0, 0, x, y, 1, -b[i][1] * x, -b[i][1] * y, b[i][1]],
  ]);
  for (let c = 0; c < 8; c++) {
    const p = m.slice(c).reduce((best, row, i) => (Math.abs(row[c]) > Math.abs(m[best][c]) ? c + i : best), c);
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const k = m[r][c] / m[c][c];
      for (let j = c; j < 9; j++) m[r][j] -= k * m[c][j];
    }
  }
  const h = m.map((row, i) => row[8] / row[i]);
  return ([x, y]) => {
    const d = h[6] * x + h[7] * y + 1;
    return [(h[0] * x + h[1] * y + h[2]) / d, (h[3] * x + h[4] * y + h[5]) / d];
  };
}

/** Soft mask of a polygon, in the coordinates of the cut-out. */
async function mask(name, points, origin, blur) {
  const at = points.map(([x, y]) => `${x - origin.x},${y - origin.y}`).join(' ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${FROM.w}" height="${FROM.h}"><rect width="100%" height="100%"/><polygon points="${at}" fill="#fff"/></svg>`;
  const file = join(TMP, name);
  await sharp(Buffer.from(svg)).blur(blur).removeAlpha().png().toFile(file);
  return file;
}

const signMask = await mask('sign.png', [[1180, 364], [1451, 280], [1451, 432], [1180, 486]], FROM, 1.5);
const wallMask = await mask('wall.png', [[532, 278], [803, 363], [803, 485], [532, 433]], TO, 1.2);

const toSource = homography(FLIPPED, PANEL);
const corners = [[0, 0], [FROM.w, 0], [0, FROM.h], [FROM.w, FROM.h]]
  .map(([x, y]) => toSource([x + TO.x, y + TO.y]))
  .map(([x, y], i) => `x${i}=${(x - FROM.x).toFixed(3)}:y${i}=${(y - FROM.y).toFixed(3)}`)
  .join(':');

const cut = `crop=${FROM.w}:${FROM.h}:${FROM.x}:${FROM.y}`;
const GRAPH = [
  '[0:v]format=gbrp,split=2[scene][film]',
  '[1:v]format=gbrp,split=2[p1][p2]',
  `[film]${cut}[f]`,
  `[p1]${cut}[p]`,
  '[f][p]blend=all_mode=subtract:shortest=1[light]',
  '[2:v]format=gbrp[ms]',
  '[light][ms]blend=all_mode=multiply:shortest=1[sign]',
  `[sign]perspective=${corners}:interpolation=cubic:sense=source[moved]`,
  `[p2]${cut},hflip[wall]`,
  '[wall][moved]blend=all_mode=addition:shortest=1[panel]',
  '[scene]hflip,split=2[s1][s2]',
  `[s1]crop=${FROM.w}:${FROM.h}:${TO.x}:${TO.y}[old]`,
  '[3:v]format=gbrp[mw]',
  '[old][panel][mw]maskedmerge[new]',
  `[s2][new]overlay=${TO.x}:${TO.y}:format=gbrp:shortest=1`,
].join(';');

const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
const still = (file) => ['-loop', '1', '-framerate', '30', '-i', file];
const render = (input, output, tail = '') =>
  ffmpeg(...input, ...still(PLATE), ...still(signMask), ...still(wallMask), '-filter_complex', `${GRAPH}${tail}[out]`, '-map', '[out]', ...output);

const args = process.argv.slice(2);
if (args[0] === '--frames') {
  for (const t of args.slice(1)) {
    const file = join(TMP, `frame-${t}.png`);
    render(['-ss', t, '-i', FILM], ['-frames:v', '1', file]);
    console.log(file);
  }
} else {
  const png = join(TMP, 'still.png');
  await sharp(join(ASSETS, 'images', 'hero-building.webp')).resize(W, H).png().toFile(png);
  const first = join(TMP, 'first.png');
  render(['-i', png], ['-frames:v', '1', first]);
  await sharp(first).webp({ quality: 93 }).toFile(join(ASSETS, 'images', 'hero-building-rtl.webp'));

  const encode = ['-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-movflags', '+faststart', '-g', '60'];
  render(['-i', FILM], [...encode, join(ASSETS, 'video', 'hero-lg-rtl.mp4')], ',format=yuv420p');
  render(['-i', FILM], [...encode, join(ASSETS, 'video', 'hero-sm-rtl.mp4')], ',scale=1280:-2,format=yuv420p');
}
