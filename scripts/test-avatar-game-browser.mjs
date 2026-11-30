import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { startIllness } from '../src/engine/health.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { styleQuote } from '../src/engine/personalStyle.ts';
import { newWorld } from '../src/engine/world.ts';
import { femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { acknowledgeEvents, saveSlot, startBrowser, url } from './browserTestSupport.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage(process.env.MORTAL_AVATAR_DESKTOP_ONLY ? { viewport: { width: 1180, height: 900 } } :
    { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const png = page.locator('[data-avatar-renderer="png"]');
  const id = 'avatar-modular-game';
  const life = createLife(1);
  const { character } = life;
  character.age = 19;
  character.gender = 'man';
  character.attributes.health = 95;
  character.appearance = { ...maleAvatarDefaults, eyes: 'Round', eyeColor: 'Blue', eyebrows: 'Arched',
    nose: 'Upturned', mouth: 'Smile', beard: 'Light Stubble', freckles: 'Freckles', skin: 4 };
  life.year += character.age;
  life.family.forEach((person) => { person.age += character.age; });
  const father = life.family.find(({ role }) => role === 'Father');
  const mother = life.family.find(({ role }) => role === 'Mother');
  mother.age = 39;
  mother.appearance = { ...femaleAvatarDefaults };
  father.appearance = { ...maleAvatarDefaults, hair: 'Low Fade', hairColor: 'Honey', eyes: 'Soft', eyeColor: 'Green', outfit: 1,
    skin: 3, background: 4, mouth: 'Full', beard: 'Short Beard', eyebrows: 'Straight', nose: 'Wide',
    accessories: { hat: 'Fedora', glasses: 'Cat-Eye Frames' }, wear: { outfit: 'manchester-united' } };
  life.world = newWorld(life.seed, life.year, true);
  postTransaction(life, 'Test savings', 50000, 'other');
  startIllness(life, 'vision-limitation', undefined, undefined, false);
  const candidate = makeNpc(life, 'npc-avatar-browser-date', 22, 'Acquaintance', 'Robin Vale');
  candidate.gender = 'man';
  candidate.appearance = { ...maleAvatarDefaults, hair: 'Curtains', eyes: 'Soft', mouth: 'Small', beard: 'Goatee', freckles: 'Freckles' };
  life.social.people.push(candidate);
  ensureNpc(life, candidate);
  const payload = JSON.stringify(life);
  decodeLife(payload);
  await page.goto(url);
  await click('New Life');
  await page.evaluate(saveSlot, { id, entry: { id, name: `${character.firstName} ${character.lastName}`,
    city: character.city, age: character.age, year: life.year, completed: false, revision: 0, updatedAt: Date.now(), payload } });
  await page.goto(new URL(`#play/${id}/journal`, url).href);

  async function checkPortrait(portrait, slots = 11) {
    await portrait.and(png).waitFor();
    assert.equal(await portrait.locator('[data-avatar-slot]').count(), slots);
    assert.ok(await portrait.locator('[data-avatar-slot]').evaluateAll((layers) =>
      layers.every((image) => image.complete && image.naturalWidth > 0)));
    assert.ok(await portrait.evaluate((node) => node.offsetWidth === node.offsetHeight && node.offsetWidth > 0));
  }
  async function checkLayer(portrait, slot, directory, name) {
    const src = await portrait.locator(`[data-avatar-slot="${slot}"]`).getAttribute('src');
    if (src.startsWith('data:')) {
      const file = readFileSync(new URL(`../assets/avatars/layers/${directory}/${name}.png`, import.meta.url));
      assert.equal(src, `data:image/png;base64,${file.toString('base64')}`);
    } else assert.ok(src.includes(name), src);
  }

  const header = page.getByRole('button', { name: 'Open my profile' }).locator('.portrait');
  await checkPortrait(header);
  assert.match(await header.locator('[data-avatar-slot="eyes"]').getAttribute('src'), /eyes_male_round_amber\.eye-blue/);
  await checkLayer(header, 'facialHair', 'aligned', 'facial_hair_male_light_stubble');
  assert.match(await header.locator('[data-avatar-slot="freckles"]').getAttribute('src'), /freckles_male_natural\.skin-4/);
  await click('Open my profile');
  const profile = page.getByRole('img', { name: 'Your portrait', exact: true });
  await checkPortrait(profile);
  assert.equal(await profile.evaluate((node) => node.offsetWidth), 144);
  if (process.env.MORTAL_CAPTURE_AVATAR) await profile.screenshot({ path: '.expo/web-qa/male-face-game-profile.png' });
  await page.goto(new URL(`#play/${id}/relationships`, url).href);
  const relationship = page.getByRole('button', { name: new RegExp(father.name) }).locator('.relationship-avatar .portrait');
  await checkPortrait(relationship, 11);
  const femaleRelationship = page.getByRole('button', { name: new RegExp(mother.name) })
    .locator('.relationship-avatar');
  await femaleRelationship.locator('img.portrait[src^="data:image/png"]').waitFor();
  assert.equal(await femaleRelationship.locator('[data-avatar-slot]').count(), 0);
  assert.equal(await relationship.evaluate((node) => node.offsetWidth), 44);
  assert.match(await relationship.locator('[data-avatar-slot="frontHair"]').getAttribute('src'), /hair-honey/);
  assert.match(await relationship.locator('[data-avatar-slot="eyes"]').getAttribute('src'), /soft_amber\.eye-green/);
  await checkLayer(relationship, 'outfit', 'aligned', 'outfit_male_wardrobe_manchester_united');
  await checkLayer(relationship, 'headwear', 'aligned', 'headwear_male_basic_fedora');
  await checkLayer(relationship, 'glasses', 'aligned', 'eyewear_male_basic_cat_eye');
  await page.goto(new URL(`#play/${id}/dating-profiles`, url).href);
  const datingPortrait = page.getByRole('button', { name: candidate.name, exact: true }).locator('.portrait');
  await checkPortrait(datingPortrait, 10);
  await checkLayer(datingPortrait, 'facialHair', 'aligned', 'facial_hair_male_goatee');
  await page.goto(new URL(`#play/${id}/plastic-surgery`, url).href);
  await click('Nose Reshaping');
  const procedure = page.getByRole('img', { name: 'Requested shape preview' });
  await page.getByRole('combobox', { name: /^Requested Shape/ }).selectOption('Wide');
  await checkPortrait(procedure);
  await checkLayer(procedure, 'nose', 'palettes', 'nose_male_wide.skin-4');
  await checkLayer(procedure, 'facialHair', 'aligned', 'facial_hair_male_light_stubble');
  await click('Close Nose Reshaping');
  await page.goto(new URL(`#play/${id}/activities`, url).href);
  await click('Barbershop & Salon');
  await click('Beard Grooming');
  const beardDialog = page.getByRole('dialog', { name: 'Beard Grooming' });
  await beardDialog.getByLabel('Selection').selectOption('Full Beard');
  const salon = beardDialog.getByRole('img', { name: 'Style preview' });
  await checkPortrait(salon);
  await checkLayer(salon, 'facialHair', 'aligned', 'facial_hair_male_full_beard');
  await beardDialog.getByLabel('Selection').selectOption('Clean Shaven');
  await checkPortrait(salon, 10);
  await click('Close Beard Grooming');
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
  assert.deepEqual([saved.hair, saved.hairColor, saved.eyes, saved.mouth, saved.beard, saved.freckles],
    ['Mullet', 'Plum', 'Round', 'Smile', 'Light Stubble', 'Freckles']);

  const readLife = async () => JSON.parse((await page.evaluate(saveSlot, { id })).payload);
  await click('Wardrobe');
  await click('Change Basic Outfit');
  const basic = page.getByRole('dialog', { name: 'Change Basic Outfit' });
  await basic.getByLabel('Selection').selectOption({ label: 'Denim Jacket' });
  const basicPreview = basic.getByRole('img', { name: 'Style preview' });
  await checkPortrait(basicPreview);
  await checkLayer(basicPreview, 'outfit', 'aligned', 'outfit_male_basic_denim_jacket');
  await click('Confirm');
  await basic.waitFor({ state: 'hidden' });
  assert.equal((await readLife()).character.bank, character.bank);
  const item = 'ferrari-jacket';
  const fee = styleQuote(life, { type: 'personal-style', change: 'buy', item }).fee;
  const jacket = 'Ferrari Racing Jacket';
  const wardrobe = page.getByRole('dialog', { name: jacket });
  await click(jacket);
  const jacketPreview = wardrobe.getByRole('img', { name: 'Style preview' });
  await checkPortrait(jacketPreview);
  await checkLayer(jacketPreview, 'outfit', 'aligned', 'outfit_male_wardrobe_ferrari_jacket');
  await click('Buy for Wardrobe');
  await wardrobe.waitFor({ state: 'hidden' });
  const purchased = await readLife();
  assert.equal(purchased.personalCare.style.owned[item].paid, fee);
  assert.equal(purchased.character.bank, character.bank - fee);
  assert.equal(purchased.character.appearance.wear?.outfit, undefined);
  const equipJacket = async () => {
    await click(jacket);
    await click('Equip');
    await wardrobe.waitFor({ state: 'hidden' });
  };
  await equipJacket();
  assert.equal(decodeLife(JSON.stringify(await readLife())).character.appearance.wear?.outfit, item);
  await checkPortrait(header);
  await checkLayer(header, 'outfit', 'aligned', 'outfit_male_wardrobe_ferrari_jacket');
  await page.reload();
  await checkPortrait(header);
  await checkLayer(header, 'outfit', 'aligned', 'outfit_male_wardrobe_ferrari_jacket');
  assert.equal((await readLife()).character.appearance.outfit, 3);
  await click('Back to Activities');
  await click('My Appearance');
  const currentStyle = page.getByRole('img', { name: 'Current portrait' });
  await checkPortrait(currentStyle);
  await checkLayer(currentStyle, 'collar', 'aligned', 'collar_male_wardrobe_ferrari_jacket');
  if (process.env.MORTAL_CAPTURE_AVATAR) await currentStyle.screenshot({ path: '.expo/web-qa/male-wardrobe-game-profile.png' });
  await click('Back to Activities');
  await click('Wardrobe');
  await click(jacket);
  await click('Unequip');
  await wardrobe.waitFor({ state: 'hidden' });
  await checkPortrait(header);
  await checkLayer(header, 'outfit', 'aligned', 'outfit_male_basic_denim_jacket');
  assert.equal((await readLife()).character.bank, character.bank - fee);
  await equipJacket();

  await page.goto(new URL(`#play/${id}/activities`, url).href);
  await click('Accessories');
  const accessoryPreview = page.getByRole('img', { name: 'Accessory preview', exact: true });
  const hats = page.getByLabel('Hat', { exact: true });
  const eyewear = page.getByLabel('Glasses', { exact: true });
  await hats.selectOption('Black Cap');
  await eyewear.selectOption('Square Frames');
  assert.ok(await eyewear.locator('option[value="Prescription Frames"]').isDisabled());
  await checkPortrait(accessoryPreview, 13);
  await checkLayer(accessoryPreview, 'headwear', 'aligned', 'headwear_male_basic_black_cap');
  await click('Save Accessories');
  await checkPortrait(header, 13);
  await checkLayer(header, 'glasses', 'aligned', 'eyewear_male_basic_square_frames');
  const shopName = 'Ferrari Racing Cap';
  const shopId = 'ferrari-racing-cap';
  const shop = page.getByRole('dialog', { name: shopName });
  await click('Accessory Shop');
  await click(shopName);
  const shopPreview = shop.getByRole('img', { name: 'Style preview' });
  await checkPortrait(shopPreview, 13);
  await checkLayer(shopPreview, 'headwear', 'aligned', 'headwear_male_wardrobe_ferrari');
  await click('Buy Accessory');
  await shop.waitFor({ state: 'hidden' });
  const hatFee = styleQuote(life, { type: 'personal-style', change: 'buy', item: shopId }).fee;
  assert.equal((await readLife()).personalCare.style.owned[shopId].paid, hatFee);
  assert.equal((await readLife()).character.bank, character.bank - fee - hatFee);
  await click(shopName);
  await click('Equip');
  await shop.waitFor({ state: 'hidden' });
  await page.reload();
  await checkPortrait(header, 13);
  await checkLayer(header, 'headwear', 'aligned', 'headwear_male_wardrobe_ferrari');
  await click('Open my profile');
  await checkPortrait(profile, 13);
  if (process.env.MORTAL_CAPTURE_AVATAR) await profile.screenshot({ path: '.expo/web-qa/male-accessories-game-profile.png' });
  await page.goto(new URL(`#play/${id}/activities`, url).href);
  await click('Accessories');
  await click('Accessory Shop');
  await click(shopName);
  await click('Unequip');
  await shop.waitFor({ state: 'hidden' });
  await checkLayer(header, 'headwear', 'aligned', 'headwear_male_basic_black_cap');
  await page.goto(new URL(`#play/${id}/activities`, url).href);
  await click('Accessories');
  await hats.selectOption('None');
  await checkPortrait(accessoryPreview, 12);
  assert.equal(await accessoryPreview.locator('[data-avatar-slot="frontHair"]').evaluate((img) => getComputedStyle(img).clipPath), 'none');
  assert.equal((await readLife()).character.appearance.hair, 'Mullet');

  if (process.env.MORTAL_TEST_OFFLINE) {
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active));
    await page.reload();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await page.context().setOffline(true);
    await page.reload();
    await checkPortrait(header, 13);
    await checkLayer(header, 'outfit', 'aligned', 'outfit_male_wardrobe_ferrari_jacket');
    await checkLayer(header, 'headwear', 'aligned', 'headwear_male_basic_black_cap');
    await checkLayer(header, 'glasses', 'aligned', 'eyewear_male_basic_square_frames');
    await page.goto(new URL(`#play/${id}/relationships`, url).href);
    await checkPortrait(relationship, 11);
    await page.context().setOffline(false);
  }

  await page.goto(new URL(`#play/${id}/activities`, url).href);
  await click('Doctors');
  await click('Optometrist');
  await click('Book Eye Exam');
  await page.locator('dialog[data-life-event][open]').waitFor();
  await acknowledgeEvents(page);
  await click('Optometrist');
  await click('Get Prescription Frames');
  await page.locator('dialog[data-life-event][open]').waitFor();
  await acknowledgeEvents(page);
  await page.goto(new URL(`#play/${id}/accessories`, url).href);
  assert.equal(await eyewear.locator('option[value="Prescription Frames"]').isDisabled(), false);
  await eyewear.selectOption('Prescription Frames');
  await checkPortrait(accessoryPreview, 13);
  await checkLayer(accessoryPreview, 'glasses', 'aligned', 'eyewear_male_basic_prescription');
  await click('Save Accessories');
  await checkPortrait(header, 13);
  assert.equal((await readLife()).character.appearance.accessories.glasses, 'Prescription Frames');
  await click('Accessory Shop');
  await click('Amber Ear Clips');
  const amber = page.getByRole('dialog', { name: 'Amber Ear Clips' });
  await checkPortrait(amber.getByRole('img', { name: 'Style preview' }), 14);
  await click('Buy Accessory');
  await amber.waitFor({ state: 'hidden' });
  await click('Amber Ear Clips');
  await click('Equip');
  await amber.waitFor({ state: 'hidden' });
  await page.goto(new URL(`#play/${id}/activities`, url).href);
  await click('Tattoo & Piercing');
  await click('Fern Sprig');
  const fern = page.getByRole('dialog', { name: 'Fern Sprig' });
  const fernPreview = fern.getByRole('img', { name: 'Style preview' });
  await checkPortrait(fernPreview, 15);
  await checkLayer(fernPreview, 'tattoo', 'aligned', 'tattoo_male_fern_sprig');
  await click('Add Tattoo');
  await page.locator('dialog[data-life-event][open]').waitFor();
  await acknowledgeEvents(page);
  await page.reload();
  await checkPortrait(header, 15);
  const updated = (await readLife()).character.appearance;
  assert.deepEqual([updated.wear.ear, updated.tattoo], ['seed-earclips', 'sprig']);
  await page.goto(new URL(`#play/${id}/activities`, url).href);
  await click('Beauty & Grooming');
  await click('Makeup & Styling');
  const makeup = page.getByRole('dialog', { name: 'Makeup & Styling' });
  const makeupPreview = makeup.getByRole('img', { name: 'Style preview' });
  await checkPortrait(makeupPreview, 16);
  await checkLayer(makeupPreview, 'makeup', 'aligned', 'makeup_male_natural');
  await makeup.getByRole('button', { name: 'Makeup & Styling', exact: true }).click();
  await makeup.waitFor({ state: 'hidden' });
  await page.locator('dialog[data-life-event][open]').waitFor();
  await acknowledgeEvents(page);
  assert.equal((await readLife()).character.appearance.makeup, true);
  await click('Open my profile');
  await checkPortrait(profile, 16);
  await checkLayer(profile, 'makeup', 'aligned', 'makeup_male_natural');
  if (process.env.MORTAL_TEST_OFFLINE) {
    await page.context().setOffline(true);
    await page.reload();
    await checkPortrait(header, 16);
    await checkLayer(header, 'glasses', 'aligned', 'eyewear_male_basic_prescription');
    await checkLayer(header, 'makeup', 'aligned', 'makeup_male_natural');
    await page.context().setOffline(false);
  }

  const failed = process.env.MORTAL_TEST_OFFLINE ?
    await browser.newContext({ serviceWorkers: 'block', storageState: await page.context().storageState({ indexedDB: true }) }) : undefined;
  try {
    const broken = failed ? await failed.newPage() : page;
    broken.setDefaultTimeout(15000);
    let aborted = 0;
    await broken.route(/collar_male_wardrobe_ferrari_jacket/, (route) => {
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
  console.log(`Game avatar passed in the header, My Profile, Relationships, Wardrobe, Body Art, Optometrist, and makeup, with purchase, equip, save/reload, unequip, and missing-collar fallback.${process.env.MORTAL_TEST_OFFLINE ? ' Production offline reload passed.' : ''}`);
} finally {
  await browser.close();
}
