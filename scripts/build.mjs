// Builds a static site into dist/.
//
//   node scripts/build.mjs                    Cloudflare Pages: STLs are NOT copied; /models/* is
//                                             served from R2 by functions/models/[[path]].js, and the
//                                             catalogue also lists models recorded in models.lock.json.
//   node scripts/build.mjs --target github    GitHub Pages demo: copies the STLs in models/ into
//                                             dist/ and lists only those.

import { cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, buildManifest } from './manifest.mjs';

const args = process.argv.slice(2);
const eq = args.find((a) => a.startsWith('--target='));
const target = eq ? eq.split('=')[1] : args.includes('--target') ? args[args.indexOf('--target') + 1] : 'cloudflare';
if (!['cloudflare', 'github'].includes(target)) {
  console.error(`Unknown target "${target}". Use cloudflare or github.`);
  process.exit(1);
}

const DIST = path.join(ROOT, 'dist');
const CLOUDFLARE_MAX = 25 * 1024 * 1024; // Pages per-file limit
const GITHUB_MAX = 100 * 1024 * 1024; // GitHub per-file limit

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });

await cp(path.join(ROOT, 'index.html'), path.join(DIST, 'index.html'));
await cp(path.join(ROOT, 'assets'), path.join(DIST, 'assets'), { recursive: true });
await cp(path.join(ROOT, 'images'), path.join(DIST, 'images'), {
  recursive: true,
  filter: (src) => !path.basename(src).startsWith('.'),
});

const manifest = await buildManifest({ includeLocked: target === 'cloudflare' });

if (target === 'github') {
  await cp(path.join(ROOT, 'models'), path.join(DIST, 'models'), {
    recursive: true,
    filter: (src) => !path.basename(src).startsWith('.'),
  });
  await writeFile(path.join(DIST, '.nojekyll'), '');
} else {
  await writeFile(
    path.join(DIST, '_headers'),
    ['/assets/*', '  Cache-Control: public, max-age=3600', '/images/*', '  Cache-Control: public, max-age=86400', '/frames.json', '  Cache-Control: no-cache', ''].join('\n'),
  );
}

await writeFile(path.join(DIST, 'frames.json'), JSON.stringify(manifest, null, 2) + '\n');

// Fail loudly on files the host will refuse.
const limit = target === 'cloudflare' ? CLOUDFLARE_MAX : GITHUB_MAX;
const tooBig = [];
let total = 0;
let count = 0;
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(p);
    else {
      const { size } = await stat(p);
      total += size;
      count++;
      if (size > limit) tooBig.push(`${path.relative(DIST, p)} (${(size / 1048576).toFixed(1)} MiB)`);
    }
  }
}
await walk(DIST);

const models = manifest.frames.reduce((n, f) => n + f.models.length, 0);
console.log(`dist/ for ${target}: ${count} files, ${(total / 1048576).toFixed(1)} MiB · ${manifest.frames.length} designs · ${models} models`);
if (tooBig.length) {
  console.error(`\nThese files are over the ${limit / 1048576} MiB limit for ${target}:\n  ${tooBig.join('\n  ')}`);
  process.exit(1);
}
