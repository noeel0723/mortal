import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const scope = 'http://localhost/';
const image = `${scope}assets/avatar.png`;
const script = readFileSync(new URL('../web/offline.js', import.meta.url), 'utf8')
  .replace('__VERSION__', 'fixture').replace('const files = __FILES__;', 'const files = ["./index.html", "./assets/avatar.png"];');

function worker(storage: Record<string, unknown>) {
  type Event = { request?: { url: string; mode: string; method: string }; waitUntil?: (work: Promise<unknown>) => void;
    respondWith?: (work: Promise<Response>) => void };
  const handlers = new Map<string, (event: Event) => void>();
  let fetches = 0;
  runInNewContext(script, { URL, Response, caches: storage,
    self: { registration: { scope }, clients: { claim: async () => {} },
      addEventListener: (name: string, handler: (event: Event) => void) => handlers.set(name, handler) },
    fetch: async () => { fetches++; return new Response('network fixture', { headers: { 'content-type': 'image/png' } }); },
  });
  return {
    install: () => new Promise((done, fail) => handlers.get('install')!({ waitUntil: (work) => work.then(done, fail) })),
    image: () => new Promise<Response>((done, fail) => handlers.get('fetch')!({ request: { url: image, mode: 'no-cors', method: 'GET' },
      respondWith: (work) => work.then(done, fail) })),
    fetches: () => fetches,
  };
}

test('optional image failures allow the required offline shell to install', async () => {
  const seen: string[] = [];
  const offline = worker({ open: async () => ({
    addAll: async (files: string[]) => seen.push(...files),
    add: async (file: string) => { seen.push(file); throw Error('Optional PNG failed'); },
  }) });
  await offline.install();
  assert.deepEqual(seen, ['./index.html', './assets/avatar.png']);
  const missingShell = worker({ open: async () => ({ addAll: async () => { throw Error('Shell cache quota'); } }) });
  await assert.rejects(missingShell.install(), /Shell cache quota/);
});

test('unavailable cache storage, image write quota and a retired cache all fall back to network', async () => {
  let openedRetired = 0;
  for (const storage of [
    { has: async () => { throw Error('Storage unavailable'); } },
    { has: async () => true, open: async () => ({ match: async () => undefined, put: async () => { throw Error('Quota'); } }) },
    { has: async () => false, open: async () => { openedRetired++; } },
  ]) {
    const offline = worker(storage);
    assert.equal(await (await offline.image()).text(), 'network fixture');
    assert.equal(offline.fetches(), 1);
  }
  assert.equal(openedRetired, 0);
});
