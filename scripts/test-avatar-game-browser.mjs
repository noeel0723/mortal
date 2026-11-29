import assert from 'node:assert/strict';
import { createLife } from '../src/engine/create.ts';
import { newWorld } from '../src/engine/world.ts';
import { maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { saveSlot, startBrowser, url } from './browserTestSupport.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const png = page.locator('[data-avatar-renderer="png"]');
  const id = 'avatar-modular-game';
  const life = createLife(1);
  const { character } = life;
  character.age = 19;
  character.gender = 'man';
  character.appearance = { ...maleAvatarDefaults };
  life.year += character.age;
  life.family.forEach((person) => { person.age += character.age; });
  const father = life.family.find(({ role }) => role === 'Father');
  father.appearance = { ...maleAvatarDefaults, hair: 'Low Fade', hairColor: 'Honey', eyes: 'Sharp', eyeColor: 'Green', outfit: 1, skin: 3, background: 4 };
  life.world = newWorld(life.seed, life.year, true);
  await page.goto(url);
  await click('New Life');
  await page.evaluate(saveSlot, { id, entry: { id, name: `${character.firstName} ${character.lastName}`,
    city: character.city, age: character.age, year: life.year, completed: false, revision: 0, updatedAt: Date.now(), payload: JSON.stringify(life) } });
  await page.goto(new URL(`#play/${id}/journal`, url).href);

  async function checkPortrait(portrait, slots = 9) {
    await portrait.and(png).waitFor();
    assert.equal(await portrait.locator('[data-avatar-slot]').count(), slots);
    assert.ok(await portrait.locator('[data-avatar-slot]').evaluateAll((layers) =>
      layers.every((image) => image.complete && image.naturalWidth > 0)));
    assert.ok(await portrait.evaluate((node) => node.offsetWidth === node.offsetHeight && node.offsetWidth > 0));
  }

  const header = page.getByRole('button', { name: 'Open my profile' }).locator('.portrait');
  await checkPortrait(header);
  assert.match(await header.locator('[data-avatar-slot="eyes"]').getAttribute('src'), /eyes_male_almond_amber/);
  assert.equal(await header.locator('[data-avatar-slot="eyes"]').getAttribute('src').then((src) => src.includes('.eye-')), false);
  await click('Open my profile');
  const profile = page.getByRole('img', { name: 'Your portrait', exact: true });
  await checkPortrait(profile);
  assert.equal(await profile.evaluate((node) => node.offsetWidth), 144);
  if (process.env.MORTAL_CAPTURE_AVATAR) await profile.screenshot({ path: '.expo/web-qa/modular-avatar-game-profile.png' });
  await page.goto(new URL(`#play/${id}/relationships`, url).href);
  const relationship = page.getByRole('button', { name: new RegExp(father.name) }).locator('.relationship-avatar .portrait');
  await checkPortrait(relationship, 8);
  assert.equal(await relationship.evaluate((node) => node.offsetWidth), 44);
  assert.match(await relationship.locator('[data-avatar-slot="frontHair"]').getAttribute('src'), /hair-honey/);
  assert.match(await relationship.locator('[data-avatar-slot="eyes"]').getAttribute('src'), /sharp_amber\.eye-green/);
  assert.match(await relationship.locator('[data-avatar-slot="outfit"]').getAttribute('src'), /outfit_male_blue_layers/);
  await page.goto(new URL(`#play/${id}/journal`, url).href);
  await click('Activities');
  await click('Change Hairstyle');
  const editor = page.getByRole('img', { name: 'Portrait preview', exact: true });
  await checkPortrait(editor);
  await page.getByLabel('Hair color').selectOption('Plum');
  await checkPortrait(editor);
  assert.match(await editor.locator('[data-avatar-slot="backHair"]').getAttribute('src'), /hair-plum/);
  await page.getByLabel('Hairstyle').selectOption('Bob');
  assert.match(await editor.getAttribute('src'), /^data:image\/png/);
  await page.getByLabel('Hairstyle').selectOption('Mullet');
  await checkPortrait(editor);
  assert.match(await editor.locator('[data-avatar-slot="frontHair"]').getAttribute('src'), /mullet_front\.hair-plum/);
  assert.match(await editor.locator('[data-avatar-slot="backHair"]').getAttribute('src'), /mullet_back\.hair-plum/);
  await click('Save Hairstyle');
  await page.waitForURL(`**/#play/${id}/activities`);
  await page.reload();
  await checkPortrait(header);
  assert.match(await header.locator('[data-avatar-slot="eyebrows"]').getAttribute('src'), /hair-plum/);
  const saved = JSON.parse((await page.evaluate(saveSlot, { id })).payload).character.appearance;
  assert.deepEqual([saved.hair, saved.hairColor], ['Mullet', 'Plum']);

  if (process.env.MORTAL_TEST_OFFLINE) {
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active));
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await page.context().setOffline(true);
    await page.reload();
    await checkPortrait(header);
    await page.goto(new URL(`#play/${id}/relationships`, url).href);
    await checkPortrait(relationship, 8);
    await page.context().setOffline(false);
  }

  const failed = process.env.MORTAL_TEST_OFFLINE ?
    await browser.newContext({ serviceWorkers: 'block', storageState: await page.context().storageState({ indexedDB: true }) }) : undefined;
  try {
    const broken = failed ? await failed.newPage() : page;
    broken.setDefaultTimeout(15000);
    let aborted = 0;
    await broken.route(/hair_male_mullet_back\.hair-plum/, (route) => {
      if (route.request().resourceType() !== 'image') return route.continue();
      aborted++;
      return route.abort();
    });
    await broken.goto(new URL(`#play/${id}/journal`, url).href);
    if (!failed) await broken.reload();
    const failedPortrait = broken.getByRole('button', { name: 'Open my profile' }).locator('.portrait[data-avatar-renderer="procedural"]');
    await failedPortrait.locator('img.portrait[src^="data:image/png"]').waitFor();
    await broken.waitForFunction(() => {
      const header = document.querySelector('.profile-portrait-button');
      return header?.querySelector('img[src^="data:image/png"]') && !header.querySelector('[data-avatar-slot]');
    });
    assert.ok(aborted > 0);
  } finally {
    await failed?.close();
  }
  assert.deepEqual(errors, []);
  console.log(`Game avatar passed in the header, 144px My Profile, 44px relationship portraits, hairstyle preview, save/reload, and whole-portrait fallback on image failure.${process.env.MORTAL_TEST_OFFLINE ? ' Production offline reload passed.' : ''}`);
} finally {
  await browser.close();
}
