import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { startIllness } from '../src/engine/health.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { styleQuote } from '../src/engine/personalStyle.ts';
import { newWorld } from '../src/engine/world.ts';
import { femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { acknowledgeEvents, saveSlot, openPlayPage, startBrowser, url } from './browserTestSupport.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({
    ...(process.env.MORTAL_AVATAR_DESKTOP_ONLY ? { viewport: { width: 1180, height: 900 } } :
      { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
    serviceWorkers: process.env.MORTAL_TEST_OFFLINE ? 'allow' : 'block',
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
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
  mother.gender = 'woman';
  mother.appearance = { ...femaleAvatarDefaults, outfit: 4 };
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
  const femaleCandidate = makeNpc(life, 'npc-female-avatar-browser-date', 22, 'Acquaintance', 'Riley Vale');
  femaleCandidate.gender = 'woman';
  femaleCandidate.appearance = { ...femaleAvatarDefaults, wear: { outfit: 'female-blue-dress' } };
  life.social.people.push(femaleCandidate);
  ensureNpc(life, femaleCandidate);
  const payload = JSON.stringify(life);
  decodeLife(payload);
  await page.goto(url);
  await click('New Life');
  await page.evaluate(saveSlot, { id, entry: { id, name: `${character.firstName} ${character.lastName}`,
    city: character.city, age: character.age, year: life.year, completed: false, revision: 0, updatedAt: Date.now(), payload } });
  await page.goto(new URL(`#play/${id}/journal`, url).href);

  async function checkPortrait(portrait, slots = 11) {
    const ready = portrait.and(page.locator('[data-avatar-renderer="png"]:visible'))
      .filter({ has: page.locator(`[data-avatar-slot]:nth-child(${slots}):last-child`) });
    const readState = () => ready.evaluate((node) => {
      const layers = [...node.querySelectorAll('[data-avatar-slot]')];
      return { count: layers.length, decoded: layers.every((image) => image.complete && image.naturalWidth > 0),
        width: node.offsetWidth, height: node.offsetHeight };
    });
    let state = await readState();
    const deadline = Date.now() + 3000;
    while ((!state.decoded || state.width !== state.height || state.width === 0) && Date.now() < deadline) {
      await delay(50);
      state = await readState();
    }
    assert.deepEqual(state, { count: slots, decoded: true, width: state.width, height: state.width });
    assert.ok(state.width > 0, 'The portrait has a visible, square frame');
  }
  async function checkLayer(portrait, slot, directory, name) {
    const src = await portrait.locator(`[data-avatar-slot="${slot}"]`).getAttribute('src');
    if (src.startsWith('data:')) {
      const file = readFileSync(new URL(`../assets/avatars/layers/${directory}/${name}.png`, import.meta.url));
      assert.equal(src, `data:image/png;base64,${file.toString('base64')}`);
    } else assert.ok(src.includes(name), src);
  }

  const header = page.getByRole('button', { name: 'Open my profile' }).locator('.portrait[data-avatar-renderer]');
  await checkPortrait(header);
  assert.equal(await header.evaluate((node) => node.offsetWidth), 52);
  assert.match(await header.locator('[data-avatar-slot="eyes"]').getAttribute('src'), /eyes_male_round_amber\.eye-blue/);
  await checkLayer(header, 'facialHair', 'aligned', 'facial_hair_male_light_stubble');
  assert.match(await header.locator('[data-avatar-slot="freckles"]').getAttribute('src'), /freckles_male_natural\.skin-4/);
  await click('Open my profile');
  const profile = page.getByRole('img', { name: 'Your portrait', exact: true });
  await checkPortrait(profile);
  assert.equal(await profile.evaluate((node) => node.offsetWidth), 144);
  assert.equal(await profile.evaluate((node) => getComputedStyle(node).backgroundColor), 'rgba(0, 0, 0, 0)');
  if (process.env.MORTAL_CAPTURE_AVATAR) await profile.screenshot({ path: '.expo/web-qa/male-face-game-profile.png' });
  await page.goto(new URL(`#play/${id}/relationships`, url).href);
  for (const elder of life.social.people.filter(({ role }) => role === 'Grandparent')) {
    const linkedParent = life.family.find(({ id }) => life.social.parents[id]?.includes(elder.id));
    const branch = linkedParent.role === 'Mother' ? 'Mom’s' : 'Dad’s';
    const role = elder.gender === 'woman' ? 'Grandmother' : 'Grandfather';
    assert.equal(elder.lastName, elder.birthSurname);
    if (elder.gender === 'man') assert.equal(elder.lastName, linkedParent.birthSurname);
    else assert.notEqual(elder.lastName, linkedParent.birthSurname);
    const rowRole = page.locator(`[id="relationship-role-${elder.id}"]`);
    await rowRole.waitFor();
    assert.equal(await rowRole.textContent(), `${role} (${branch})`);
  }
  assert.equal(new Set(life.social.people.filter(({ role }) => role === 'Grandparent').map(({ lastName }) => lastName)).size,
    life.social.people.filter(({ role }) => role === 'Grandparent').length);
  const relationship = page.getByRole('button', { name: new RegExp(father.name) }).locator('.relationship-avatar .portrait');
  await checkPortrait(relationship, 11);
  const femaleRelationship = page.getByRole('button', { name: new RegExp(mother.name) })
    .locator('.relationship-avatar .portrait');
  await checkPortrait(femaleRelationship, 9);
  await checkLayer(femaleRelationship, 'upperBody', 'aligned', 'body_female_adult_upper');
  assert.equal(await relationship.evaluate((node) => node.offsetWidth), 56);
  for (const portrait of [header, relationship, femaleRelationship]) {
    assert.equal(await portrait.evaluate((node) => getComputedStyle(node).backgroundColor), 'rgba(0, 0, 0, 0)');
    assert.equal(await portrait.locator('[data-avatar-slot="eyes"]').evaluate((node) => getComputedStyle(node).imageRendering), 'auto');
  }
  const eyeWidth = await relationship.locator('[data-avatar-slot="eyes"]').evaluate((node) => node.getBoundingClientRect().width);
  assert.ok(eyeWidth >= 20, `The focused eye layer occupies ${eyeWidth}px`);
  for (const portrait of [header, relationship, femaleRelationship]) {
    const visibleOutfit = await portrait.evaluate((node) => {
      const outfit = node.querySelector('[data-avatar-slot="outfit"]').getBoundingClientRect();
      const frame = node.getBoundingClientRect();
      return Math.min(frame.bottom, outfit.bottom) - Math.max(frame.top, outfit.top);
    });
    assert.ok(visibleOutfit >= 8, `The compact portrait shows ${visibleOutfit}px of its outfit`);
  }
  assert.match(await relationship.locator('[data-avatar-slot="frontHair"]').getAttribute('src'), /hair-honey/);
  assert.match(await relationship.locator('[data-avatar-slot="eyes"]').getAttribute('src'), /soft_amber\.eye-green/);
  await checkLayer(relationship, 'outfit', 'aligned', 'outfit_male_wardrobe_manchester_united');
  await checkLayer(relationship, 'headwear', 'aligned', 'headwear_male_basic_fedora');
  await checkLayer(relationship, 'glasses', 'aligned', 'eyewear_male_basic_cat_eye');
  if (process.env.MORTAL_CAPTURE_RELATIONSHIPS) await page.screenshot({ path: '.expo/web-qa/relationship-portraits-390.png' });
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: viewport.height });
  assert.ok(await page.locator('.relationship-directory').evaluate((node) => node.scrollWidth <= node.clientWidth));
  assert.equal(await relationship.evaluate((node) => node.offsetWidth), 56);
  const grandparentLabels = await page.locator('[id^="relationship-role-npc-grandparent-"]').evaluateAll((labels) =>
    labels.map((label) => {
      const text = document.createRange();
      text.selectNodeContents(label);
      return text.getClientRects().length;
    }));
  assert.ok(grandparentLabels.length && grandparentLabels.every((lines) => lines === 1));
  if (process.env.MORTAL_CAPTURE_RELATIONSHIPS) await page.screenshot({ path: '.expo/web-qa/relationship-portraits-320.png' });
  await page.setViewportSize(viewport);
  await page.goto(new URL(`#play/${id}/dating-profiles`, url).href);
  const datingPortrait = page.getByRole('button', { name: candidate.name, exact: true }).locator('.portrait');
  await checkPortrait(datingPortrait, 10);
  await checkLayer(datingPortrait, 'facialHair', 'aligned', 'facial_hair_male_goatee');
  const femaleDatingPortrait = page.getByRole('button', { name: femaleCandidate.name, exact: true }).locator('.portrait');
  await checkPortrait(femaleDatingPortrait, 9);
  await checkLayer(femaleDatingPortrait, 'outfit', 'aligned', 'outfit_female_wardrobe_dress');
  await page.goto(new URL(`#play/${id}/plastic-surgery`, url).href);
  await click('Nose Reshaping');
  const procedure = page.getByRole('img', { name: 'Requested shape preview' });
  await page.getByRole('combobox', { name: /^Requested Shape/ }).selectOption('Wide');
  await checkPortrait(procedure);
  await checkLayer(procedure, 'nose', 'palettes', 'nose_male_wide.skin-4');
  await checkLayer(procedure, 'facialHair', 'aligned', 'facial_hair_male_light_stubble');
  await click('Close Nose Reshaping');
  await openPlayPage(page, id, 'style-care/salon');
  await click('Beard Grooming');
  const beardDialog = page.getByRole('dialog', { name: 'Beard Grooming' });
  await beardDialog.getByLabel('Selection').selectOption('Full Beard');
  const salon = beardDialog.getByRole('img', { name: 'Style preview' });
  await checkPortrait(salon);
  await checkLayer(salon, 'facialHair', 'aligned', 'facial_hair_male_full_beard');
  await beardDialog.getByLabel('Selection').selectOption('Clean Shaven');
  await checkPortrait(salon, 10);
  await click('Close Beard Grooming');
  await openPlayPage(page, id, 'appearance');
  const editor = page.getByRole('img', { name: 'Portrait preview', exact: true });
  await checkPortrait(editor);
  await page.getByLabel('Hair color').selectOption('Plum');
  await checkPortrait(editor);
  assert.match(await editor.locator('[data-avatar-slot="backHair"]').getAttribute('src'), /hair-plum/);
  assert.equal(await page.getByLabel('Hairstyle').locator('option[value="Bob"]').count(), 0);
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
  await openPlayPage(page, id, 'activities');
  await click('Accessories');
  await click('Outfit');
  await click('Change Basic Outfit');
  const basic = page.getByRole('dialog', { name: 'Change Basic Outfit' });
  await basic.getByLabel('Selection').selectOption({ label: 'Denim Jacket' });
  const basicPreview = basic.getByRole('img', { name: 'Style preview' });
  await checkPortrait(basicPreview);
  await checkLayer(basicPreview, 'outfit', 'aligned', 'outfit_male_basic_denim_jacket');
  await click('Confirm');
  await basic.waitFor({ state: 'hidden' });
  await checkLayer(header, 'outfit', 'aligned', 'outfit_male_basic_denim_jacket');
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
  await openPlayPage(page, id, 'style-care/my-appearance');
  const currentStyle = page.getByRole('img', { name: 'Current portrait' });
  await checkPortrait(currentStyle);
  await checkLayer(currentStyle, 'collar', 'aligned', 'collar_male_wardrobe_ferrari_jacket');
  if (process.env.MORTAL_CAPTURE_AVATAR) await currentStyle.screenshot({ path: '.expo/web-qa/male-wardrobe-game-profile.png' });
  await openPlayPage(page, id, 'style-care/wardrobe');
  await click(jacket);
  await click('Unequip');
  await wardrobe.waitFor({ state: 'hidden' });
  await checkPortrait(header);
  await checkLayer(header, 'outfit', 'aligned', 'outfit_male_basic_denim_jacket');
  assert.equal((await readLife()).character.bank, character.bank - fee);
  await equipJacket();

  await openPlayPage(page, id, 'accessories');
  const accessoryPreview = page.getByRole('img', { name: 'Accessory preview', exact: true });
  const hats = page.getByLabel('Hat', { exact: true });
  const eyewear = page.getByLabel('Glasses', { exact: true });
  await click('Headwear');
  await hats.selectOption('Black Cap');
  await checkLayer(accessoryPreview, 'headwear', 'aligned', 'headwear_male_basic_black_cap');
  await click('Save Accessories');
  await click('Eyewear');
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
  await click('Headwear');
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
  await openPlayPage(page, id, 'accessories');
  await click('Headwear');
  await click(`Unequip ${shopName}`);
  await page.getByRole('dialog', { name: 'Headwear' }).waitFor({ state: 'hidden' });
  await checkLayer(header, 'headwear', 'aligned', 'headwear_male_basic_black_cap');
  assert.ok((await readLife()).personalCare.style.owned[shopId]);
  await click('Headwear');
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

  await openPlayPage(page, id, 'doctor');
  await click('Optometrist');
  await click('Book Eye Exam');
  await page.locator('dialog[data-life-event][open]').waitFor();
  await acknowledgeEvents(page);
  await click('Optometrist');
  await click('Get Prescription Frames');
  await page.locator('dialog[data-life-event][open]').waitFor();
  await acknowledgeEvents(page);
  await page.goto(new URL(`#play/${id}/accessories`, url).href);
  await click('Eyewear');
  assert.equal(await eyewear.locator('option[value="Prescription Frames"]').isDisabled(), false);
  await eyewear.selectOption('Prescription Frames');
  await checkPortrait(accessoryPreview, 13);
  await checkLayer(accessoryPreview, 'glasses', 'aligned', 'eyewear_male_basic_prescription');
  await click('Save Accessories');
  await checkPortrait(header, 13);
  assert.equal((await readLife()).character.appearance.accessories.glasses, 'Prescription Frames');
  await click('Eyewear');
  await click('Accessory Shop');
  await click('Amber Ear Clips');
  const amber = page.getByRole('dialog', { name: 'Amber Ear Clips' });
  await checkPortrait(amber.getByRole('img', { name: 'Style preview' }), 14);
  await click('Buy Accessory');
  await amber.waitFor({ state: 'hidden' });
  await click('Amber Ear Clips');
  await click('Equip');
  await amber.waitFor({ state: 'hidden' });
  await openPlayPage(page, id, 'style-care/tattoo-piercing');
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
  await openPlayPage(page, id, 'style-care/beauty');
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

  const femaleId = 'avatar-female-game';
  const femaleLife = createLife(16);
  const woman = femaleLife.character;
  woman.age = 24;
  woman.gender = 'woman';
  woman.appearance = { ...femaleAvatarDefaults, outfit: 4, skin: 5 };
  femaleLife.year += woman.age;
  femaleLife.world = newWorld(femaleLife.seed, femaleLife.year, true);
  postTransaction(femaleLife, 'Test savings', 50000, 'other');
  const femaleRecord = { id: femaleId, name: `${woman.firstName} ${woman.lastName}`,
    city: woman.city, age: woman.age, year: femaleLife.year, completed: false, revision: 0, updatedAt: Date.now(), payload: JSON.stringify(femaleLife) };
  await page.evaluate(saveSlot, { id: femaleId, entry: femaleRecord });
  const femaleJournal = new URL(`#play/${femaleId}/journal`, url).href;
  await page.goto(femaleJournal);
  await checkPortrait(header, 9);
  await checkLayer(header, 'upperBody', 'palettes', 'body_female_adult_upper.skin-5');
  await click('Open my profile');
  await checkPortrait(profile, 9);
  if (process.env.MORTAL_CAPTURE_AVATAR) await profile.screenshot({ path: '.expo/web-qa/female-wardrobe/game-profile.png' });
  await openPlayPage(page, femaleId, 'appearance');
  await page.getByLabel('Hairstyle').selectOption('Ponytail');
  await checkPortrait(editor, 9);
  await checkLayer(editor, 'frontHair', 'aligned', 'hair_female_ponytail_front');
  assert.equal(await page.getByLabel('Hairstyle').locator('option[value="Sweep"]').count(), 0);
  const legacyId = 'avatar-female-legacy-hair';
  const legacy = { ...femaleLife, character: { ...woman, appearance: { ...woman.appearance, hair: 'Long' } } };
  await page.evaluate(saveSlot, { id: legacyId, entry: { ...femaleRecord, id: legacyId, payload: JSON.stringify(legacy) } });
  await page.goto(new URL(`#play/${legacyId}/journal`, url).href);
  await header.and(page.locator('[data-avatar-renderer="png"][data-avatar-template="adult-female"][data-avatar-adapted="true"]')).waitFor();
  await checkLayer(header, 'frontHair', 'aligned', 'hair_female_bob_front');
  await openPlayPage(page, legacyId, 'appearance');
  assert.ok(await page.getByRole('option', { name: 'Long (saved choice)', exact: true }).isDisabled());
  await page.getByLabel('Hairstyle').selectOption('Ponytail');
  await checkPortrait(editor, 9);
  await openPlayPage(page, femaleId, 'style-care/wardrobe');
  assert.equal(await page.getByRole('button', { name: 'Ferrari Racing Jacket', exact: true }).count(), 0);
  await click('Change Basic Outfit');
  await basic.getByLabel('Selection').selectOption({ label: 'Ribbon Blouse' });
  await checkPortrait(basicPreview, 9);
  await checkLayer(basicPreview, 'outfit', 'aligned', 'outfit_female_basic_blouse');
  assert.equal(await basicPreview.locator('[data-avatar-slot="upperBody"]').count(), 0);
  await click('Close Change Basic Outfit');
  await click('Blue Dress');
  const dress = page.getByRole('dialog', { name: 'Blue Dress' });
  await checkPortrait(dress.getByRole('img', { name: 'Style preview' }), 9);
  await click('Buy for Wardrobe');
  await dress.waitFor({ state: 'hidden' });
  await click('Blue Dress');
  await click('Equip');
  await dress.waitFor({ state: 'hidden' });
  await page.reload();
  await checkPortrait(header, 9);
  await checkLayer(header, 'outfit', 'aligned', 'outfit_female_wardrobe_dress');
  await openPlayPage(page, femaleId, 'style-care/tattoo-piercing');
  await click('Fern Sprig');
  await checkPortrait(fernPreview, 10);
  await checkLayer(fernPreview, 'tattoo', 'aligned', 'tattoo_female_fern_sprig');
  await openPlayPage(page, femaleId, 'style-care/beauty');
  await click('Makeup & Styling');
  await checkPortrait(makeupPreview, 10);
  await checkLayer(makeupPreview, 'makeup', 'aligned', 'makeup_female_natural');
  if (!process.env.MORTAL_TEST_OFFLINE) {
    let cut = 0;
    const bodyFile = /body_female_adult_upper\.skin-5/;
    await page.route(bodyFile, (route) => {
      if (route.request().resourceType() !== 'image') return route.continue();
      cut++;
      return route.abort();
    });
    await page.goto(femaleJournal);
    await page.reload();
    await header.locator('img.portrait-recovery[src^="data:image/png"]').waitFor();
    await header.locator('[data-avatar-slot="head"]').waitFor({ state: 'detached' });
    assert.ok(cut > 0);
    await page.unroute(bodyFile);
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
    const failedPortrait = broken.getByRole('button', { name: 'Open my profile' })
      .locator('.portrait[data-avatar-renderer="png"][data-avatar-template="adult-male"][data-avatar-state="fallback-image"]');
    await failedPortrait.locator('img.portrait-recovery[src^="data:image/png"]').waitFor();
    await broken.waitForFunction(() => {
      const header = document.querySelector('.profile-portrait-button');
      return header?.querySelector('img[src^="data:image/png"]') && !header.querySelector('[data-avatar-slot]');
    });
    assert.equal(await failedPortrait.locator('img').evaluate(async (image) => {
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, 1, 1).data[3];
    }), 0);
    assert.ok(aborted > 0);
  } finally {
    await failed?.close();
  }
  assert.deepEqual(errors, []);
  console.log(`Male and female web avatars passed header, My Profile, Relationships, Dating, Wardrobe, Body Art and style previews, with purchase, equip, reload and missing-layer fallback.${process.env.MORTAL_TEST_OFFLINE ? ' Production offline reload passed.' : ''}`);
} finally {
  await browser.close();
}
