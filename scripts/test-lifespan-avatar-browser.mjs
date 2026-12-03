import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import { decodeLife } from '../src/database/codec.ts';
import { founderGenetics, inheritPhysicalTraits } from '../src/engine/geneticInheritance.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { applyStyle } from '../src/engine/personalStyle.ts';
import { femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { portraitAge } from '../src/portraits/portraitAge.ts';
import { acknowledgeEvents, saveSlot, startBrowser } from './browserTestSupport.mjs';
import { lifeAt, seedLife, serveBuild } from './lib/lifespan-browser-fixtures.mjs';

const finalBuild = process.env.MORTAL_LIFESPAN_BUILD ?? 'dist/web';
const server = await serveBuild(finalBuild);
const browser = await startBrowser().catch(async (error) => { await server.close(); throw error; });
const output = process.env.MORTAL_LIFESPAN_SCREENSHOTS;
if (output) await mkdir(output, { recursive: true });
const header = (page) => page.getByRole('button', { name: 'Open my profile' }).locator('.portrait[data-avatar-renderer]');
const colors = [['man', 'male', maleAvatarDefaults], ['woman', 'female', femaleAvatarDefaults]];
const url = (id, screen = 'journal') => `${server.origin}#play/${id}/${screen}`;
const control = (page) => page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 90_000 });
const precaches = (page) => page.evaluate(async () => (await caches.keys()).filter((key) => key.startsWith('mortal-web-')));

async function ready(locator, template) {
  await locator.and(locator.page().locator(`[data-avatar-renderer="png"][data-avatar-template="${template}"]`)).waitFor({ timeout: 30_000 });
  assert.ok(await locator.locator('img[data-avatar-slot]').evaluateAll((images) => images.length >= 6 &&
    images.every((image) => image.complete && image.naturalWidth > 0)));
}

async function birthday(page, id, age) {
  await page.getByRole('button', { name: 'Age Up', exact: true }).click();
  await page.waitForFunction(({ id, age }) => new Promise((done) => {
    const opening = indexedDB.open('mortal-web', 1);
    opening.onsuccess = () => {
      const db = opening.result;
      const reading = db.transaction('lives').objectStore('lives').get(id);
      reading.onsuccess = () => { db.close(); done(reading.result?.age === age); };
    };
  }), { id, age });
  await acknowledgeEvents(page, true);
  return decodeLife((await page.evaluate(saveSlot, { id })).payload);
}

async function creation(page) {
  await page.goto(`${server.origin}#new`);
  await page.getByRole('button', { name: 'Start Random Life', exact: true }).click();
  await header(page).waitFor();
  const random = decodeLife((await page.evaluate(saveSlot, { id: new URL(page.url()).hash.split('/')[1] })).payload);
  const { age, gender, appearance, genetics } = random.character;
  assert.equal(age, 0);
  assert.deepEqual(genetics, inheritPhysicalTraits(random.seed, 'self', random.family, gender).genetics);
  assert.equal(appearance.hairColor, genetics.traits.naturalHairColor);
  if (gender !== 'nonbinary') await ready(header(page), gender === 'man' ? 'infant-male' : 'infant-female');
  await page.goto(`${server.origin}#new`);
  await page.getByRole('button', { name: 'Create a Character', exact: true }).click();
  await page.getByLabel('Gender identity').selectOption('woman');
  await page.getByLabel('Hairstyle').selectOption('Bald');
  const birth = page.getByRole('img', { name: 'Portrait preview', exact: true });
  await ready(birth, 'infant-female');
  if (output) await birth.screenshot({ path: join(output, 'infant-female-144.png') });
  await page.getByLabel('Gender identity').selectOption('man');
  await ready(birth, 'infant-male');
  if (output) await birth.screenshot({ path: join(output, 'infant-male-144.png') });
  await page.getByLabel('Gender identity').selectOption('woman');
  assert.deepEqual(await page.getByLabel('Eye shape').locator('option').allTextContents(), ['Almond', 'Round', 'Soft']);
  assert.deepEqual(await page.getByLabel('Freckles').locator('option').allTextContents(), ['None']);
  await page.getByLabel('Eye shape').selectOption('Round');
  await page.getByLabel('Hair color').selectOption('Plum');
  await ready(birth, 'infant-female');
  await ready(page.getByRole('img', { name: 'Adult portrait preview', exact: true }), 'adult-female');
  await page.getByLabel('First name').fill('Iris');
  await page.getByLabel('Last name').fill('Stone');
  await page.getByRole('button', { name: 'Begin Life', exact: true }).click();
  await header(page).waitFor();
  const selected = decodeLife((await page.evaluate(saveSlot, { id: new URL(page.url()).hash.split('/')[1] })).payload).character;
  assert.equal(selected.genetics.origin, 'customized');
  assert.equal(selected.genetics.traits.eyes, 'Round');
  assert.equal(selected.genetics.traits.naturalHairColor, 'Plum');
  assert.equal(selected.appearance.eyes, 'Round');
  await ready(header(page), 'infant-female');
}

async function upgrade(previousBuild) {
  server.use(previousBuild);
  const context = await browser.newContext();
  try {
    let page = await context.newPage();
    await page.goto(server.origin);
    await page.getByRole('button', { name: 'New Life', exact: true }).waitFor();
    const id = 'phase11-existing-life';
    const life = lifeAt(16, 3, 'man');
    life.character.appearance = { ...maleAvatarDefaults };
    await seedLife(page, id, life);
    await page.goto(url(id));
    await header(page).and(page.locator('[data-avatar-renderer="procedural"]')).waitFor();
    await control(page);
    const previous = await precaches(page);
    assert.equal(previous.length, 1);
    const [old] = previous;
    const before = await page.evaluate(saveSlot, { id });
    server.use(finalBuild);
    await page.evaluate(() => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(() => true));
    await page.waitForFunction(async (old) => Boolean((await navigator.serviceWorker.getRegistration())?.waiting) ||
      !(await caches.keys()).includes(old), old, { timeout: 90_000 });
    await page.close();
    page = await context.newPage();
    await page.goto(url(id));
    await control(page);
    await page.waitForFunction(async (old) => {
      const keys = (await caches.keys()).filter((key) => key.startsWith('mortal-web-'));
      return keys.length === 1 && !keys.includes(old);
    }, old, { timeout: 90_000 });
    await ready(header(page), 'child-male');
    assert.deepEqual(await page.evaluate(saveSlot, { id }), before);
    console.log('Phase 11 worker upgraded, obsolete cache removed and the stored life retained identical bytes.');
  } finally { await context.close(); server.use(finalBuild); }
}

async function optionalImageFailure(status) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const id = 'optional-png-fixture';
  const broken = /\/male_child_base-/;
  server.failImages((path) => broken.test(path) ? status : undefined);
  try {
    await page.goto(server.origin);
    await page.getByRole('button', { name: 'New Life', exact: true }).waitFor();
    const life = lifeAt(16, 3, 'man');
    life.character.appearance = { ...maleAvatarDefaults };
    await seedLife(page, id, life);
    await control(page);
    await page.goto(url(id));
    await header(page).and(page.locator('[data-avatar-renderer="procedural"]')).waitFor();
    await header(page).locator(':scope > span[aria-hidden="true"]').waitFor({ state: 'detached' });
    await page.waitForFunction(async (source) => {
      const keys = (await caches.keys()).filter((key) => key.startsWith('mortal-web-'));
      const requests = await (await caches.open(keys[0])).keys();
      return !requests.some(({ url }) => url.includes(source));
    }, '/male_child_base-');
    await context.setOffline(true);
    await page.reload();
    await header(page).and(page.locator('[data-avatar-renderer="procedural"]')).waitFor();
    server.failImages(undefined);
    await context.setOffline(false);
    await page.reload();
    await ready(header(page), 'child-male');
    await context.setOffline(true);
    await page.reload();
    await ready(header(page), 'child-male');
  } finally { server.failImages(undefined); await context.close(); }
}

try {
  const context = await browser.newContext({ viewport: { width: 1180, height: 920 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(server.origin);
  await page.getByRole('button', { name: 'New Life', exact: true }).waitFor();
  const youthOnly = process.env.MORTAL_LIFESPAN_GATE === 'youth';
  if (!youthOnly) await creation(page);
  const boundaries = youthOnly ? [2, 11, 17] : [2, 11, 17, 44, 64];
  const allFixtures = [];
  for (const [gender, suffix, defaults] of colors) {
    for (const age of boundaries) {
      const id = `${suffix}-${age}`;
      const life = lifeAt(16, age, gender);
      const hair = age === 2 && gender === 'woman' ? 'Bald' : defaults.hair;
      life.character.appearance = { ...defaults, beard: undefined, hair, outfit: age === 2 ? 4 : 0, skin: suffix === 'female' ? 5 : 0, aging: 0 };
      if (age >= 5) {
        postTransaction(life, 'Fixture wardrobe budget', 50000, 'other');
        assert.equal(applyStyle(life, { type: 'personal-style', change: 'buy', item: 'french-beret' }), null);
      }
      life.character.genetics = founderGenetics(life.character.appearance, 'customized', life.character.genetics.biologicalParents);
      const restored = importPortableLife(exportPortableLife(life));
      await seedLife(page, id, restored);
      await page.goto(url(id));
      await ready(header(page), `${portraitAge(age)}-${suffix}`);
      const next = await birthday(page, id, age + 1);
      await ready(header(page), `${portraitAge(age + 1)}-${suffix}`);
      assert.deepEqual(next.character.appearance, restored.character.appearance);
      assert.deepEqual(next.character.genetics, restored.character.genetics);
      assert.equal(next.character.firstName, restored.character.firstName);
      assert.deepEqual(next.family.map(({ id }) => id), restored.family.map(({ id }) => id));
      assert.deepEqual(next.personalCare?.style?.owned, restored.personalCare?.style?.owned);
      assert.deepEqual(next.social.parents.self, restored.social.parents.self);
      assert.equal(await header(page).locator('[data-avatar-slot="aging"]').count(), Number(age >= 44));
      const payload = (await page.evaluate(saveSlot, { id })).payload;
      await page.reload();
      await ready(header(page), `${portraitAge(age + 1)}-${suffix}`);
      assert.equal((await page.evaluate(saveSlot, { id })).payload, payload);
      if (output) {
        await page.goto(url(id, 'player-profile'));
        const profile = page.getByRole('img', { name: 'Your portrait', exact: true });
        await ready(profile, `${portraitAge(age + 1)}-${suffix}`);
        assert.equal(await profile.evaluate((node) => node.offsetWidth), 144);
        await profile.screenshot({ path: join(output, `${portraitAge(age + 1)}-${suffix}-144.png`) });
      }
      allFixtures.push({ id, template: `${portraitAge(age + 1)}-${suffix}` });
    }
    const peers = lifeAt(81, 25, gender);
    peers.character.appearance = { ...defaults };
    const candidates = [[1, 'V2 Infant'], [7, 'Prescription Child'], [8, 'Square Child'], [55, 'V2 Mature'], [76, 'V2 Elder']];
    const local = [];
    for (const [age, name] of youthOnly ? candidates.slice(0, 3) : candidates) {
      const person = makeNpc(peers, `npc-stage-${age}`, age, 'Acquaintance', name, { gender });
      if (age === 7 || age === 8) person.appearance = { ...person.appearance,
        accessories: { hat: 'None', glasses: age === 7 ? 'Prescription Frames' : 'Square Frames' } };
      person.friend = true;
      peers.social.people.push(person);
      ensureNpc(peers, person);
      local.push(person);
    }
    const id = `${suffix}-contacts`;
    await seedLife(page, id, peers);
    const before = (await page.evaluate(saveSlot, { id })).payload;
    await page.goto(url(id, 'relationships'));
    for (const person of local) {
      const portrait = page.getByRole('button', { name: person.name, exact: true }).locator('.portrait');
      await ready(portrait, `${portraitAge(person.age)}-${suffix}`);
      assert.equal(await portrait.evaluate((node) => node.offsetWidth), 44);
      if (person.age === 7 || person.age === 8) {
        const resolved = resolvePlayableAvatar(person.appearance, person.age, person.gender, (file) => file, undefined, webAvatarTemplateSupport);
        const glasses = resolved.scene.layers.find(({ slot }) => slot === 'glasses').source;
        assert.match(glasses, person.age === 7 ? /prescription/ : /square_frames/);
        const actual = await portrait.locator('[data-avatar-slot="glasses"]').getAttribute('src');
        const bytes = actual.startsWith('data:') ? Buffer.from(actual.split(',')[1], 'base64') :
          Buffer.from(await (await page.request.get(new URL(actual, server.origin).href)).body());
        assert.deepEqual(bytes, await readFile(new URL(`../assets/avatars/${glasses}`, import.meta.url)));
      }
      if (output) await portrait.screenshot({ path: join(output, `npc-${portraitAge(person.age)}-${suffix}-${person.age}-44.png`) });
    }
    assert.equal((await page.evaluate(saveSlot, { id })).payload, before);
    if (!youthOnly) {
      for (const [hair, dyed, expected] of [[defaults.hair, false, true], [defaults.hair, true, false], ['Bald', false, false]]) {
        const elderId = `${suffix}-${hair.toLowerCase()}-${dyed}`;
        const elder = lifeAt(29, 76, gender);
        elder.character.appearance = { ...defaults, hair, ...(dyed && { dyed }), aging: 0 };
        await seedLife(page, elderId, elder);
        await page.goto(url(elderId));
        await ready(header(page), `elder-${suffix}`);
        assert.equal(await header(page).locator('canvas[data-elder-pigment="true"]').count() > 0, expected);
        if (hair !== 'Bald' && !dyed) {
          await birthday(page, elderId, 77);
          await ready(header(page), `elder-${suffix}`);
          assert.ok(await header(page).locator('canvas[data-elder-pigment="true"]').count());
        }
      }
    }
  }
  if (!youthOnly) {
    for (const age of [24, 55, 76]) {
      const id = `open-neckline-${age}`;
      const life = lifeAt(16, age, 'woman');
      life.character.appearance = { ...femaleAvatarDefaults, skin: 5, aging: 0 };
      postTransaction(life, 'Fixture wardrobe budget', 50000, 'other');
      for (const [item, slot] of [['female-blue-dress', 'outfit'], ['heart-pendant', 'neck']]) {
        assert.equal(applyStyle(life, { type: 'personal-style', change: 'buy', item }), null);
        assert.equal(applyStyle(life, { type: 'personal-style', change: 'wear', item, slot }), null);
      }
      await seedLife(page, id, life);
      await page.goto(url(id, 'player-profile'));
      const profile = page.getByRole('img', { name: 'Your portrait', exact: true });
      await ready(profile, `${portraitAge(age)}-female`);
      const order = await profile.locator('[data-avatar-slot]').evaluateAll((layers) => layers.map((layer) => layer.dataset.avatarSlot));
      assert.ok(order.indexOf('upperBody') >= 0 && order.indexOf('upperBody') < order.indexOf('head'));
      assert.ok(order.indexOf('neckAccessory') > order.indexOf('outfit'));
      if (output) await profile.screenshot({ path: join(output, `${portraitAge(age)}-open-neckline-144.png`) });
    }
    if (output) {
      await page.goto(`${server.origin}#saves`);
      await ready(page.locator('.save-row .portrait[data-avatar-template="elder-female"]').first(), 'elder-female');
      const saved = page.locator('.save-row .portrait[data-avatar-template="elder-female"]').first();
      assert.equal(await saved.evaluate((node) => node.offsetWidth), 36);
      await saved.screenshot({ path: join(output, 'elder-saved-life-36.png') });
    }
  }
  await control(page);
  await context.setOffline(true);
  for (const { id, template } of allFixtures) {
    await page.goto(url(id));
    await page.reload();
    await ready(header(page), template);
  }
  await context.setOffline(false);
  for (const [gender, suffix, defaults] of colors) {
    const id = `${suffix}-sharp-infant`;
    const life = lifeAt(82, 0, gender);
    life.character.appearance = { ...defaults, hair: 'Bald', eyes: 'Sharp' };
    await seedLife(page, id, life);
    await page.goto(url(id));
    await header(page).and(page.locator('[data-avatar-renderer="procedural"]')).waitFor();
    assert.equal(await header(page).locator('[data-avatar-slot]').count(), 0);
  }
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`${allFixtures.length} production birthdays, portable saves, reloads and offline portraits passed. Mixed-age V2 rows, Child eyewear and Infant fallback passed.`);
  if (!youthOnly && process.env.MORTAL_LIFESPAN_BASELINE_WEB) await upgrade(process.env.MORTAL_LIFESPAN_BASELINE_WEB);
  if (!youthOnly && finalBuild === 'dist/web') {
    await optionalImageFailure(404);
    await optionalImageFailure(200);
    console.log('Missing and corrupt optional PNGs preserved the offline shell and recovered after an online reload.');
  }
} finally { await browser.close(); await server.close(); }
