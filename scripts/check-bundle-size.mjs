import { readdir, readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const assetsDir = path.resolve('dist/assets');
const manifestPath = path.resolve('dist/.vite/manifest.json');
const ENTRY_GZIP_BUDGET = 100 * 1024;
const CHUNK_GZIP_BUDGET = 200 * 1024;

const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const entryFiles = new Set(
  Object.values(manifest)
    .filter((item) => item.isEntry && item.file?.endsWith('.js'))
    .map((item) => item.file),
);
if (entryFiles.size === 0) {
  throw new Error('No JavaScript entry was found in the Vite manifest.');
}

const files = (await readdir(assetsDir)).filter((file) => file.endsWith('.js'));
if (files.length === 0) throw new Error('No JavaScript build assets were found.');

let failed = false;
for (const file of files) {
  const fullPath = path.join(assetsDir, file);
  const [contents, details] = await Promise.all([readFile(fullPath), stat(fullPath)]);
  const gzipBytes = gzipSync(contents, { level: 9 }).byteLength;
  const isEntry = entryFiles.has(path.posix.join('assets', file));
  const budget = isEntry ? ENTRY_GZIP_BUDGET : CHUNK_GZIP_BUDGET;
  const status = gzipBytes <= budget ? 'PASS' : 'FAIL';
  console.log(`[${status}] ${isEntry ? 'entry' : 'chunk'} ${file}: ${(gzipBytes / 1024).toFixed(1)} KiB gzip (${(details.size / 1024).toFixed(1)} KiB raw; budget ${(budget / 1024).toFixed(0)} KiB gzip)`);
  if (gzipBytes > budget) failed = true;
}

if (failed) {
  console.error('Bundle performance budget exceeded. Split or defer code; do not raise limits without measured justification.');
  process.exitCode = 1;
} else {
  console.log('Bundle performance budgets passed.');
}
