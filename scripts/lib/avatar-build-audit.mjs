import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const hash = (data) => createHash('sha256').update(data).digest('hex');

export function auditAvatarBuild({ root, productionPaths, developmentPaths, developmentName }) {
  const dist = new URL('../../dist/web/', import.meta.url);
  const serviceWorker = readFileSync(new URL('sw.js', dist), 'utf8');
  const list = serviceWorker.match(/^const files = (.*);$/m);
  assert.ok(list, 'Missing precache file list in the built service worker.');
  const precache = JSON.parse(list[1]);
  const keys = new Set(), cachedImageHashes = new Set();
  for (const path of precache) {
    const data = readFileSync(new URL(path, dist));
    if (path.endsWith('.png')) cachedImageHashes.add(hash(data));
    if (!path.endsWith('.js')) continue;
    const code = data.toString('utf8');
    for (const [, key] of code.matchAll(/["']((?:layers|references)\/[^"'\\]+\.png)["']\s*:/g)) keys.add(key);
    for (const [, png] of code.matchAll(/data:image\/png;base64,([A-Za-z0-9+/]+=*)/g)) cachedImageHashes.add(hash(Buffer.from(png, 'base64')));
  }
  assert.deepEqual([...keys].sort(), productionPaths, 'Unexpected asset keys in the built production map.');
  assert.ok(precache.every((file) => !developmentName.test(file)), 'A workbench asset URL was precached.');
  assert.ok(readdirSync(new URL('assets/', dist)).every((file) => !developmentName.test(file)), 'A workbench PNG was emitted.');

  const fileHash = (file) => hash(readFileSync(new URL(file, root)));
  const activeHashes = new Set(productionPaths.map(fileHash));
  for (const file of productionPaths) assert.ok(cachedImageHashes.has(fileHash(file)), `Missing production PNG bytes for ${file}`);
  const shared = [];
  for (const file of developmentPaths) {
    assert.ok(!keys.has(file), `Development-only production map key ${file}`);
    const digest = fileHash(file);
    if (activeHashes.has(digest)) shared.push(file);
    else assert.ok(!cachedImageHashes.has(digest), `Development-only precached PNG bytes for ${file}`);
  }
  return { productionMapKeys: keys.size, uniqueProductionPngHashes: activeHashes.size, developmentPathsExcluded: developmentPaths.length,
    developmentOnlyHashesExcluded: developmentPaths.length - shared.length, shared };
}
