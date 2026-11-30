// Writes a static frames.json for hosting the catalogue without the dev server.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT, buildManifest } from './manifest.mjs';

const manifest = await buildManifest();
await writeFile(path.join(ROOT, 'frames.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`frames.json: ${manifest.frames.length} designs`);
