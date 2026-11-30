// Scans images/ and models/ and groups files into frame designs by their
// four-digit prefix. Naming conventions (all parts after the number are optional):
//
//   images/1014-gilded-01.jpg            → design 1014, name "Gilded", image #1
//   images/3066-shadow-box-02-detail.png → design 3066, name "Shadow Box", image #2, caption "Detail"
//   models/1014.stl                      → design 1014, variant "Standard"
//   models/1014-11x14.stl                → design 1014, variant "11x14"
//
// Optional overrides live in frames.meta.json:
//   { "1014": { "name": "Gilded Laurel", "description": "…" } }

import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);
const MODEL_EXT = new Set(['.stl']);
const ID_RE = /^(\d{4})(?:[-_ ]+(.*))?$/;
const INDEX_RE = /^(?:(.*?)[-_ ]+)?(\d{1,2})(?:[-_ ]+(.*))?$/;

const humanize = (s) =>
  s.replace(/[-_]+/g, ' ').trim().replace(/\s+/g, ' ').replace(/\b\p{L}/gu, (c) => c.toUpperCase());

async function listDir(dir, exts) {
  let names = [];
  try {
    names = await readdir(path.join(ROOT, dir));
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    if (name.startsWith('.')) continue;
    const ext = path.extname(name).toLowerCase();
    if (!exts.has(ext)) continue;
    const st = await stat(path.join(ROOT, dir, name));
    if (!st.isFile()) continue;
    const base = name.slice(0, -ext.length);
    const m = base.match(ID_RE);
    if (!m) continue;
    out.push({ name, base, id: m[1], rest: m[2] || '', bytes: st.size, mtime: st.mtimeMs, src: `${dir}/${encodeURIComponent(name)}` });
  }
  return out;
}

async function readJSON(file, fallback) {
  try {
    return JSON.parse(await readFile(path.join(ROOT, file), 'utf8'));
  } catch {
    return fallback;
  }
}

export const LOCK_FILE = 'models.lock.json';
export const readLock = () => readJSON(LOCK_FILE, { files: {} });

// includeLocked: also list models recorded in models.lock.json (uploaded to R2)
// that aren't on disk — used for the Cloudflare build, where /models/* is served from R2.
export async function buildManifest({ includeLocked = false } = {}) {
  const [images, localModels, meta, lock] = await Promise.all([
    listDir('images', IMAGE_EXT),
    listDir('models', MODEL_EXT),
    readJSON('frames.meta.json', {}),
    includeLocked ? readLock() : { files: {} },
  ]);
  const models = [...localModels];
  for (const [name, info] of Object.entries(lock.files || {})) {
    if (models.some((m) => m.name === name)) continue;
    const base = name.replace(/\.stl$/i, '');
    const m = base.match(ID_RE);
    if (!m) continue;
    models.push({ name, base, id: m[1], rest: m[2] || '', bytes: info.bytes || 0, mtime: Date.parse(info.uploaded) || 0, src: `models/${encodeURIComponent(name)}` });
  }

  const frames = new Map();
  const get = (id) => {
    if (!frames.has(id)) frames.set(id, { id, slug: '', name: null, images: [], models: [], updated: 0 });
    return frames.get(id);
  };

  for (const img of images) {
    const f = get(img.id);
    let slug = img.rest;
    let index = null;
    let caption = '';
    const m = img.rest.match(INDEX_RE);
    if (m) {
      slug = m[1] || '';
      index = Number(m[2]);
      caption = m[3] ? humanize(m[3]) : '';
    }
    if (slug && !f.slug) f.slug = slug;
    f.images.push({ src: img.src, index, caption });
    f.updated = Math.max(f.updated, img.mtime);
  }

  for (const mod of models) {
    const f = get(mod.id);
    f.models.push({ src: mod.src, file: mod.name, rest: mod.rest, bytes: mod.bytes });
    f.updated = Math.max(f.updated, mod.mtime);
  }

  const list = [...frames.values()].map((f) => {
    f.images.sort((a, b) => (a.index ?? 999) - (b.index ?? 999) || a.src.localeCompare(b.src));
    f.models.sort((a, b) => a.file.localeCompare(b.file, undefined, { numeric: true }));
    f.models = f.models.map(({ rest, ...m }) => {
      let label = rest;
      if (f.slug && label.toLowerCase().startsWith(f.slug.toLowerCase())) label = label.slice(f.slug.length);
      return { ...m, label: humanize(label) || 'Standard' };
    });
    f.name = f.slug ? humanize(f.slug) : null;
    const { slug, ...rest } = f;
    return { ...rest, description: '', ...(meta[f.id] || {}) };
  });

  list.sort((a, b) => a.id.localeCompare(b.id));
  return { generated: new Date().toISOString(), frames: list };
}
