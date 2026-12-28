// Background of every project page: the owner's city by the lake, without the texts and devices of the picture.
// city-source.png + sky.webp (made by tools/hero-film/lake.mjs) -> src/assets/images/hero-lake.webp
// Run: node tools/project-stage/city.mjs   then: npm run assets:build
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = dirname(fileURLToPath(import.meta.url));
const IMAGES = join(HERE, '..', '..', 'src/assets/images');
const [W, H] = [1984, 992];
const SCALE = W / 1672;
const TOP = Math.round(741 * SCALE) - 782; // the two shorelines meet
const raw = (image) => image.removeAlpha().raw().toBuffer();
const sky = await raw(sharp(join(HERE, 'sky.webp')).resize(W, H));
const city = await raw(sharp(join(HERE, 'city-source.png')).resize(W, Math.round(941 * SCALE), { kernel: 'lanczos3' }));
const cityRows = Math.round(941 * SCALE);

const smooth = (a, b, v) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
/** Runs back from one column to another and forth again, so there is no seam. */
const fold = (n, from, to) => {
  const span = from - to;
  const p = n % (2 * span);
  return from - (p < span ? p : 2 * span - p);
};
const CLEAN = Math.round(836 * SCALE); // right of this the picture shows the laptop
const BASE = Math.round(655 * SCALE); // the laptop's foot starts here, on the water line
const out = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) {
  const row = Math.min(cityRows - 1, y + TOP);
  const foot = smooth(712, 722, row / SCALE);
  for (let x = 0; x < W; x++) {
    // On the water the clean part is narrower; the rest repeats it, mirrored.
    const land = x < CLEAN ? x : fold(x - CLEAN, CLEAN - 1, 460);
    const water = x < BASE ? x : fold(x - BASE, BASE - 1, 0);
    // Above the buttons only the towers on the right are free of text.
    const blend = smooth(660 * SCALE, 660 * SCALE + 110, land);
    const start = 624 * (1 - blend) + 520 * blend;
    const mix = smooth(start, start + 34 + 50 * blend, row / SCALE);
    for (let c = 0; c < 3; c++) {
      const a = city[(row * W + land) * 3 + c];
      const b = city[(row * W + water) * 3 + c];
      const i = (y * W + x) * 3 + c;
      out[i] = sky[i] * (1 - mix) + (a * (1 - foot) + b * foot) * mix;
    }
  }
}
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 88 }).toFile(join(IMAGES, 'hero-lake.webp'));
