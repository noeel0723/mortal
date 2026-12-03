import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { creationAppearance } from '../src/engine/appearance.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { saveSlot, startBrowser, url } from './browserTestSupport.mjs';

const browser = await startBrowser();
const output = process.env.MORTAL_PORTRAIT_SCREENSHOTS;
const wantedFrontHair = /hair_infant_female_tousled_front\.hair-ink[^/]*\.png(?:\?|$)/;
const dev = process.env.MORTAL_PORTRAIT_DEV === '1';
if (output) await mkdir(output, { recursive: true });

const preview = (page, age) => page.getByRole('img', { name: age === 0 ? 'Portrait preview' : 'Adult portrait preview', exact: true });
const field = (page, name) => page.getByRole('combobox', { name });
const custom = (page) => page.goto(new URL('#custom', url).href);

async function checkPreview(page, age, gender, changes = {}) {
  const appearance = { ...creationAppearance, ...changes };
  const scene = resolvePlayableAvatar(appearance, age, gender, (file) => file, undefined, webAvatarTemplateSupport);
  assert.equal(scene.mode, 'png', JSON.stringify(scene.issues));
  const locator = preview(page, age).and(page.locator(`[data-avatar-renderer="png"][data-avatar-template="${scene.templateId}"]`));
  const expected = scene.scene.layers.filter(({ pigment }) => !pigment).map(({ slot, source }) => ({
    slot, stem: source.split('/').at(-1).replace(/\.png$/, ''),
  }));
  const actual = await locator.evaluate(async (node) => {
    const layers = [...node.querySelectorAll('img[data-avatar-slot]')];
    await Promise.all(layers.map((image) => image.decode()));
    return {
      layers: layers.map((image) => ({ slot: image.dataset.avatarSlot, source: decodeURIComponent(new URL(image.src).pathname).split('/').at(-1),
        complete: image.complete && image.naturalWidth > 0, sampling: getComputedStyle(image).imageRendering })),
      diagnostics: node.dataset.avatarState,
      requiredLayers: node.dataset.avatarRequiredLayers,
      width: node.offsetWidth,
      height: node.offsetHeight,
    };
  });
  assert.deepEqual(actual.layers.map(({ slot }) => slot), expected.map(({ slot }) => slot));
  for (const [i, layer] of actual.layers.entries()) {
    assert.ok(layer.source?.startsWith(expected[i].stem), `Wrong file for ${layer.slot}: ${layer.source}`);
    assert.equal(layer.complete, true);
    assert.equal(layer.sampling, 'pixelated');
  }
  assert.equal(actual.width, 128);
  assert.equal(actual.height, actual.width);
  assert.equal(actual.diagnostics, dev ? 'ready' : undefined);
  assert.equal(actual.requiredLayers, dev ? String(scene.scene.layers.length) : undefined);
  return locator;
}

async function checkDefaultWoman(page) {
  for (const [label, value] of [['Gender identity', 'woman'], ['Hairstyle', 'Tousled'], ['Hair color', 'Ink'], ['Eye shape', 'Almond'], ['Eye color', 'Blue']]) {
    assert.equal(await field(page, label).inputValue(), value);
  }
  const birth = await checkPreview(page, 0, 'woman');
  const adult = await checkPreview(page, 24, 'woman');
  assert.equal(await birth.locator('img[data-avatar-slot]').count(), 9);
  assert.equal(await adult.locator('img[data-avatar-slot]').count(), 9);
  assert.match(await adult.locator('[data-avatar-slot="frontHair"]').getAttribute('src'), /short_wolfcut_front\.hair-ink/);
  assert.match(await adult.locator('[data-avatar-slot="backHair"]').getAttribute('src'), /short_wolfcut_back\.hair-ink/);
  assert.equal(await page.getByText('As an adult · Short Wolf Cut', { exact: true }).count(), 1);
}

async function happyPath(page) {
  const badResponses = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    if (/\.png$/i.test(new URL(response.url()).pathname) && response.status() >= 400) badResponses.push(response.url());
  });
  await custom(page);
  await checkDefaultWoman(page);
  assert.deepEqual(await field(page, 'Gender identity').locator('option').evaluateAll((nodes) => nodes.map((node) => node.value)), ['woman', 'man']);
  if (output) await page.locator('.portrait-previews').screenshot({ path: join(output, 'after-custom-female.png') });
  for (const gender of ['woman', 'man']) {
    await field(page, 'Gender identity').selectOption(gender);
    for (const hair of ['Bald', 'Crop', 'Sweep', 'Tousled']) {
      await field(page, 'Hairstyle').selectOption(hair);
      await checkPreview(page, 0, gender, { hair });
      await checkPreview(page, 24, gender, { hair });
    }
    if (output && gender === 'man') await page.locator('.portrait-previews').screenshot({ path: join(output, 'after-custom-male.png') });
  }

  let requested;
  const requestStarted = new Promise((resolve) => { requested = resolve; });
  let release;
  const continueRequest = new Promise((resolve) => { release = resolve; });
  let completed;
  const oldRequestFinished = new Promise((resolve) => { completed = resolve; });
  await page.route(/hair_infant_male_tousled_front\.hair-honey[^/]*\.png/, async (route) => {
    requested();
    try {
      await continueRequest;
      await route.fulfill({ status: 503, body: 'Old portrait request failed' });
    } catch {
      // Chromium can cancel the request once the old scene is replaced.
    } finally { completed(); }
  });
  try {
    const oldRequest = page.waitForRequest(/hair_infant_male_tousled_front\.hair-honey[^/]*\.png/);
    await field(page, 'Hair color').selectOption('Honey');
    await oldRequest;
    await requestStarted;
    await field(page, 'Hairstyle').selectOption('Sweep');
    await field(page, 'Gender identity').selectOption('woman');
    await field(page, 'Eye color').selectOption('Violet');
    await field(page, 'Hairstyle').selectOption('Tousled');
    await field(page, 'Hair color').selectOption('Ink');
    await field(page, 'Eye color').selectOption('Blue');
    await checkDefaultWoman(page);
  } finally { release(); }
  await oldRequestFinished;
  await checkDefaultWoman(page);
  assert.deepEqual(errors, []);
  assert.deepEqual(badResponses.filter((path) => !path.includes('hair_infant_male_tousled_front.hair-honey')), []);
}

async function loadFailure(page, persistent) {
  const requests = [];
  await page.route(wantedFrontHair, (route) => {
    const uri = new URL(route.request().url());
    requests.push(uri.searchParams.has('mortal-avatar-retry'));
    if (requests.length > 1 && !persistent) return route.continue();
    return route.fulfill({ status: persistent ? 200 : 503, contentType: 'image/png', body: 'Invalid PNG fixture' });
  });
  await custom(page);
  if (persistent) {
    const infant = preview(page, 0);
    await infant.waitFor();
    await infant.locator(':scope > span[aria-hidden="true"]').waitFor({ state: 'detached' });
    assert.equal(await infant.getAttribute('data-avatar-renderer'), 'png');
    assert.equal(await infant.getAttribute('data-avatar-template'), 'infant-female');
    assert.equal(await infant.getAttribute('data-avatar-state'), 'fallback-image');
    const recovery = infant.locator('img.portrait-recovery[src^="data:image/png"]');
    assert.equal(await recovery.evaluate(async (image) => { await image.decode(); return image.naturalWidth; }), 120);
    if (dev) {
      assert.equal(await infant.getAttribute('data-avatar-target-template'), 'infant-female');
      assert.match(await infant.getAttribute('data-avatar-issue'), /hair_infant_female_tousled_front/);
    }
    await checkPreview(page, 24, 'woman');
    await field(page, 'Hairstyle').selectOption('Bald');
    await checkPreview(page, 0, 'woman', { hair: 'Bald' });
  } else {
    await checkDefaultWoman(page);
    assert.match(await preview(page, 0).locator('[data-avatar-slot="frontHair"]').getAttribute('src'), /mortal-avatar-retry=1/);
  }
  assert.deepEqual(requests, [false, true]);
}

async function skinTones(page) {
  for (const gender of ['woman', 'man']) {
    await custom(page);
    await field(page, 'Gender identity').selectOption(gender);
    for (let skin = 0; skin <= 5; skin++) {
      const tone = page.getByRole('radio', { name: `Skin tone ${skin + 1} of 6`, exact: true });
      await tone.check();
      assert.ok(await tone.isChecked());
      await checkPreview(page, 0, gender, { skin });
      await checkPreview(page, 24, gender, { skin });
      if (output && gender === 'woman' && (skin === 0 || skin === 5)) {
        await page.locator('.portrait-previews').screenshot({ path: join(output, `custom-skin-${skin}.png`) });
        if (skin === 5) await page.getByRole('group', { name: 'Skin tone', exact: true }).screenshot({ path: join(output, 'skin-tone-controls.png') });
      }
      if ((skin % 2 === 0) !== (gender === 'woman')) continue;
      await page.getByLabel('First name').fill('Mira');
      await page.getByLabel('Last name').fill('Vale');
      await page.getByRole('button', { name: 'Begin Life', exact: true }).click();
      const template = gender === 'woman' ? 'infant-female' : 'infant-male';
      const head = page.getByRole('button', { name: 'Open my profile' })
        .locator(`[data-avatar-template="${template}"][data-avatar-renderer="png"] [data-avatar-slot="head"]`);
      const scene = resolvePlayableAvatar({ ...creationAppearance, skin }, 0, gender, (file) => file, undefined, webAvatarTemplateSupport);
      const headFile = scene.scene.layers.find(({ slot }) => slot === 'head').source.split('/').at(-1).replace(/\.png$/, '');
      assert.ok(decodeURIComponent(new URL(await head.getAttribute('src'), page.url()).pathname).split('/').at(-1).startsWith(headFile));
      const id = new URL(page.url()).hash.split('/')[1];
      const saved = JSON.parse((await page.evaluate(saveSlot, { id })).payload);
      assert.equal(saved.character.appearance.skin, skin);
      assert.equal(saved.character.genetics.traits.skin, skin);
      assert.equal(saved.character.genetics.origin, 'customized');
      assert.deepEqual(saved.character.genetics.biologicalParents, saved.family.map(({ id }) => id));
      if (saved.family.length === 2) {
        const parents = saved.family.map(({ genetics }) => genetics.traits.skin);
        assert.ok(Math.min(...parents) <= skin && skin <= Math.max(...parents));
      }
      await page.reload();
      await head.waitFor();
      assert.equal(JSON.parse((await page.evaluate(saveSlot, { id })).payload).character.appearance.skin, skin);
      await custom(page);
      await field(page, 'Gender identity').selectOption(gender);
    }
  }
}

try {
  for (const test of [happyPath, (page) => loadFailure(page, false), (page) => loadFailure(page, true), skinTones]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    try {
      page.setDefaultTimeout(30_000);
      await test(page);
    } finally { await page.close(); }
  }
  console.log(`Custom Life ${dev ? 'Vite development' : 'production'}: both genders, four hairstyles, six skin tones and saved family phenotypes passed. Exact Female Ink/Blue portrait, stale requests, retry and complete fallback also passed.`);
} finally { await browser.close(); }
