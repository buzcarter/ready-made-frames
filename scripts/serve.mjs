// Zero-dependency local server.
//   node scripts/serve.mjs          dev: /frames.json is generated live from images/ and models/
//   node scripts/serve.mjs --dist   preview a build: serves dist/ as-is; /models/* falls back to
//                                   the local models/ folder (standing in for R2)
// PORT=xxxx changes the port.

import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, buildManifest } from './manifest.mjs';

const DIST_MODE = process.argv.includes('--dist');
const PORT = Number(process.env.PORT) || (DIST_MODE ? 5318 : 5317);
const WEB_ROOT = DIST_MODE ? path.join(ROOT, 'dist') : ROOT;

const resolveInside = (base, pathname) => {
  const file = path.join(base, path.normalize(pathname));
  return file.startsWith(base + path.sep) ? file : null;
};
const isFile = async (file) => file && (await stat(file).catch(() => null))?.isFile();

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.stl': 'model/stl',
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let pathname = decodeURIComponent(url.pathname);

    if (pathname === '/frames.json' && !DIST_MODE) {
      const body = JSON.stringify(await buildManifest(), null, 2);
      res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' });
      return res.end(body);
    }

    if (pathname.endsWith('/')) pathname += 'index.html';
    let file = resolveInside(WEB_ROOT, pathname);
    if (DIST_MODE && !(await isFile(file)) && pathname.startsWith('/models/')) {
      file = resolveInside(ROOT, pathname);
    }
    if (!file) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    const st = await stat(file).catch(() => null);
    if (!st || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache',
    });
    createReadStream(file).pipe(res);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end(String(err));
  }
});

server.listen(PORT, () => {
  console.log(`Ready-Made Frames${DIST_MODE ? ' (dist preview)' : ''} → http://localhost:${PORT}`);
});
