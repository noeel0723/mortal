import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { decodeLife } from '../../src/database/codec.ts';
import { createLife } from '../../src/engine/create.ts';
import { educationAt } from '../../src/engine/school.ts';
import { newWorld } from '../../src/engine/world.ts';
import { saveSlot } from '../browserTestSupport.mjs';

export function lifeAt(seed, age, gender) {
  const life = createLife(seed);
  Object.assign(life.character, { age, gender, education: educationAt(age) });
  life.year += age;
  life.family.forEach((person) => { person.age += age; });
  life.world = newWorld(life.seed, life.year, true);
  return life;
}

export async function seedLife(page, id, life) {
  const payload = JSON.stringify(life);
  decodeLife(payload);
  const { age, city, firstName, lastName } = life.character;
  await page.evaluate(saveSlot, { id, entry: { id, name: `${firstName} ${lastName}`, city, age, year: life.year,
    completed: false, revision: 0, updatedAt: Date.now(), payload } });
}

export async function serveBuild(directory) {
  let root = resolve(directory);
  let imageFailure;
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
  const server = createServer(async (request, response) => {
    try {
      const { pathname } = new URL(request.url, 'http://localhost');
      const status = imageFailure?.(pathname);
      if (status) {
        response.writeHead(status, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' });
        response.end('Invalid image fixture');
        return;
      }
      const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(root + sep)) throw Error('Path outside the build');
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': pathname.startsWith('/assets/') ? 'public, max-age=3600' : 'no-cache' });
      response.end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { origin: `http://127.0.0.1:${server.address().port}/`, use: (next) => { root = resolve(next); },
    failImages: (callback) => { imageFailure = callback; },
    close: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}
