// Production build for Cloudflare Workers: build public/ with the real site URL,
// then skip the pre-compressed .br/.gz copies (Cloudflare compresses responses itself).
//   npm run cf:build   (used by cf:dev and cf:deploy)

import { writeFileSync } from 'node:fs';
import { build } from './build.js';

process.env.SITE_URL ||= 'https://s2nsolution.com';
await build({ dev: false });
writeFileSync(new URL('../public/.assetsignore', import.meta.url), '*.br\n*.gz\n');
console.log(`✔ Cloudflare build ready for ${process.env.SITE_URL}`);
