// The hero's dusk lake without the building: background of the project pages.
// plate.png -> src/assets/images/hero-lake.webp. Run: node tools/hero-film/lake.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = dirname(fileURLToPath(import.meta.url));
const [W, H] = [1984, 992];
const { data: src } = await sharp(join(HERE, 'plate.png')).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const out = Buffer.alloc(W * H * 3);

const smooth = (a, b, v) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
/** Source column for x: runs back and forth between two columns, so there is no seam. */
const fold = (x, from, to, zoom) => {
  const span = to - from;
  const p = (x / zoom) % (2 * span);
  return from + (p < span ? p : 2 * span - p);
};
const sample = (x, y, c) => {
  const x0 = Math.min(Math.floor(x), W - 2);
  const f = x - x0;
  const i = (y * W + x0) * 3 + c;
  return src[i] * (1 - f) + src[i + 3] * f;
};

for (let y = 0; y < H; y++) {
  const land = smooth(560, 640, y);
  const water = smooth(783, 797, y);
  const deep = smooth(845, 900, y); // from here the picture has leaves on the left
  for (let x = 0; x < W; x++) {
    const sky = 20 + (x / W) * 590;
    const shore = fold(x + 40, 0, 628, 1.45);
    const lake = fold(x + 40, 345, 620, 1.9);
    for (let c = 0; c < 3; c++) {
      let v = 0;
      if (land < 1) v += sample(sky, y, c) * (1 - land);
      if (land > 0) {
        const near = deep < 1 ? sample(lake, y, c) * (1 - deep) : 0;
        const far = deep > 0 ? sample(fold(x + 40, 505, 625, 5.5), y, c) * deep : 0;
        v += (sample(shore, y, c) * (1 - water) + (near + far) * water) * land;
      }
      out[(y * W + x) * 3 + c] = Math.round(v);
    }
  }
}

await sharp(out, { raw: { width: W, height: H, channels: 3 } })
  .webp({ quality: 86, effort: 6 })
  .toFile(join(HERE, '..', '..', 'src', 'assets', 'images', 'hero-lake.webp'));
