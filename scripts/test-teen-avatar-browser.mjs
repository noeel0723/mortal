import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { decodeLife } from '../src/database/codec.ts';
import { exportPortableLife } from '../src/database/portableSave.ts';
import { createLife } from '../src/engine/create.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { currentClass, educationAt } from '../src/engine/school.ts';
import { newWorld } from '../src/engine/world.ts';
import { femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { resolveWebPortrait } from '../web/resolvePortrait.ts';
import { acknowledgeEvents, saveSlot, startBrowser } from './browserTestSupport.mjs';

const production = resolve('dist/web');
const baseline = process.env.MORTAL_BASELINE_WEB && resolve(process.env.MORTAL_BASELINE_WEB);
let root = baseline || production;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp' };
const server = createServer(async (request, response) => {
  try {
    const path = new URL(request.url, 'http://localhost').pathname;
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
    if (!file.startsWith(root + sep)) throw Error('Path outside build.');
    const body = await readFile(file);
    response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port + '/';
const currentCaches = (page) => page.evaluate(async () => (await caches.keys()).filter((key) => key.startsWith('mortal-web-')));
const profile = (page) => page.getByRole('button', { name: 'Open my profile' }).locator('.portrait[data-avatar-renderer]');
const path = (id, screen = 'journal') => origin + '#play/' + id + '/' + screen;
const navigate = (page, target) => page.goto(target, { waitUntil: 'domcontentloaded' });
const maleId = 'teen-release-male';
const femaleId = 'teen-release-female';
const unsupportedId = 'teen-release-unsupported';
const output = process.env.MORTAL_TEEN_SCREENSHOTS;
if (output) mkdirSync(output, { recursive: true });
const male = lifeAt(16, 11, 'man', { ...maleAvatarDefaults, hair: 'Sweep', hairColor: 'Honey', eyeColor: 'Violet', outfit: 0 });
const female = lifeAt(26, 17, 'woman', { ...femaleAvatarDefaults, hair: 'Bob', hairColor: 'Ink', eyeColor: 'Green', skin: 5, outfit: 1 });
const unsupported = lifeAt(30, 11, 'woman', { ...femaleAvatarDefaults, hair: 'Long' });
const teenContact = makeNpc(male, 'npc-teen-release-contact', 15, 'Acquaintance', 'Maya Harper');
Object.assign(teenContact, { gender: 'woman', appearance: { ...femaleAvatarDefaults, outfit: 3 }, friend: true });
const adultContact = makeNpc(male, 'npc-adult-release-contact', 30, 'Acquaintance', 'Max Harper');
Object.assign(adultContact, { gender: 'man', appearance: { ...maleAvatarDefaults } });
male.social.people.push(teenContact, adultContact);
ensureNpc(male, teenContact);
ensureNpc(male, adultContact);

function lifeAt(seed, age, gender, appearance) {
  const life = createLife(seed);
  Object.assign(life.character, { age, gender, appearance, education: educationAt(age) });
  life.year += age;
  life.family.forEach((person) => { person.age += age; });
  life.world = newWorld(life.seed, life.year, true);
  return life;
}
async function fixture(page, id, life) {
  const payload = JSON.stringify(life);
  decodeLife(payload);
  return page.evaluate(saveSlot, { id, entry: { id, name: life.character.firstName + ' ' + life.character.lastName,
    city: life.character.city, age: life.character.age, year: life.year, completed: false, revision: 0, updatedAt: Date.now(), payload } });
}
async function png(portrait, id) {
  await portrait.and(portrait.page().locator('[data-avatar-renderer="png"][data-avatar-template="' + id + '"]')).waitFor();
  const images = portrait.locator('[data-avatar-slot]');
  assert.ok(await images.count() >= 6);
  assert.ok(await images.evaluateAll((layers) => layers.every((image) => image.complete && image.naturalWidth > 0)));
}
async function recovery(portrait, template) {
  await portrait.and(portrait.page().locator(`[data-avatar-renderer="png"][data-avatar-state="fallback-image"][data-avatar-template="${template}"]`)).waitFor();
  assert.equal(await portrait.locator('img.portrait-recovery[src^="data:image/png"]').evaluate(async (image) => {
    await image.decode();
    return image.naturalWidth;
  }), 120);
}
async function activeWorker(page) {
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active), undefined,
    { polling: 150, timeout: 90_000 });
}
async function readyWorker(page) {
  await activeWorker(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { polling: 150, timeout: 90_000 });
}
async function birthday(page, id, age) {
  await page.getByRole('button', { name: 'Age Up', exact: true }).click();
  await page.waitForFunction(({ key, age }) => new Promise((done) => {
    const opening = indexedDB.open('mortal-web', 1);
    opening.onsuccess = () => {
      const db = opening.result;
      const reading = db.transaction('lives').objectStore('lives').get(key);
      reading.onsuccess = () => { db.close(); done(reading.result?.age === age); };
    };
  }), { key: id, age });
  await acknowledgeEvents(page, true);
}

const browser = await startBrowser().catch((error) => { server.close(); throw error; });
try {
  const context = await browser.newContext({ viewport: { width: 1180, height: 930 } });
  let page = await context.newPage();
  const errors = [];
  context.on('page', (tab) => tab.on('pageerror', (error) => errors.push(error.message)));
  page.on('pageerror', (error) => errors.push(error.message));
  await navigate(page, origin);
  await page.getByRole('button', { name: 'New Life', exact: true }).click();
  await fixture(page, maleId, male);
  await fixture(page, femaleId, female);
  await fixture(page, unsupportedId, unsupported);
  console.log('Three isolated save fixtures seeded.');

  if (baseline) {
    await activeWorker(page);
    console.log('Baseline worker is active.');
    await navigate(page, path(femaleId));
    const baselinePortrait = page.getByRole('button', { name: 'Open my profile' }).locator('.portrait');
    await baselinePortrait.waitFor();
    assert.equal(await baselinePortrait.locator('[data-avatar-slot]').count(), 0);
    const previous = await currentCaches(page);
    const previousSave = await page.evaluate(saveSlot, { id: femaleId });
    assert.equal(previous.length, 1);
    root = production;
    const worker = await page.request.get(origin + 'sw.js');
    assert.ok(worker.ok(), 'Production worker must be served at the existing URL.');
    assert.ok(!(await worker.text()).includes(previous[0].slice('mortal-web-'.length)), 'Worker version must change with the release.');
    await page.evaluate(async () => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(() => true));
    await page.waitForFunction(async (old) => Boolean((await navigator.serviceWorker.getRegistration())?.waiting) ||
      !(await caches.keys()).includes(old), previous[0], { polling: 150 });
    await page.close();
    page = await context.newPage();
    await navigate(page, path(femaleId));
    await page.waitForFunction((old) => caches.keys().then((keys) => keys.some((key) => key.startsWith('mortal-web-') && key !== old) &&
      !keys.includes(old)), previous[0]);
    const same = await page.evaluate(saveSlot, { id: femaleId });
    assert.equal(same.payload, previousSave.payload);
    assert.equal(same.revision, previousSave.revision);
    console.log('Baseline worker updated, old precache removed, and existing save bytes preserved.');
  }
  await navigate(page, path(maleId));
  await png(profile(page), 'child-male');
  await birthday(page, maleId, 12);
  await png(profile(page), 'teen-male');
  assert.match(await profile(page).locator('[data-avatar-slot="frontHair"]').getAttribute('src'), /side_part/);
  assert.match(await profile(page).locator('[data-avatar-slot="eyes"]').getAttribute('src'), /eye-violet/);
  const age12 = decodeLife((await page.evaluate(saveSlot, { id: maleId })).payload);
  assert.deepEqual(age12.character.appearance, male.character.appearance);
  const classContacts = currentClass(age12);
  assert.equal(classContacts.length, 7);
  const start = Date.now();
  await navigate(page, path(maleId, 'class'));
  await Promise.all(classContacts.map(async (person) => {
    const row = page.getByRole('button').filter({ hasText: person.name }).locator('.portrait');
    const scene = resolveWebPortrait(person.appearance, person.age, person.gender, (file) => file);
    assert.equal(scene.mode, 'png');
    await png(row, scene.templateId);
  }));
  console.log('Seven PNG class portraits settled in ' + (Date.now() - start) + ' ms.');

  await navigate(page, path(maleId, 'relationships'));
  const adultProfile = page.getByRole('img', { name: 'Portrait of ' + adultContact.name });
  await navigate(page, path(maleId, 'acquaintance-source/other'));
  const adultRow = page.getByRole('button', { name: adultContact.name, exact: true }).locator('.portrait');
  await png(adultRow, 'adult-male');
  await navigate(page, path(maleId, 'relationships'));
  const teenRow = page.getByRole('button', { name: teenContact.name, exact: true }).locator('.portrait');
  await png(teenRow, 'teen-female');
  assert.equal(await teenRow.evaluate((node) => node.offsetWidth), 56);
  if (output) await teenRow.screenshot({ path: resolve(output, 'relationship-44.png') });
  const beforeViews = await page.evaluate(saveSlot, { id: maleId });
  await page.getByRole('button', { name: teenContact.name, exact: true }).click();
  await page.getByRole('button', { name: new RegExp('^' + teenContact.name) }).click();
  await png(page.getByRole('img', { name: 'Portrait of ' + teenContact.name }), 'teen-female');
  await navigate(page, path(maleId, 'person-info/' + adultContact.id));
  await png(adultProfile, 'adult-male');
  const afterViews = await page.evaluate(saveSlot, { id: maleId });
  assert.equal(afterViews.payload, beforeViews.payload);
  const savedNpc = decodeLife(afterViews.payload).social.people.find(({ id }) => id === teenContact.id);
  assert.deepEqual([savedNpc.id, savedNpc.name, savedNpc.gender, savedNpc.appearance, savedNpc.friend],
    [teenContact.id, teenContact.name, teenContact.gender, teenContact.appearance, teenContact.friend]);

  for (const [id, sex, names] of [
    [maleId, 'male', ['Raglan Crewneck', 'Blue Layers', 'Graphite Sports Tee', 'Denim Jacket', 'Ivory Quarter-Zip']],
    [femaleId, 'female', ['Hanni Layered Tee', 'Layered Sailor Tee', 'Blue Half-Zip', 'NewJeans Jersey', 'Ribbon Blouse']],
  ]) {
    await navigate(page, path(id, 'player-profile'));
    const portrait = page.getByRole('img', { name: 'Your portrait', exact: true });
    await png(portrait, 'teen-' + sex);
    assert.equal(await portrait.evaluate((node) => node.offsetWidth), 144);
    if (output) await portrait.screenshot({ path: resolve(output, 'teen-' + sex + '-profile-144.png') });
    await navigate(page, path(id, 'style-care/wardrobe'));
    await page.getByRole('button', { name: 'Change Basic Outfit' }).click();
    const choose = page.getByRole('combobox', { name: 'Selection' });
    assert.deepEqual(await choose.locator('option').allTextContents(), names);
    for (let i = 0; i < names.length; i++) {
      await choose.selectOption(String(i));
      const preview = page.getByRole('img', { name: 'Style preview' });
      await png(preview, 'teen-' + sex);
      for (const slot of ['outfit', 'collar']) assert.match(await preview.locator('[data-avatar-slot="' + slot + '"]').getAttribute('src'),
        new RegExp(slot + '_teen_' + sex + '_basic_' + i));
    }
  }

  await navigate(page, path(unsupportedId));
  await png(profile(page), 'child-female');
  await birthday(page, unsupportedId, 12);
  await png(profile(page), 'teen-female');
  assert.equal(await profile(page).getAttribute('data-avatar-adapted'), 'true');
  assert.deepEqual(decodeLife((await page.evaluate(saveSlot, { id: unsupportedId })).payload).character.appearance,
    unsupported.character.appearance);
  await navigate(page, path(femaleId));
  await birthday(page, femaleId, 18);
  await png(profile(page), 'adult-female');
  const age18 = decodeLife((await page.evaluate(saveSlot, { id: femaleId })).payload);
  assert.deepEqual(age18.character.appearance, female.character.appearance);
  assert.deepEqual(age18.family.map(({ id }) => id), female.family.map(({ id }) => id));

  await navigate(page, origin + '#saves');
  const legacy = JSON.parse(exportPortableLife(lifeAt(23, 15, 'woman', { ...femaleAvatarDefaults, hair: 'Wavy Hair' })));
  legacy.life.version = 10;
  await page.getByLabel('Mortal save file').setInputFiles({ name: 'legacy-teen.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) });
  const imported = page.locator('.save-row').filter({ has: page.getByText(legacy.life.character.firstName + ' ' + legacy.life.character.lastName, { exact: true }) });
  const savedPortrait = imported.locator('.portrait');
  await png(savedPortrait, 'teen-female');
  assert.match(await savedPortrait.locator('[data-avatar-slot="frontHair"]').getAttribute('src'), /short_wolfcut/);
  assert.equal(await savedPortrait.evaluate((node) => node.offsetWidth), 36);
  if (output) await savedPortrait.screenshot({ path: resolve(output, 'saved-life-36.png') });

  console.log('Online Teen gameplay, wardrobe, legacy import and age transitions verified.');
  await readyWorker(page);
  console.log('Production worker is active and controls the page.');
  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await png(savedPortrait, 'teen-female');
  await navigate(page, path(maleId));
  await png(profile(page), 'teen-male');
  await navigate(page, path(femaleId));
  await png(profile(page), 'adult-female');
  console.log('Offline reload rendered the saved Teen player, imported Teen and Adult player.');
  await context.close();
  assert.deepEqual(errors, []);

  for (const failure of ['delayed', 'missing', 'corrupt', 'decode']) {
    const isolated = await browser.newContext({ serviceWorkers: 'block' });
    const testPage = await isolated.newPage();
    const delayed = Promise.withResolvers();
    if (failure === 'decode') {
      await testPage.addInitScript(() => {
        const decode = HTMLImageElement.prototype.decode;
        HTMLImageElement.prototype.decode = function () {
          return this.src.includes('eyes_teen_male_almond_amber.eye-violet') ?
            Promise.reject(new DOMException('Fixture rejects decoding', 'EncodingError')) : decode.call(this);
        };
      });
    } else {
      await testPage.route(/eyes_teen_male_almond_amber\.eye-violet/, async (route) => {
        if (failure === 'delayed') { await delayed.promise; await route.continue(); }
        else await route.fulfill(failure === 'missing' ? { status: 404 } : { status: 200, contentType: 'image/png', body: 'Corrupt PNG fixture' });
      });
    }
    await navigate(testPage, origin);
    await testPage.getByRole('button', { name: 'New Life', exact: true }).click();
    await fixture(testPage, maleId, lifeAt(16, 12, 'man', male.character.appearance));
    await testPage.goto(path(maleId), { waitUntil: 'domcontentloaded' });
    const portrait = profile(testPage);
    if (failure === 'delayed') {
      await portrait.and(testPage.locator('[data-avatar-renderer="loading"][aria-busy="true"]')).waitFor();
      assert.equal(await portrait.locator('img.portrait-recovery').count(), 0);
      const waitingLayer = portrait.locator('[data-avatar-slot="eyes"]');
      await waitingLayer.waitFor({ state: 'attached' });
      assert.equal(await waitingLayer.evaluate((img) => getComputedStyle(img.parentElement).opacity), '0');
      delayed.resolve();
      await png(portrait, 'teen-male');
    } else {
      await recovery(portrait, 'teen-male');
      assert.equal(await portrait.locator('[data-avatar-slot]').count(), 0);
    }
    await isolated.close();
  }
  console.log('Teen production browser passed Age Up, exact and substitute portraits, wardrobe, NPC identity, offline reload and whole fallback.');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  const stopped = new Promise((done) => server.close(done));
  server.closeAllConnections();
  await stopped;
  await browser.close();
}
