// Uploads new or changed STLs from models/ to the R2 bucket named in wrangler.toml,
// then records them in models.lock.json (commit that file — the Cloudflare build reads it
// to list models that aren't in git).
//
//   npm run sync-models               upload what changed
//   npm run sync-models -- --dry-run  show what would upload
//   npm run sync-models -- --force    re-upload everything
//
// Needs `npx wrangler login` once. Wrangler uploads files up to 300 MiB.

import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT, LOCK_FILE, readLock } from './manifest.mjs';

const dryRun = process.argv.includes('--dry-run');
const force = process.argv.includes('--force');

const toml = await readFile(path.join(ROOT, 'wrangler.toml'), 'utf8');
const bucket = process.env.R2_BUCKET || toml.match(/bucket_name\s*=\s*"([^"]+)"/)?.[1];
if (!bucket) {
  console.error('No bucket: set bucket_name in wrangler.toml or R2_BUCKET.');
  process.exit(1);
}

const sha1 = (file) =>
  new Promise((resolve, reject) => {
    const h = createHash('sha1');
    createReadStream(file).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex'))).on('error', reject);
  });

const lock = await readLock();
lock.files ||= {};
const dir = path.join(ROOT, 'models');
const names = (await readdir(dir)).filter((n) => /^\d{4}.*\.stl$/i.test(n)).sort();

let uploaded = 0;
for (const name of names) {
  const file = path.join(dir, name);
  const { size } = await stat(file);
  const hash = await sha1(file);
  if (!force && lock.files[name]?.sha1 === hash) {
    console.log(`  unchanged  ${name}`);
    continue;
  }
  console.log(`  ${dryRun ? 'would upload' : 'uploading'}  ${name}  (${(size / 1048576).toFixed(1)} MiB)`);
  if (dryRun) continue;
  const res = spawnSync(
    'npx',
    [
      '--yes', 'wrangler@4', 'r2', 'object', 'put', `${bucket}/${name}`,
      '--file', file,
      '--content-type', 'model/stl',
      '--content-disposition', `attachment; filename="${name}"`,
      '--remote',
    ],
    { stdio: 'inherit' },
  );
  if (res.status !== 0) {
    console.error(`Upload failed for ${name}; stopping. models.lock.json keeps the files uploaded so far.`);
    break;
  }
  lock.files[name] = { bytes: size, sha1: hash, uploaded: new Date().toISOString() };
  uploaded++;
  await writeFile(path.join(ROOT, LOCK_FILE), JSON.stringify(sortLock(lock), null, 2) + '\n');
}

const missing = Object.keys(lock.files).filter((n) => !names.includes(n));
if (missing.length) {
  console.log(`\nIn ${LOCK_FILE} but not in models/ (still listed on the site): ${missing.join(', ')}`);
  console.log('To retire one: npx wrangler r2 object delete <bucket>/<file> --remote, then remove it from the lock file.');
}
console.log(dryRun ? '\nDry run: nothing uploaded.' : `\n${uploaded} uploaded to ${bucket}.`);

function sortLock(l) {
  return { files: Object.fromEntries(Object.entries(l.files).sort(([a], [b]) => a.localeCompare(b))) };
}
