import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ensureNpc, makeNpc, newPeopleLimit } from '../src/engine/npcs.ts';
import { femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { startBrowser } from './browserTestSupport.mjs';
import { lifeAt, seedLife, serveBuild } from './lib/lifespan-browser-fixtures.mjs';

const directory = resolve(process.argv[2] ?? 'dist/web');
const sizes = [20, 50, 100];
const viewport = { width: 1180, height: 920 };
const worker = readFileSync(join(directory, 'sw.js'), 'utf8');
const precache = JSON.parse(worker.match(/^const files = (.*);$/m)[1]);
const files = readdirSync(directory, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
const bytes = (path) => statSync(path).size;
const build = { files: files.length, bytes: files.reduce((sum, file) => sum + bytes(join(file.parentPath, file.name)), 0),
  pngs: precache.filter((file) => file.endsWith('.png')).length,
  pngBytes: precache.filter((file) => file.endsWith('.png')).reduce((sum, file) => sum + bytes(join(directory, file)), 0),
  precacheEntries: precache.length, precacheBytes: precache.reduce((sum, file) => sum + bytes(join(directory, file)), 0) };

const server = await serveBuild(directory);
const browser = await startBrowser().catch(async (error) => { await server.close(); throw error; });
const result = { directory, browser: browser.version(), viewport, build, runs: [] };
const now = () => performance.now();
const ms = (start) => Math.round(now() - start);
try {
  for (const size of sizes) {
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.addInitScript(() => {
      const counts = { decode: 0, pigmentBlends: 0, hairCompositions: 0, canvasDraws: 0 };
      window.avatarBench = counts;
      performance.setResourceTimingBufferSize(4096);
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = function () { counts.decode++; return decode.call(this); };
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      const paintedHair = new WeakSet();
      CanvasRenderingContext2D.prototype.drawImage = function (...args) {
        counts.canvasDraws++;
        if (this.globalCompositeOperation === 'source-atop') {
          counts.pigmentBlends++;
          if (!paintedHair.has(this)) { paintedHair.add(this); counts.hairCompositions++; }
        }
        return draw.apply(this, args);
      };
    });
    const id = 'lifespan-render-benchmark';
    const life = lifeAt(624, 33, 'man');
    life.character.appearance = { ...maleAvatarDefaults };
    for (let index = 0; index < size; index++) {
      const age = [1, 8, 15, 28, 57, 73][Math.floor(index / 2) % 6];
      const gender = index % 2 ? 'woman' : 'man';
      const remembered = life.social.people.length >= newPeopleLimit;
      const person = makeNpc(life, `npc-benchmark-${index}`, age, remembered ? 'Relative' : 'Acquaintance', `Fit ${String(index).padStart(3, '0')}`, { gender });
      if (age >= 45) person.appearance = { ...(gender === 'man' ? maleAvatarDefaults : femaleAvatarDefaults), aging: 6 };
      person.alive = !remembered;
      person.friend = !remembered;
      life.social.people.push(person);
      ensureNpc(life, person);
    }
    const journal = `${server.origin}#play/${id}/journal`;
    const contacts = `${server.origin}#play/${id}/relationships`;
    try {
      const startApp = now();
      await page.goto(server.origin);
      await page.getByRole('button', { name: 'New Life', exact: true }).waitFor();
      const coldAppMs = ms(startApp);
      await seedLife(page, id, life);
      const warmStart = now();
      await page.reload();
      await page.getByRole('button', { name: 'New Life', exact: true }).waitFor();
      const warmAppMs = ms(warmStart);
      await page.goto(journal);
      const settled = async () => {
        await page.waitForFunction((expected) => {
          const rows = document.querySelectorAll('.relationship-entry[aria-label^="Fit "]');
          return rows.length === expected && !Array.from(rows).some((row) => row.querySelector('[data-avatar-renderer="procedural"] > span[aria-hidden="true"]'));
        }, size, { timeout: 45_000 });
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      };
      const stats = () => page.evaluate(() => {
        const canvases = Array.from(document.querySelectorAll('.relationship-list canvas'));
        const images = performance.getEntriesByType('resource').filter(({ initiatorType, name }) => initiatorType === 'img' && !name.startsWith('data:'));
        return { ...window.avatarBench, png: document.querySelectorAll('.relationship-entry [data-avatar-renderer="png"]').length,
          nodes: document.querySelectorAll('.relationship-list *').length, canvases: canvases.length,
          canvasBackingBytes: canvases.reduce((bytes, canvas) => bytes + canvas.width * canvas.height * 4, 0),
          imageLoads: images.length, distinctImageUrls: new Set(images.map(({ name }) => name)).size,
          networkImageLoads: images.filter(({ transferSize }) => transferSize > 0).length };
      });
      const reset = () => page.evaluate(() => { performance.clearResourceTimings(); for (const key of Object.keys(window.avatarBench)) window.avatarBench[key] = 0; });
      const open = async () => {
        await reset();
        const start = now();
        await page.goto(contacts);
        await settled();
        return { ms: ms(start), ...await stats(), jsHeapBytes: (await cdp.send('Runtime.getHeapUsage')).usedSize };
      };
      const cold = await open();
      const scrollFrameMs = await page.locator('.relationship-list').evaluate(async (list) => {
        const samples = [];
        let scroll = list;
        while (scroll.parentElement && scroll.scrollHeight <= scroll.clientHeight) scroll = scroll.parentElement;
        for (let index = 0; index < 24; index++) {
          scroll.scrollTop = index / 23 * (scroll.scrollHeight - scroll.clientHeight);
          const start = performance.now();
          await new Promise((done) => requestAnimationFrame(done));
          samples.push(performance.now() - start);
        }
        return Math.round(Math.max(...samples));
      });
      await page.goto(journal);
      const warm = await open();
      await page.goto(journal);
      await page.locator('.relationship-list').waitFor({ state: 'detached' });
      await cdp.send('HeapProfiler.collectGarbage');
      const heapAfterLeavingBytes = (await cdp.send('Runtime.getHeapUsage')).usedSize;
      const startAge = now();
      await page.getByRole('button', { name: 'Age Up', exact: true }).click();
      await page.waitForFunction((key) => new Promise((done) => {
        const opening = indexedDB.open('mortal-web', 1);
        opening.onsuccess = () => {
          const db = opening.result;
          const reading = db.transaction('lives').objectStore('lives').get(key);
          reading.onsuccess = () => { db.close(); done(reading.result?.age === 34); };
        };
      }), id);
      const ageUpMs = ms(startAge);
      result.runs.push({ size, coldAppMs, warmAppMs, cold, warm, scrollFrameMs, heapAfterLeavingBytes, ageUpMs });
      assert.ok(cold.png > 0 && warm.png > 0);
    } finally { await context.close(); }
  }
  console.log(JSON.stringify(result, null, 2));
} finally { await browser.close(); await server.close(); }
