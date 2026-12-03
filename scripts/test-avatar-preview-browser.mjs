import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { grayPigmentFile } from '../src/portraits/avatarHairPigmentation.ts';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startBrowser, url } from './browserTestSupport.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
  const errors = [];
  const failedPngs = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${message.location().url} ${message.text()}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && new URL(response.url()).pathname.endsWith('.png')) failedPngs.push(response.url());
  });
  await page.goto(new URL('avatar-preview.html', url).href, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByRole('heading', { name: 'Mortal Avatar Preview' }).waitFor();
  const artboard = page.getByTestId('composition');
  const head = artboard.locator('img[data-avatar-slot="head"]');
  const reference = page.locator('.reference-image');
  const checkImage = (image, width, height) => image.evaluate(async (element, size) => {
    await element.decode();
    return element.naturalWidth === size[0] && element.naturalHeight === size[1];
  }, [width, height]);
  assert.ok(await checkImage(head, 1254, 1254));
  assert.ok(await checkImage(reference, 1254, 1254));
  assert.match(await head.getAttribute('src'), /male_adult_base\.png/);
  assert.equal(await page.getByLabel('Preset').inputValue(), 'male-avatar');
  assert.deepEqual(await artboard.locator('img').evaluateAll((images) => images.map((image) => image.dataset.avatarSlot)),
    ['backHair', 'outfit', 'head', 'collar', 'eyebrows', 'eyes', 'nose', 'mouth', 'frontHair']);
  for (const [slot, dimensions, label] of [
    ['eyebrows', [375, 35], 'Eyebrows'], ['eyes', [426, 95], 'Eyes'],
    ['nose', [42, 29], 'Nose'], ['mouth', [106, 23], 'Mouth'],
    ['backHair', [763, 720], 'Back hair'], ['frontHair', [760, 623], 'Front hair'],
    ['outfit', [894, 339], 'Outfit'], ['collar', [894, 339], 'Front collar'],
  ]) {
    const layer = artboard.locator(`img[data-avatar-slot="${slot}"]`);
    assert.ok(await checkImage(layer, ...dimensions));
    assert.match(await layer.getAttribute('src'), /layers\/aligned\//);
    const toggle = page.getByRole('checkbox', { name: new RegExp(`^${label}\\b`) });
    const picker = page.locator('.inspector').getByRole('combobox', { name: label, exact: true });
    const selected = await picker.count() ? await picker.inputValue() : undefined;
    if (selected) await picker.selectOption('');
    else await toggle.uncheck();
    assert.equal(await layer.count(), 0);
    assert.equal(await artboard.locator('img').count(), 8);
    assert.equal(await page.getByTestId('composition-44').locator('img').count(), 8);
    if (selected) await picker.selectOption(selected);
    else await toggle.check();
    assert.equal(await layer.count(), 1);
  }
  for (const size of [144, 44, 36]) {
    const sample = page.getByTestId(`composition-${size}`);
    assert.equal(await sample.evaluate((element) => element.clientWidth), size);
    assert.equal(await sample.evaluate((element) => element.clientHeight), size);
    assert.equal(await sample.locator('img').count(), 9);
    assert.ok(await checkImage(sample.locator('img[data-avatar-slot="eyes"]'), 426, 95));
  }
  const leftGuide = page.getByRole('checkbox', { name: 'Show Left eye center', exact: true });
  await leftGuide.uncheck();
  assert.equal(await artboard.locator('[data-anchor="leftEye"]').count(), 0);
  assert.equal(await artboard.locator('[data-anchor="rightEye"]').count(), 1);
  await leftGuide.check();
  const maleEye = page.getByRole('button', { name: /left eye center.*526, 618/i });
  await maleEye.click();
  assert.equal(await maleEye.getAttribute('aria-pressed'), 'true');
  assert.equal(await artboard.locator('.marker--focused').count(), 1);
  await page.getByRole('checkbox', { name: 'Show anchors' }).uncheck();
  assert.equal(await artboard.locator('.marker').count(), 0);
  await page.getByRole('checkbox', { name: 'Base head' }).uncheck();
  assert.equal(await head.count(), 0);
  await page.getByRole('checkbox', { name: 'Base head' }).check();
  await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
  assert.deepEqual(await artboard.evaluate((element) => [element.clientWidth, element.clientHeight]), [1254, 1254]);
  await page.getByRole('checkbox', { name: '1:1 pixels' }).uncheck();
  if (process.env.MORTAL_CAPTURE_AVATAR) {
    await page.screenshot({ path: '.expo/web-qa/male-avatar-complete-guides.png', fullPage: true });
    await page.getByRole('checkbox', { name: 'Show anchors' }).uncheck();
    await page.screenshot({ path: '.expo/web-qa/male-avatar-complete-preview.png', fullPage: true });
    await page.locator('.size-examples').screenshot({ path: '.expo/web-qa/male-avatar-complete-sizes.png' });
  }
  await page.getByLabel('Preset').selectOption('base');
  assert.equal(await artboard.locator('img').count(), 1);
  await page.getByLabel('Preset').selectOption('male-face');
  assert.equal(await artboard.locator('img').count(), 5);
  await page.getByLabel('Preset').selectOption('male-avatar');
  assert.equal(await artboard.locator('img').count(), 9);

  await page.getByLabel('Template').selectOption('adult-female');
  assert.ok(await checkImage(head, 1254, 1254));
  assert.ok(await checkImage(reference, 1200, 1200));
  assert.match(await head.getAttribute('src'), /female_adult_base\.png/);
  await page.getByRole('button', { name: /left eye center.*500, 615/i }).waitFor();
  await page.getByRole('button', { name: /right eye center.*754, 615/i }).waitFor();
  await page.getByRole('button', { name: /left brow.*497, 526/i }).waitFor();
  await page.getByRole('button', { name: /right brow.*758, 526/i }).waitFor();
  assert.equal(await page.getByLabel('Preset').inputValue(), 'female-avatar');
  assert.deepEqual(await page.getByLabel('Preset').locator('option').allTextContents(),
    ['Clean Base Head', 'Complete Female Face', 'Complete Female Avatar', 'Modular Appearance']);
  assert.deepEqual(await artboard.locator('img').evaluateAll((images) => images.map((img) => img.dataset.avatarSlot)),
    ['backHair', 'outfit', 'head', 'collar', 'eyebrows', 'eyes', 'nose', 'mouth', 'frontHair']);
  await page.getByLabel('Preset').selectOption('female-face');
  assert.equal(await artboard.locator('img').count(), 5);
  await page.getByLabel('Preset').selectOption('base');
  assert.equal(await artboard.locator('img').count(), 1);
  await page.getByLabel('Preset').selectOption('female-avatar');
  await page.getByLabel('1:1 pixels').check();
  assert.equal(await reference.evaluate((img) => img.clientWidth), 1254);
  assert.equal(await reference.evaluate((img) => img.naturalWidth), 1200);
  await page.getByLabel('1:1 pixels').uncheck();
  assert.ok(Math.abs(await reference.evaluate((img) => img.clientWidth) - await artboard.evaluate((node) => node.clientWidth)) <= 1);
  for (const size of [144, 44, 36]) {
    const sample = page.getByTestId(`composition-${size}`);
    assert.equal(await sample.evaluate((node) => node.clientWidth), size);
    await sample.locator('[data-avatar-slot="frontHair"]').evaluate((img) => img.decode());
  }
  if (process.env.MORTAL_CAPTURE_AVATAR) {
    await page.screenshot({ path: '.expo/web-qa/avatar-foundation-female-preview.png', fullPage: true });
    await page.getByLabel('Template').selectOption('adult-male');
    assert.ok(await checkImage(head, 1254, 1254));
    assert.ok(await checkImage(reference, 1254, 1254));
    await page.screenshot({ path: '.expo/web-qa/avatar-foundation-male-preview.png', fullPage: true });
  }
  await page.getByLabel('Template').selectOption('adult-male');
  await page.getByLabel('Preset').selectOption('modular');
  assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
  assert.equal(await artboard.locator('img').count(), 9);
  await page.getByLabel('Show anchors').uncheck();
  const hairstyle = page.getByLabel('Hairstyle');
  const hairPNG = hairstyle.locator('optgroup[label="Male adult PNG options"]');
  const pack = [
    ['Tousled', 'tousled'], ['Side Part', 'side_part'], ['Buzz Cut', 'buzz_cut'], ['French Crop', 'french_crop'],
    ['Two Block', 'two_block'], ['Taper Fade', 'taper_fade'], ['Curtains', 'curtains'], ['Low Fade', 'low_fade'], ['Mullet', 'mullet'],
  ];
  assert.deepEqual(await hairPNG.locator('option').allTextContents(), ['Crop · Uses French Crop', 'Sweep · Uses Side Part', 'Tousled', 'Buzz Cut', 'Side Part', 'Middle Part · Uses Curtains', 'Bald',
    'French Crop', 'Two Block', 'Taper Fade', 'Curtains', 'Low Fade', 'Mullet']);
  await page.getByLabel('Eye shape').selectOption('Sharp');
  await page.getByLabel('Outfit', { exact: true }).selectOption('1');
  const packColors = ['Ink', 'Chestnut', 'Copper', 'Honey', 'Ash', 'Plum'];
  for (const [index, [label, fileName]] of pack.entries()) {
    await hairstyle.selectOption(label);
    await page.getByLabel('Hair color').selectOption(packColors[index % 6]);
    await page.getByLabel('Eye color').selectOption('Blue');
    await page.getByLabel('Skin tone').selectOption(String(index % 6));
    assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
    const front = artboard.locator('[data-avatar-slot="frontHair"]');
    const color = packColors[index % 6];
    const suffix = color === 'Copper' ? '.png' : `.hair-${color.toLowerCase()}.png`;
    assert.ok((await front.getAttribute('src')).includes(`hair_male_${fileName}_front${suffix}`));
    await front.evaluate((img) => img.decode());
    assert.match(await artboard.locator('[data-avatar-slot="eyes"]').getAttribute('src'), /sharp_amber\.eye-blue/);
    assert.match(await artboard.locator('[data-avatar-slot="collar"]').getAttribute('src'), /collar_male_blue_layers/);
    for (const size of [144, 44, 36]) {
      const tile = page.getByTestId(`composition-${size}`);
      await tile.locator('[data-avatar-slot="frontHair"]').evaluate((img) => img.decode());
      assert.deepEqual(await tile.evaluate((node) => [node.clientWidth, node.clientHeight]), [size, size]);
    }
    if (label === 'Mullet') {
      assert.ok((await artboard.locator('img').first().getAttribute('src')).includes(`mullet_back${suffix}`));
      if (process.env.MORTAL_CAPTURE_AVATAR) await page.locator('.size-examples').screenshot({ path: '.expo/web-qa/male-pack-mullet-sizes.png' });
    }
  }
  await hairstyle.selectOption('Tousled');
  await page.getByLabel('Eye shape').selectOption('Almond');
  await page.getByLabel('Outfit', { exact: true }).selectOption('0');
  await page.getByLabel('Hair color').selectOption('Plum');
  await page.getByLabel('Eye color').selectOption('Green');
  await page.getByLabel('Skin tone').selectOption('5');
  await page.getByLabel('Background').selectOption('2');
  assert.equal(await artboard.evaluate((node) => getComputedStyle(node).backgroundColor), 'rgb(165, 182, 161)');
  for (const [slot, suffix, width, height] of [
    ['backHair', 'hair-plum', 763, 720], ['frontHair', 'hair-plum', 760, 623], ['eyebrows', 'hair-plum', 375, 35],
    ['eyes', 'eye-green', 426, 95], ['head', 'skin-5', 1254, 1254], ['nose', 'skin-5', 42, 29], ['mouth', 'skin-5', 106, 23],
  ]) {
    const layer = artboard.locator(`[data-avatar-slot="${slot}"]`);
    assert.ok(await checkImage(layer, width, height));
    assert.ok((await layer.getAttribute('src')).includes(`.${suffix}.png`));
  }
  const eyebrow = page.getByRole('checkbox', { name: /^Eyebrows\b/ });
  await eyebrow.uncheck();
  assert.equal(await artboard.locator('[data-avatar-slot="eyebrows"]').count(), 0);
  await eyebrow.check();
  await page.getByRole('checkbox', { name: 'Show anchors' }).uncheck();
  if (process.env.MORTAL_CAPTURE_AVATAR) {
    await page.screenshot({ path: '.expo/web-qa/modular-avatar-palette.png', fullPage: true });
    await page.locator('.size-examples').screenshot({ path: '.expo/web-qa/modular-avatar-sizes.png' });
  }
  await page.getByLabel('Hairstyle').selectOption('Bob');
  assert.match(await page.getByTestId('avatar-support').textContent(), /procedural fallback/);
  await page.getByText('No PNG mapping for hair: Bob.').waitFor();
  await page.getByLabel('Hairstyle').selectOption('Bald');
  assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
  assert.equal(await artboard.locator('[data-avatar-slot="frontHair"], [data-avatar-slot="backHair"]').count(), 0);
  await page.getByLabel('Eyewear', { exact: true }).selectOption('Prescription Frames');
  assert.match(await artboard.locator('[data-avatar-slot="glasses"]').getAttribute('src'), /basic_prescription/);
  assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
  await page.getByLabel('Eyewear', { exact: true }).selectOption('None');
  await hairstyle.selectOption('Side Part');
  const facialControls = [
    ['Eye shape', ['Almond', 'Round', 'Sharp', 'Soft']],
    ['Eyebrows', ['Classic', 'Straight', 'Arched']],
    ['Nose', ['Button', 'Straight', 'Wide', 'Upturned']],
    ['Mouth', ['Natural', 'Smile', 'Full', 'Small']],
    ['Facial hair', ['Clean Shaven', 'Light Stubble', 'Heavy Stubble', 'Mustache', 'Goatee', 'Short Beard', 'Full Beard']],
    ['Freckles', ['None', 'Freckles']],
  ];
  for (const [label, choices] of facialControls) {
    const control = page.getByLabel(label, { exact: true });
    assert.deepEqual(await control.locator('option').allTextContents(), choices);
    for (const choice of choices) {
      await control.selectOption(choice);
      assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
    }
  }
  await page.getByLabel('Eye shape').selectOption('Round');
  await page.getByLabel('Mouth', { exact: true }).selectOption('Full');
  await page.getByLabel('Hair color').selectOption('Chestnut');
  for (const [slot, file] of [
    ['eyes', 'eyes_male_round_amber.eye-green'], ['eyebrows', 'eyebrows_male_arched.hair-chestnut'],
    ['nose', 'nose_male_upturned.skin-5'], ['mouth', 'mouth_male_full.skin-5'],
    ['freckles', 'freckles_male_natural.skin-5'], ['facialHair', 'facial_hair_male_full_beard.hair-chestnut'],
  ]) {
    const layer = artboard.locator(`[data-avatar-slot="${slot}"]`);
    assert.ok((await layer.getAttribute('src')).includes(file));
    await layer.evaluate((img) => img.decode());
    for (const size of [144, 44, 36]) await page.getByTestId(`composition-${size}`)
      .locator(`[data-avatar-slot="${slot}"]`).evaluate((img) => img.decode());
  }
  await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
  assert.deepEqual(await artboard.evaluate((node) => [node.clientWidth, node.clientHeight]), [1254, 1254]);
  await page.getByRole('checkbox', { name: '1:1 pixels' }).uncheck();
  if (process.env.MORTAL_CAPTURE_AVATAR) await page.locator('.size-examples').screenshot({ path: '.expo/web-qa/male-face-complete-sizes.png' });
  await page.getByLabel('Facial hair', { exact: true }).selectOption('Clean Shaven');
  await page.getByLabel('Freckles', { exact: true }).selectOption('None');
  assert.equal(await artboard.locator('[data-avatar-slot="facialHair"], [data-avatar-slot="freckles"]').count(), 0);
  assert.equal(await page.getByLabel('Eye shape').inputValue(), 'Round');
  assert.equal(await page.getByLabel('Mouth', { exact: true }).inputValue(), 'Full');
  const outfit = page.getByLabel('Outfit', { exact: true });
  const basics = outfit.locator('optgroup[label="Basic Outfits"]');
  const wardrobe = outfit.locator('optgroup[label="Wardrobe Items"]');
  assert.deepEqual(await basics.locator('option').allTextContents(), ['Formal Suit', 'Blue Layers', 'Casual Tee', 'Denim Jacket', 'Hoodie']);
  const availableClothes = await wardrobe.locator('option').evaluateAll((options) =>
    options.filter((option) => !option.textContent.includes('Missing PNG')).map((option) => option.value));
  assert.deepEqual(availableClothes, ['casual-tee', 'ferrari-jacket', 'itadori-hoodie', 'jester-hoodie', 'korean-tshirt',
    'leather-jacket', 'manchester-united', 'spidey-hoodie', 'spidey-shirt', 'white-hoodie', 'white-sweatshirt']);
  await hairstyle.selectOption('Mullet');
  await page.getByLabel('Facial hair', { exact: true }).selectOption('Full Beard');
  for (const id of ['0', '1', '2', '3', '4', ...availableClothes]) {
    await outfit.selectOption(id);
    assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
    for (const tile of [artboard, ...[144, 44, 36].map((size) => page.getByTestId(`composition-${size}`))]) {
      await tile.locator('[data-avatar-slot="outfit"]').evaluate((img) => img.decode());
      await tile.locator('[data-avatar-slot="collar"]').evaluate((img) => img.decode());
    }
    if (id === 'ferrari-jacket' && process.env.MORTAL_CAPTURE_AVATAR) {
      await page.locator('.size-examples').screenshot({ path: '.expo/web-qa/male-wardrobe-three-sizes.png' });
    }
  }
  const hats = page.getByLabel('Headwear', { exact: true });
  const eyewear = page.getByLabel('Eyewear', { exact: true });
  const available = (options) => options.evaluateAll((items) => items
    .filter((item) => item.value !== 'None' && !item.textContent.includes('Missing PNG')).map((item) => item.value));
  const basicHats = await available(hats.locator('optgroup[label="Basic Headwear"] option'));
  const shopHats = await available(hats.locator('optgroup[label="Wardrobe Headwear"] option'));
  assert.deepEqual(basicHats.sort(), ['Black Cap', 'Fedora', 'New Era Cap', 'White Cap']);
  assert.deepEqual(shopHats, ['ducati-cap', 'ferrari-racing-cap', 'monsters-university-cap',
    'mugiwara-straw-hat', 'nba-snapback', 'spidey-cap']);
  const frontHair = artboard.locator('img[data-avatar-slot="frontHair"]');
  const covering = artboard.locator('img[data-avatar-slot="headwear"]');
  const specs = artboard.locator('img[data-avatar-slot="glasses"]');
  await outfit.selectOption('1');
  for (const [index, hat] of [...basicHats, ...shopHats].entries()) {
    await hairstyle.selectOption(['Tousled', 'Buzz Cut', 'Side Part', 'Two Block', 'Curtains', 'Mullet', 'Bald'][index % 7]);
    await hats.selectOption(hat);
    await eyewear.selectOption(['Square Frames', 'Cat-Eye Frames', 'Tony Stark Glasses'][index % 3]);
    assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
    await covering.evaluate((img) => img.decode());
    await specs.evaluate((img) => img.decode());
    if (await hairstyle.inputValue() === 'Bald') assert.equal(await frontHair.count(), 0);
    else assert.notEqual(await frontHair.evaluate((img) => getComputedStyle(img).clipPath), 'none');
    for (const size of [144, 44, 36]) {
      const tile = page.getByTestId(`composition-${size}`);
      await tile.locator('img[data-avatar-slot="headwear"]').evaluate((img) => img.decode());
      await tile.locator('img[data-avatar-slot="glasses"]').evaluate((img) => img.decode());
    }
  }
  await hairstyle.selectOption('Mullet');
  await hats.selectOption('mugiwara-straw-hat');
  await eyewear.selectOption('Square Frames');
  const toggleHat = page.getByRole('checkbox', { name: /^Headwear\b/ });
  await toggleHat.uncheck();
  assert.equal(await covering.count(), 0);
  assert.equal(await frontHair.evaluate((img) => getComputedStyle(img).clipPath), 'none');
  await toggleHat.check();
  assert.notEqual(await frontHair.evaluate((img) => getComputedStyle(img).clipPath), 'none');
  if (process.env.MORTAL_CAPTURE_AVATAR) {
    await page.locator('.size-examples').screenshot({ path: '.expo/web-qa/male-accessories-three-sizes.png' });
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    await page.setViewportSize({ width: 1280, height: 1280 });
    await artboard.screenshot({
      path: '.expo/web-qa/male-accessories-full.png',
      style: '[data-testid="composition"] { position: fixed; top: 0; left: 0; z-index: 1000; }',
    });
    await page.setViewportSize({ width: 1180, height: 900 });
    await page.getByRole('checkbox', { name: '1:1 pixels' }).uncheck();
  }
  await hats.selectOption('None');
  await eyewear.selectOption('None');
  assert.equal(await frontHair.evaluate((img) => getComputedStyle(img).clipPath), 'none');
  await hairstyle.selectOption('Side Part');
  await page.getByLabel('Facial hair', { exact: true }).selectOption('Clean Shaven');
  await page.getByLabel('Skin tone').selectOption('0');
  for (const [id, [left, top, width, height]] of [
    ['korean-tshirt', [182, 903, 881, 351]], ['ferrari-jacket', [211, 890, 830, 364]], ['white-sweatshirt', [199, 916, 853, 338]],
  ]) {
    await outfit.selectOption(id);
    assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
    if (!process.env.MORTAL_CAPTURE_AVATAR) continue;
    const layers = artboard.locator('img[data-avatar-slot="outfit"], img[data-avatar-slot="collar"]');
    await layers.evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
    await artboard.screenshot({ path: `.expo/web-qa/${id}-after.png` });
    const baselineSources = ['outfit', 'collar'].map((slot) => {
      const file = `${slot}_male_wardrobe_${id.replaceAll('-', '_')}.png`;
      const data = execFileSync('git', ['show', `105c77893d20a53ae48200699d4289b766a5d22f:assets/avatars/layers/aligned/${file}`]);
      return `data:image/png;base64,${data.toString('base64')}`;
    });
    const baselineStyles = [left, top, width, height].map((value) => `${value / 1254 * 100}%`);
    const previous = await layers.evaluateAll(async (images, { baselineSources, baselineStyles }) => {
      const originals = images.map((image) => [image.src, image.style.cssText]);
      await Promise.all(images.map((image, index) => {
        image.src = baselineSources[index];
        const [left, top, width, height] = baselineStyles;
        Object.assign(image.style, { left, top, width, height });
        return image.decode();
      }));
      return originals;
    }, { baselineSources, baselineStyles });
    await artboard.screenshot({ path: `.expo/web-qa/${id}-before.png` });
    await layers.evaluateAll((images, previous) => Promise.all(images.map((image, index) => {
      [image.src, image.style.cssText] = previous[index];
      return image.decode();
    })), previous);
  }
  await outfit.selectOption('harbor-suit');
  await page.getByText('No PNG mapping for outfit: harbor-suit.').waitFor();
  await outfit.selectOption('2');
  const artChoices = [
    ['Eyewear', ['Round Frames', 'Aviators', 'Prescription Frames', 'tide-frames', 'dusk-frames'], 'glasses'],
    ['Tattoo', ['sprig', 'comet', 'waves'], 'tattoo'],
    ['Piercing', ['stud', 'ring', 'gem'], 'piercing'],
    ['Earrings', ['seed-earclips', 'kite-earclips'], 'earrings'],
    ['Neck accessory', ['moon-chain', 'woven-chain'], 'neckAccessory'],
    ['Makeup', ['On'], 'makeup'],
  ];
  for (const [label, values, slot] of artChoices) {
    const select = page.getByLabel(label, { exact: true });
    for (const value of values) {
      await select.selectOption(value);
      assert.ok(!(await select.locator('option:checked').textContent()).includes('Missing PNG'));
      assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
      await artboard.locator(`img[data-avatar-slot="${slot}"]`).evaluate((img) => img.decode());
    }
  }
  assert.equal(await page.getByLabel('Piercing', { exact: true }).inputValue(), '');
  await page.getByLabel('Piercing', { exact: true }).selectOption('stud');
  assert.equal(await page.getByLabel('Earrings', { exact: true }).inputValue(), 'None');
  assert.equal(await artboard.locator('[data-avatar-slot="earrings"]').count(), 0);
  assert.doesNotMatch(await artboard.locator('[data-avatar-slot="neckAccessory"]').getAttribute('src'), /_tucked/);
  await outfit.selectOption('ferrari-jacket');
  const layered = await artboard.locator('img').evaluateAll((images) => images.map((image) => image.dataset.avatarSlot));
  assert.ok(layered.indexOf('tattoo') < layered.indexOf('collar'));
  assert.ok(layered.indexOf('neckAccessory') < layered.indexOf('collar'));
  assert.match(await artboard.locator('[data-avatar-slot="neckAccessory"]').getAttribute('src'), /_tucked/);
  await page.getByLabel('Makeup', { exact: true }).selectOption('Off');
  assert.equal(await artboard.locator('[data-avatar-slot="makeup"]').count(), 0);
  await page.getByLabel('Template').selectOption('adult-female');
  await page.getByLabel('Preset').selectOption('modular');
  assert.equal(await basics.locator('option[value="0"]').textContent(), 'Formal Suit');
  assert.deepEqual(await basics.locator('option').allTextContents(),
    ['Formal Suit', 'Ribbon Blouse', 'Half-Zip', 'Hanni Layered Tee', 'Cherry Tank Top']);
  const wardrobeChoices = outfit.locator('optgroup[label="Wardrobe Items"] option');
  const femaleReady = await wardrobeChoices.evaluateAll((options) => options.filter((option) =>
    !option.textContent.includes('Missing PNG')).map((option) => option.value));
  assert.equal(femaleReady.length, 9);
  const body = artboard.locator('[data-avatar-slot="upperBody"]');
  const openChoices = new Set(['4', 'female-blue-dress', 'female-black-halter', 'female-off-shoulder', 'female-sports-bra']);
  for (const choice of ['1', '2', '3', '4', ...femaleReady, '0']) {
    await outfit.selectOption(choice);
    assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
    assert.equal(await body.count(), openChoices.has(choice) ? 1 : 0);
    if (openChoices.has(choice)) {
      assert.match(await page.getByTestId('upper-body-requirement').textContent(), /required by this outfit/);
      assert.ok((await body.getAttribute('style')).includes('clip-path: polygon'));
      await body.evaluate((node) => node.decode());
    }
  }
  await outfit.selectOption('4');
  const bodyToggle = page.getByRole('checkbox', { name: /Upper body/ });
  await bodyToggle.uncheck();
  assert.equal(await body.count(), 0);
  await bodyToggle.check();
  assert.equal(await body.count(), 1);
  await outfit.selectOption('0');
  assert.equal(await body.count(), 0);
  assert.deepEqual(await hairstyle.locator('optgroup[label="Female adult PNG options"] option').evaluateAll((options) => options.map((option) => option.value)),
    ['Crop', 'Sweep', 'Tousled', 'Bob', 'Wavy Hair', 'Ponytail', 'Bun', 'Bald', 'Short Wolf Cut', 'Braided Shaggy Bob', 'Butterfly Bob', 'Two-Tone Long Layers']);
  for (const [requested, fitted] of [['Crop', 'Bob'], ['Sweep', 'Butterfly Bob'], ['Tousled', 'Short Wolf Cut']]) {
    await hairstyle.selectOption(requested);
    assert.equal(await page.getByTestId('avatar-rendering').textContent(), 'Modular PNG · Age representation');
    assert.ok((await hairstyle.locator('option:checked').textContent()).includes(`Age representation ${fitted}`));
  }
  await hairstyle.selectOption('Bob');
  for (const [label, value] of [
    ['Hairstyle', 'Bob'], ['Hair color', 'Copper'], ['Eye shape', 'Almond'], ['Eye color', 'Amber'],
    ['Eyebrows', 'Classic'], ['Nose', 'Button'], ['Mouth', 'Natural'], ['Skin tone', '0'], ['Facial hair', 'Clean Shaven'],
    ['Outfit', '0'], ['Headwear', 'None'], ['Eyewear', 'None'], ['Freckles', 'None'], ['Makeup', 'Off'], ['Tattoo', ''], ['Piercing', ''],
  ]) assert.equal(await page.getByLabel(label, { exact: true }).inputValue(), value);
  assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
  await page.getByLabel('Hair color').selectOption('Honey');
  await page.getByLabel('Eye color').selectOption('Violet');
  await page.getByLabel('Skin tone').selectOption('5');
  for (const [slot, pattern] of [
    ['frontHair', /bob_front\.hair-honey/], ['backHair', /bob_back\.hair-honey/], ['eyebrows', /classic\.hair-honey/],
    ['eyes', /almond_amber\.eye-violet/], ['head', /female_adult_base\.skin-5/],
    ['nose', /button\.skin-5/], ['mouth', /natural\.skin-5/], ['collar', /collar_female_basic_formal_suit/],
  ]) {
    const img = artboard.locator(`img[data-avatar-slot="${slot}"]`);
    assert.match(await img.getAttribute('src'), pattern);
    await img.evaluate((node) => node.decode());
  }
  for (const [field, value] of [
    ['Hairstyle', 'Two-Tone Long Layers'], ['Eye shape', 'Sharp'], ['Eyebrows', 'Arched'], ['Nose', 'Wide'], ['Mouth', 'Full'],
    ['Headwear', 'french-beret'], ['Eyewear', 'oval-gold-frames'], ['Neck accessory', 'heart-pendant'], ['Earrings', 'pearl-stud-earrings'],
    ['Tattoo', 'comet'], ['Freckles', 'Freckles'], ['Makeup', 'On'],
  ]) await page.getByLabel(field, { exact: true }).selectOption(value);
  assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
  for (const [slot, file] of [
    ['frontHair', 'two_tone_long_front.hair-honey'], ['eyes', 'sharp_amber.eye-violet'], ['mouth', 'full.skin-5'],
    ['headwear', 'wardrobe_beret'], ['glasses', 'wardrobe_oval_gold'], ['neckAccessory', 'heart_pendant_tucked'], ['tattoo', 'female_tiny_comet'],
  ]) {
    const layer = artboard.locator(`[data-avatar-slot="${slot}"]`);
    assert.ok((await layer.getAttribute('src')).includes(file));
    await layer.evaluate((node) => node.decode());
  }
  assert.ok((await artboard.locator('[data-avatar-slot="frontHair"]').getAttribute('style')).includes('clip-path: polygon'));
  await page.getByLabel('Headwear', { exact: true }).selectOption('ribbon-bow');
  assert.ok(!(await artboard.locator('[data-avatar-slot="frontHair"]').getAttribute('style')).includes('clip-path'));
  await page.getByLabel('Piercing', { exact: true }).selectOption('ring');
  assert.equal(await artboard.locator('[data-avatar-slot="earrings"]').count(), 0);
  assert.match(await artboard.locator('[data-avatar-slot="piercing"]').getAttribute('src'), /female_copper_ring/);
  await hairstyle.selectOption('Bald');
  assert.match(await page.getByTestId('avatar-support').textContent(), /Fully supported/);
  assert.equal(await artboard.locator('[data-avatar-slot="frontHair"],[data-avatar-slot="backHair"]').count(), 0);
  await hairstyle.selectOption('Curtains');
  assert.match(await page.getByTestId('avatar-support').textContent(), /procedural fallback/);
  assert.equal(await artboard.locator('[data-avatar-slot="frontHair"]').count(), 0);

  await hairstyle.selectOption('Bob');
  const rendering = page.getByTestId('avatar-rendering');
  const availability = page.getByTestId('template-availability');
  const age = page.getByRole('spinbutton', { name: 'Representative age' });
  const stage = page.getByLabel('Age stage', { exact: true });
  const procedural = page.getByTestId('procedural-portrait');
  assert.equal(await rendering.textContent(), 'Modular PNG');
  const adultLayers = await artboard.locator('img').evaluateAll((images) => images.map(({ src }) => src));
  await stage.selectOption('teen');
  assert.equal(await age.inputValue(), '15');
  assert.equal(await page.getByLabel('Template').inputValue(), 'teen-female');
  assert.match(await availability.textContent(), /Registered.*teen-female/);
  assert.equal(await rendering.textContent(), 'Procedural fallback');
  assert.equal(await page.getByLabel('Preset').inputValue(), 'teen-face');
  assert.match(await page.getByTestId('avatar-support').textContent(), /Preview only/);
  assert.deepEqual(await artboard.locator('img').evaluateAll((images) => images.map((image) => image.dataset.avatarSlot)),
    ['head', 'eyebrows', 'eyes', 'nose', 'mouth']);
  assert.match(await reference.getAttribute('src'), /female_teen_reference/);
  assert.ok(await checkImage(reference, 1254, 1254));
  assert.equal(await page.getByLabel('Hair color', { exact: true }).inputValue(), 'Honey');
  assert.equal(await page.getByLabel('Eye color', { exact: true }).inputValue(), 'Violet');
  await age.fill('18');
  assert.equal(await stage.inputValue(), 'adult');
  assert.equal(await rendering.textContent(), 'Modular PNG');
  assert.deepEqual(await artboard.locator('img').evaluateAll((images) => images.map(({ src }) => src)), adultLayers);
  await age.fill('44');
  assert.equal(await rendering.textContent(), 'Modular PNG');
  await age.fill('45');
  assert.match(await availability.textContent(), /Registered.*mature-female/);
  assert.match(await rendering.textContent(), /^Modular PNG/);
  for (const sex of ['male', 'female']) {
    await page.getByLabel('Template').selectOption(`mature-${sex}`);
    assert.equal(await age.inputValue(), '55');
    assert.match(await rendering.textContent(), /^Modular PNG/);
    assert.match(await head.getAttribute('src'), new RegExp(`/${sex}_adult_base\\.png`));
    assert.match(await reference.getAttribute('src'), new RegExp(`/${sex}_mature_reference\\.png`));
    assert.ok(await checkImage(reference, 1254, 1254));
    const compositionBox = await artboard.boundingBox();
    const referenceBox = await reference.boundingBox();
    assert.equal(compositionBox.width, referenceBox.width);
    assert.equal(compositionBox.y, referenceBox.y);
    const study = page.getByRole('combobox', { name: 'Study composition' });
    const referenceSelect = page.getByRole('combobox', { name: 'Comparison reference' });
    assert.equal(await study.inputValue(), 'face');
    assert.match(await availability.textContent(), new RegExp(`Registered.*mature-${sex}`));
    assert.deepEqual(await artboard.locator('img[data-avatar-slot]').evaluateAll((layers) =>
      layers.map((layer) => layer.dataset.avatarSlot)), ['head', 'aging', 'eyebrows', 'eyes', 'nose', 'mouth']);
    const runtimeAging = artboard.locator('[data-avatar-slot="aging"]');
    const ageFile = await runtimeAging.getAttribute('src');
    assert.match(ageFile, new RegExp(`aging_mature_${sex}\\.png`));
    await runtimeAging.evaluate((image) => image.decode());
    assert.match(await page.getByRole('table').last().textContent(), new RegExp(`aging_mature_${sex}`));
    const agingToggle = page.getByRole('checkbox', { name: 'Runtime aging' });
    await agingToggle.uncheck();
    assert.equal(await runtimeAging.count(), 0);
    await agingToggle.check();
    assert.equal(await runtimeAging.count(), 1);
    for (const skin of ['0', '1', '2', '3', '4', '5']) {
      await page.getByLabel('Skin tone', { exact: true }).selectOption(skin);
      assert.match(await runtimeAging.getAttribute('src'), skin === '0' ?
        /layers\/aligned\/aging_mature_/ : new RegExp(`aging_mature_${sex}\\.skin-${skin}\\.png`));
      await runtimeAging.evaluate((image) => image.decode());
    }
    for (const [field, value] of [['Eye shape', 'Round'], ['Eyebrows', 'Arched'], ['Nose', 'Wide'], ['Mouth', 'Full']]) {
      await page.getByRole('combobox', { name: field, exact: true }).selectOption(value);
    }
    assert.equal(await runtimeAging.count(), 1);
    const identity = (await artboard.locator('img[data-avatar-slot]').evaluateAll((layers) =>
      layers.filter(({ dataset }) => dataset.avatarSlot !== 'aging').map(({ src }) => src)));
    await study.selectOption('adult-face');
    assert.equal(await runtimeAging.count(), 0);
    assert.deepEqual(await artboard.locator('img[data-avatar-slot]').evaluateAll((layers) => layers.map(({ src }) => src)), identity);
    await study.selectOption('face');
    for (const size of [144, 44, 36]) {
      const thumbnail = page.getByTestId(`composition-${size}`);
      assert.equal(await thumbnail.evaluate((node) => node.offsetWidth), size);
      assert.equal(await thumbnail.locator('[data-avatar-slot="aging"]').count(), 1);
    }
    await study.selectOption('study');
    const masks = artboard.locator('[data-age-detail]');
    assert.equal(await masks.count(), 3);
    const stacks = await artboard.locator('[data-age-detail], img[data-avatar-slot]').evaluateAll(
      (layers) => layers.map((layer) => layer.dataset.ageDetail ?? layer.dataset.avatarSlot));
    assert.ok(stacks.indexOf('head') < stacks.indexOf('forehead') && stacks.indexOf('nasolabial') < stacks.indexOf('eyes'));
    const colors = new Set();
    for (const skin of ['0', '1', '2', '3', '4', '5']) {
      await page.getByLabel('Skin tone', { exact: true }).selectOption(skin);
      const mask = await masks.first().evaluate(async (layer) => {
        const style = getComputedStyle(layer);
        const image = new Image();
        image.src = style.maskImage.slice(5, -2);
        await image.decode();
        return { color: style.backgroundColor, size: image.naturalWidth };
      });
      assert.equal(mask.size, 1254);
      colors.add(mask.color);
    }
    assert.equal(colors.size, 6);
    const underEye = page.getByRole('checkbox', { name: 'Under-eye creases' });
    await underEye.uncheck();
    assert.equal(await masks.count(), 2);
    await underEye.check();
    await page.getByRole('checkbox', { name: 'Show anchors' }).check();
    assert.equal(await artboard.locator('.marker--mature').count(), 5);
    await page.getByRole('slider', { name: /Reference overlay/ }).fill('50');
    assert.equal(await artboard.locator('.reference-overlay').evaluate((img) => getComputedStyle(img).opacity), '0.5');
    await referenceSelect.selectOption('adult');
    assert.ok(await checkImage(reference, sex === 'male' ? 1254 : 1200, sex === 'male' ? 1254 : 1200));
    assert.equal(await artboard.locator('.marker--mature').count(), 0);
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.equal(await artboard.evaluate((board) => board.offsetWidth), 1254);
    for (const size of [144, 44, 36]) {
      const thumbnail = page.getByTestId(`composition-${size}`);
      assert.equal(await thumbnail.evaluate((node) => node.offsetWidth), size);
      assert.equal(await thumbnail.locator('[data-age-detail]').count(), 3);
    }
    await study.selectOption('base');
    assert.equal(await masks.count(), 0);
    assert.equal(await artboard.locator('img[data-avatar-slot]').count(), 1);
    await study.selectOption('adult');
    assert.equal(await masks.count(), 0);
    assert.ok(await artboard.locator('img[data-avatar-slot]').count() > 1);
    await study.selectOption('hair');
    await page.getByRole('checkbox', { name: '1:1 pixels' }).uncheck();
    await page.getByRole('slider', { name: /Reference overlay/ }).fill('0');
    const range = page.getByRole('slider', { name: 'Mature preview age' });
    const profile = page.getByRole('combobox', { name: 'Aging profile' });
    const hair = page.getByRole('combobox', { name: 'Hairstyle', exact: true });
    const color = page.getByRole('combobox', { name: 'Hair color', exact: true });
    const dyed = page.getByRole('checkbox', { name: 'Dyed hair' });
    const front = artboard.locator('canvas[data-avatar-slot="frontHair"]');
    const gray = page.getByTestId('gray-level');
    assert.equal(await referenceSelect.inputValue(), 'original-hair');
    assert.equal(await profile.inputValue(), '4');
    assert.equal(await gray.textContent(), 'Gray level 1 / 4');
    await front.and(artboard.locator('[data-pigment-ready="true"]')).waitFor();
    await range.fill('45');
    assert.equal(await age.inputValue(), '45');
    assert.equal(await front.count(), 0);
    await profile.selectOption('0');
    await range.fill('64');
    assert.equal(await age.inputValue(), '64');
    assert.equal(await gray.textContent(), 'Gray level 3 / 4');
    for (const palette of ['Copper', 'Ink', 'Chestnut', 'Honey', 'Ash', 'Plum']) {
      await color.selectOption(palette);
      await front.and(artboard.locator('[data-pigment-ready="true"]')).waitFor();
      assert.equal(await front.getAttribute('data-gray-levels'), '1,2,3');
    }
    const originalHair = page.getByTestId('hair-comparison').locator('img[data-avatar-slot="frontHair"]');
    const adultSource = await originalHair.getAttribute('src');
    const style = sex === 'male' ? 'Tousled' : 'Bob';
    const assetId = avatarManifest.catalog[`adult-${sex}`].hair[style].frontHair;
    const crops = avatarManifest.layers[assetId].grayPigment.filter(([level]) => level <= 3).map(([level, x, y]) => ({
      x, y, source: 'data:image/png;base64,' +
        readFileSync(new URL('../assets/avatars/' + grayPigmentFile(assetId, level), import.meta.url)).toString('base64'),
    }));
    const pixelChanges = await front.evaluate(async (canvas, { adultSource, crops }) => {
      const original = new Image();
      original.src = adultSource;
      await original.decode();
      const scratch = document.createElement('canvas');
      scratch.width = canvas.width;
      scratch.height = canvas.height;
      const ctx = scratch.getContext('2d');
      ctx.drawImage(original, 0, 0);
      const raw = ctx.getImageData(0, 0, scratch.width, scratch.height).data;
      ctx.clearRect(0, 0, scratch.width, scratch.height);
      for (const { x, y, source } of crops) {
        const mask = new Image();
        mask.src = source;
        await mask.decode();
        ctx.drawImage(mask, x, y);
      }
      const mask = ctx.getImageData(0, 0, scratch.width, scratch.height).data;
      const actual = canvas.getContext('2d').getImageData(0, 0, scratch.width, scratch.height).data;
      let alpha = 0, outside = 0, inside = 0;
      for (let i = 0; i < raw.length; i += 4) {
        if (raw[i + 3] !== actual[i + 3]) alpha++;
        if (raw[i] === actual[i] && raw[i + 1] === actual[i + 1] && raw[i + 2] === actual[i + 2]) continue;
        if (mask[i + 3]) inside++;
        else outside++;
      }
      return { alpha, outside, inside };
    }, { adultSource, crops });
    assert.equal(pixelChanges.alpha, 0, 'Pigmentation must preserve original alpha, including Male alpha 253');
    assert.equal(pixelChanges.outside, 0, 'RGB outside the active strand crops must be identical');
    assert.ok(pixelChanges.inside > 100);
    await dyed.check();
    assert.equal(await gray.textContent(), 'Gray level 0 / 4');
    assert.equal(await front.count(), 0);
    assert.equal(await artboard.locator('img[data-avatar-slot="frontHair"]').getAttribute('src'), adultSource);
    await dyed.uncheck();
    await profile.selectOption('');
    assert.equal(await gray.textContent(), 'Gray level 0 / 4');
    await profile.selectOption('0');
    await hair.selectOption(sex === 'male' ? 'Mullet' : 'Ponytail');
    await artboard.locator('canvas[data-avatar-slot="backHair"][data-pigment-ready="true"]').waitFor();
    const rear = page.getByRole('checkbox', { name: 'Back hair', exact: true });
    await rear.uncheck();
    assert.equal(await artboard.locator('[data-avatar-slot="backHair"]').count(), 0);
    await rear.check();
    await page.getByRole('checkbox', { name: 'Show hair frames' }).check();
    assert.ok(await artboard.locator('.component-bounds').count() >= 2);
    await referenceSelect.selectOption('adult-hair');
    assert.equal(await page.getByTestId('hair-comparison').locator('[data-avatar-slot="aging"]').count(), 0);
    await hair.selectOption('Bald');
    assert.match(await gray.textContent(), /Bald/);
    assert.equal(await artboard.locator('[data-avatar-slot$="Hair"]').count(), 0);
    assert.equal(await artboard.locator('[data-avatar-slot="aging"]').count(), 1);
    await hair.selectOption(sex === 'male' ? 'Mullet' : 'Ponytail');
    await study.selectOption('complete');
    assert.equal(await age.inputValue(), '64');
    assert.equal(await gray.textContent(), 'Gray level 3 / 4');
    const support = page.getByTestId('mature-support');
    assert.match(await support.textContent(), /Fully supported/);
    const choose = (name) => page.getByRole('combobox', { name, exact: true });
    const outfit = choose('Outfit');
    const bySlot = (slot) => artboard.locator(`[data-avatar-slot="${slot}"]`);
    const known = sex === 'male' ? ['Formal Suit', 'Blue Layers', 'Casual Tee', 'Denim Jacket', 'Hoodie'] :
      ['Formal Suit', 'Ribbon Blouse', 'Half-Zip', 'Hanni Layered Tee', 'Cherry Tank Top'];
    assert.deepEqual((await outfit.locator('optgroup[label="Basic Outfits"] option').allTextContents()).map((label) => label.trim()), known);
    for (const index of ['0', '1', '2', '3', '4']) {
      await outfit.selectOption(index);
      assert.equal(await bySlot('outfit').count(), 1);
      const open = sex === 'female' && index === '4';
      assert.equal(await bySlot('upperBody').count(), open ? 1 : 0);
      assert.equal(await bySlot('collar').count(), open ? 0 : 1);
      assert.equal((await head.evaluate((element) => getComputedStyle(element).clipPath)) !== 'none', open);
    }
    await outfit.selectOption(sex === 'male' ? 'leather-jacket' : 'female-black-halter');
    await choose('Neck accessory').selectOption(sex === 'male' ? 'moon-chain' : 'heart-pendant');
    assert.match(await bySlot('neckAccessory').getAttribute('src'), /_tucked\.png/);
    await choose('Headwear').selectOption(sex === 'male' ? 'nba-snapback' : 'french-beret');
    await choose('Eyewear').selectOption('tide-frames');
    if (sex === 'male') await choose('Facial hair').selectOption('Full Beard');
    else await choose('Makeup').selectOption('On');
    await front.and(artboard.locator('[data-pigment-ready="true"]')).waitFor();
    const clip = await front.evaluate((canvas) => getComputedStyle(canvas).clipPath);
    assert.match(clip, /polygon\(/);
    assert.equal(await bySlot('headwear').count(), 1);
    const order = await artboard.locator('[data-avatar-slot]').evaluateAll((layers) => layers.map((node) => node.dataset.avatarSlot));
    assert.equal(order.indexOf('aging'), order.indexOf('head') + 1);
    assert.ok(order.indexOf('glasses') > order.indexOf('aging') && order.at(-1) === 'headwear');
    await dyed.check();
    assert.equal(await front.count(), 0);
    assert.equal(await bySlot('frontHair').evaluate((image) => getComputedStyle(image).clipPath), clip);
    await dyed.uncheck();
    await referenceSelect.selectOption('adult-hair');
    assert.equal(await page.getByTestId('hair-comparison').locator('[data-avatar-slot="outfit"]').count(), 1);
    assert.equal(await page.getByTestId('hair-comparison').locator('[data-avatar-slot="aging"]').count(), 0);
    await page.getByRole('checkbox', { name: 'Runtime aging' }).uncheck();
    assert.equal(await bySlot('aging').count(), 0);
    await page.getByRole('checkbox', { name: 'Runtime aging' }).check();
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.deepEqual(await artboard.evaluate((board) => [board.offsetWidth, board.offsetHeight]), [1254, 1254]);
    for (const size of [144, 44, 36]) {
      const thumbnail = page.getByTestId(`composition-${size}`);
      assert.equal(await thumbnail.evaluate((node) => node.offsetWidth), size);
      assert.equal(await thumbnail.locator('[data-avatar-slot="aging"]').count(), 1);
      await thumbnail.locator('canvas[data-pigment-ready="true"]').first().waitFor();
    }
    if (sex === 'female') {
      await choose('Headwear').selectOption('ribbon-bow');
      await hair.selectOption('Bald');
      assert.match(await support.textContent(), /Incomplete modular scene/);
      assert.match(await artboard.locator('..').locator('..').textContent(), /requires fitted hair/i);
      assert.equal(await choose('Headwear').inputValue(), 'ribbon-bow');
      assert.equal(await bySlot('headwear').count(), 0);
    }
    await choose('Headwear').selectOption('Sun Hat');
    assert.match(await support.textContent(), /Incomplete modular scene/);
    assert.equal(await choose('Headwear').inputValue(), 'Sun Hat');
    assert.equal(await rendering.textContent(), 'Procedural fallback');
  }
  await age.fill('90');
  assert.match(await availability.textContent(), /Registered.*elder-female/);
  assert.match(await rendering.textContent(), /^Modular PNG/);
  for (const sex of ['male', 'female']) {
    await page.getByLabel('Template').selectOption(`elder-${sex}`);
    assert.equal(await age.inputValue(), '75');
    assert.match(await rendering.textContent(), /^Modular PNG/);
    const study = page.getByLabel('Study composition');
    const comparison = page.getByLabel('Comparison reference');
    const aging = artboard.locator('[data-avatar-slot="aging"]');
    assert.equal(await study.inputValue(), 'face');
    assert.match(await reference.getAttribute('src'), new RegExp(`${sex}_elder_reference\\.png`));
    assert.ok(await checkImage(reference, 1254, 1254));
    for (const [field, option] of [['Eye shape', 'Round'], ['Eyebrows', 'Arched'], ['Nose', 'Wide'], ['Mouth', 'Full'],
      ['Eye color', 'Green'], ['Hair color', 'Honey']]) {
      await page.getByRole('combobox', { name: field, exact: true }).selectOption(option);
    }
    assert.match(await page.getByTestId('compatibility-eyes').textContent(), /Round.*exact/);
    for (const skin of ['0', '1', '2', '3', '4', '5']) {
      await page.getByLabel('Skin tone', { exact: true }).selectOption(skin);
      assert.match(await aging.getAttribute('src'), new RegExp(`aging_elder_${sex}${skin === '0' ? '' : '\\.skin-' + skin}\\.png`));
      await aging.evaluate((image) => image.decode());
    }
    await page.getByRole('checkbox', { name: 'Runtime aging' }).uncheck();
    assert.equal(await aging.count(), 0);
    await page.getByRole('checkbox', { name: 'Runtime aging' }).check();
    await page.getByRole('checkbox', { name: 'Show anchors' }).check();
    assert.equal(await artboard.locator('.marker--mature').count(), 5);
    await page.getByRole('checkbox', { name: 'Show frames' }).check();
    assert.equal(await artboard.locator('.component-bounds').count(), 5);
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.deepEqual(await artboard.evaluate((board) => [board.offsetWidth, board.offsetHeight]), [1254, 1254]);
    await page.getByRole('slider', { name: 'Reference overlay' }).fill('30');
    assert.equal(await artboard.locator('.reference-overlay').evaluate((node) => getComputedStyle(node).opacity), '0.3');
    await page.getByRole('slider', { name: 'Reference overlay' }).fill('0');
    await comparison.selectOption('adult');
    const panel = page.getByTestId('elder-comparison');
    assert.equal(await panel.locator('[data-avatar-slot="aging"]').count(), 0);
    assert.equal(await panel.locator('[data-avatar-slot="eyes"]').getAttribute('src'),
      await artboard.locator('[data-avatar-slot="eyes"]').getAttribute('src'));
    await comparison.selectOption('mature');
    assert.match(await panel.locator('[data-avatar-slot="aging"]').getAttribute('src'), /aging_mature/);
    for (const pixels of [144, 44, 36]) {
      const thumbnail = page.getByTestId(`composition-${pixels}`);
      assert.equal(await thumbnail.evaluate((node) => node.offsetWidth), pixels);
      await thumbnail.locator('[data-avatar-slot="aging"]').evaluate((image) => image.decode());
    }
    await study.selectOption('study');
    assert.equal(await aging.count(), 0);
    assert.equal(await artboard.locator('[data-age-detail]').count(), sex === 'male' ? 4 : 5);
    await page.getByRole('checkbox', { name: 'Outer-eye lines' }).uncheck();
    assert.equal(await artboard.locator('[data-age-detail="outer-eye"]').count(), 0);
    assert.equal(await artboard.locator('[data-age-detail="under-eye"]').count(), 1);
    await study.selectOption('base');
    assert.equal(await artboard.locator('[data-avatar-slot]').count(), 1);
    await study.selectOption('face');
    assert.equal(await aging.count(), 1);
    await study.selectOption('complete');
    const control = (name) => page.getByRole('combobox', { name, exact: true });
    const support = page.getByTestId('elder-support');
    const gray = page.getByTestId('gray-level');
    const elderAge = page.getByRole('spinbutton', { name: 'Elder preview age' });
    const front = artboard.locator('canvas[data-avatar-slot="frontHair"]');
    const extra = front.and(artboard.locator('[data-elder-pigment="true"][data-pigment-ready="true"]'));
    assert.equal(await elderAge.inputValue(), '75');
    assert.match(await support.textContent(), /Fully supported/);
    assert.equal(await gray.textContent(), 'Gray level 4 / 4');
    await extra.waitFor();
    for (const [age, rank] of [[65, 3], [70, 3], [71, 4], [82, 4], [90, 4]]) {
      await elderAge.fill(String(age));
      assert.equal(await gray.textContent(), `Gray level ${rank} / 4`);
      assert.equal(await front.and(artboard.locator('[data-elder-pigment="true"]')).count(), rank === 4 ? 1 : 0);
    }
    await control('Aging profile').selectOption('');
    assert.equal(await gray.textContent(), 'Gray level 3 / 4');
    await control('Aging profile').selectOption('11');
    await elderAge.fill('75');
    assert.equal(await gray.textContent(), 'Gray level 3 / 4');
    await elderAge.fill('82');
    assert.equal(await gray.textContent(), 'Gray level 4 / 4');
    await control('Headwear').selectOption('nba-snapback');
    await control('Hair color').selectOption('Ash');
    await extra.waitFor();
    const clip = await front.evaluate((node) => getComputedStyle(node).clipPath);
    assert.match(clip, /polygon\(/);
    const dyed = page.getByRole('checkbox', { name: 'Dyed hair' });
    await dyed.check();
    assert.equal(await gray.textContent(), 'Gray level 0 / 4');
    assert.equal(await front.count(), 0);
    assert.equal(await artboard.locator('img[data-avatar-slot="frontHair"]').evaluate((node) => getComputedStyle(node).clipPath), clip);
    await dyed.uncheck();
    await control('Outfit').selectOption(sex === 'male' ? 'leather-jacket' : 'female-black-halter');
    await control('Neck accessory').selectOption(sex === 'male' ? 'moon-chain' : 'heart-pendant');
    assert.equal(await artboard.locator('[data-avatar-slot="upperBody"]').count(), sex === 'female' ? 1 : 0);
    assert.equal(await artboard.locator('[data-avatar-slot="collar"]').count(), sex === 'male' ? 1 : 0);
    assert.match(await artboard.locator('[data-avatar-slot="neckAccessory"]').getAttribute('src'), /_tucked\.png$/);
    const rear = page.getByRole('checkbox', { name: 'Back hair', exact: true });
    await rear.uncheck();
    assert.equal(await artboard.locator('[data-avatar-slot="backHair"]').count(), 0);
    await rear.check();
    await comparison.selectOption('mature');
    assert.equal(await panel.locator('[data-avatar-slot="outfit"]').count(), 1);
    assert.equal(await panel.locator('[data-elder-pigment]').count(), 0);
    await comparison.selectOption('adult');
    assert.equal(await panel.locator('[data-avatar-slot="aging"]').count(), 0);
    if (sex === 'female') {
      await control('Headwear').selectOption('ribbon-bow');
      await control('Hairstyle').selectOption('Bald');
      assert.match(await support.textContent(), /Incomplete modular scene/);
      assert.match(await artboard.locator('..').locator('..').textContent(), /requires fitted hair/);
      assert.equal(await control('Headwear').inputValue(), 'ribbon-bow');
    }
    await control('Hairstyle').selectOption('Tied');
    assert.match(await page.getByTestId('compatibility-hair').textContent(), /Tied.*unresolved/);
    assert.equal(await rendering.textContent(), 'Procedural fallback');
  }
  for (const sex of ['male', 'female']) {
    await page.getByLabel('Template').selectOption(`teen-${sex}`);
    assert.equal(await rendering.textContent(), 'Modular PNG · Exact');
    for (const [field, value] of [
      ['Eye shape', 'Sharp'], ['Eyebrows', 'Arched'], ['Nose', 'Upturned'], ['Mouth', 'Full'],
      ['Eye color', 'Green'], ['Hair color', 'Honey'], ['Skin tone', '5'], ['Background', '4'],
    ]) await page.getByLabel(field, { exact: true }).selectOption(value);
    assert.ok(!(await page.locator('.appearance-panel').textContent()).includes('Missing PNG'));
    assert.equal(await page.getByLabel('Hairstyle', { exact: true }).count(), 0);
    assert.equal(await page.getByLabel('Outfit', { exact: true }).count(), 0);
    for (const [slot, suffix] of [
      ['head', 'base.skin-5'], ['eyes', 'sharp_amber.eye-green'], ['eyebrows', 'arched.hair-honey'],
      ['nose', 'upturned.skin-5'], ['mouth', 'full.skin-5'],
    ]) {
      const layer = artboard.locator(`[data-avatar-slot="${slot}"]`);
      assert.ok((await layer.getAttribute('src')).includes(suffix));
      assert.ok((await layer.getAttribute('src')).includes(suffix.startsWith('base') ? `${sex}_teen_` : `_teen_${sex}_`));
      await layer.evaluate((img) => img.decode());
    }
    assert.match(await reference.getAttribute('src'), new RegExp(`${sex}_teen_reference`));
    const compositionBox = await artboard.boundingBox();
    const referenceBox = await reference.boundingBox();
    assert.equal(compositionBox.width, referenceBox.width);
    assert.equal(compositionBox.y, referenceBox.y);
    await page.getByRole('checkbox', { name: 'Show bounds' }).check();
    assert.equal(await artboard.locator('.component-bounds').count(), 4);
    const eyesToggle = page.locator('.inspector').getByRole('checkbox', { name: /^Eyes/ });
    await eyesToggle.uncheck();
    assert.equal(await artboard.locator('[data-avatar-slot="eyes"]').count(), 0);
    assert.equal(await artboard.locator('.component-bounds').count(), 3);
    await eyesToggle.check();
    await page.getByRole('slider', { name: /Reference overlay/ }).fill('50');
    assert.equal(await artboard.locator('.reference-overlay').evaluate((image) => getComputedStyle(image).opacity), '0.5');
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.equal(await artboard.evaluate((node) => node.offsetWidth), 1254);
    for (const size of [144, 44, 36]) {
      const thumbnail = page.getByTestId(`composition-${size}`);
      assert.equal(await thumbnail.evaluate((node) => node.offsetWidth), size);
      assert.equal(await thumbnail.locator('img[data-avatar-slot]').count(), 5);
    }
    await page.getByLabel('Preset').selectOption('base');
    assert.equal(await artboard.locator('img[data-avatar-slot]').count(), 1);
    await page.getByLabel('Preset').selectOption('teen-face');
    assert.equal(await artboard.locator('img[data-avatar-slot]').count(), 5);
  }
  await page.getByLabel('Preset').selectOption('teen-hair');
  for (const [sex, style, alternate, provisional] of [
    ['male', 'Tousled', 'Buzz Cut', 'Mullet'],
    ['female', 'Bob', 'Bun', 'Two-Tone Long Layers'],
  ]) {
    await page.getByLabel('Template').selectOption(`teen-${sex}`);
    assert.equal(await page.getByLabel('Preset').inputValue(), 'teen-hair');
    assert.equal(await rendering.textContent(), 'Modular PNG · Exact');
    const styles = page.getByLabel('Hairstyle', { exact: true });
    await styles.selectOption(style);
    await page.getByLabel('Hair color', { exact: true }).selectOption('Ink');
    await page.getByLabel('Eye shape', { exact: true }).selectOption('Round');
    assert.match(await page.getByTestId('avatar-support').textContent(), /Hairstyle prototype.*Preview only/);
    const inspector = page.locator('.inspector');
    for (const [slot, pass, label] of [['frontHair', 'front', 'Front hair'], ['backHair', 'back', 'Back hair']]) {
      const layer = artboard.locator(`[data-avatar-slot="${slot}"]`);
      assert.match(await layer.getAttribute('src'), new RegExp(`hair_teen_${sex}_${style.toLowerCase()}_${pass}\\.hair-ink`));
      await layer.evaluate((img) => img.decode());
      const toggle = inspector.getByRole('checkbox', { name: new RegExp(`^${label}`) });
      await toggle.uncheck();
      assert.equal(await layer.count(), 0);
      await toggle.check();
      assert.equal(await layer.count(), 1);
    }
    assert.match(await artboard.locator('[data-avatar-slot="eyebrows"]').getAttribute('src'), /classic\.hair-ink/);
    assert.match(await artboard.locator('[data-avatar-slot="eyes"]').getAttribute('src'), /round_amber/);
    await page.getByRole('checkbox', { name: 'Show bounds' }).check();
    assert.equal(await artboard.locator('.component-bounds').count(), 6);
    await page.getByRole('slider', { name: /Reference overlay/ }).fill('35');
    assert.equal(await artboard.locator('.reference-overlay').evaluate((img) => getComputedStyle(img).opacity), '0.35');
    const adultComparison = page.getByRole('checkbox', { name: 'Compare with adult source' });
    await adultComparison.check();
    assert.equal(await artboard.locator('.reference-overlay').count(), 0);
    const adultHair = page.getByTestId('adult-hair-source').locator('[data-avatar-slot="frontHair"]');
    assert.match(await adultHair.getAttribute('src'), new RegExp(`hair_${sex}_${style.toLowerCase()}_front\\.hair-ink`));
    await adultHair.evaluate((image) => image.decode());
    await adultComparison.uncheck();
    assert.match(await reference.getAttribute('src'), /_teen_reference/);
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.equal(await artboard.evaluate((node) => node.offsetWidth), 1254);
    for (const size of [144, 44, 36]) {
      const portrait = page.getByTestId(`composition-${size}`);
      assert.equal(await portrait.evaluate((element) => element.offsetWidth), size);
      await portrait.locator('[data-avatar-slot="frontHair"]').evaluate((img) => img.decode());
    }
    await styles.selectOption(alternate);
    assert.match(await page.getByTestId('avatar-support').textContent(), /Preview only/);
    await styles.selectOption(provisional);
    assert.ok(await page.getByText('This hairstyle still needs an outfit occlusion check.').isVisible());
    await styles.selectOption('Bald');
    assert.equal(await artboard.locator('[data-avatar-slot="frontHair"], [data-avatar-slot="backHair"]').count(), 0);
    assert.match(await page.getByTestId('avatar-support').textContent(), /Preview only/);
    await styles.selectOption('Curly Hair');
    assert.equal(await rendering.textContent(), 'Procedural fallback');
    assert.match(await styles.locator('option:checked').textContent(), /Missing PNG/);
    assert.ok(await page.getByText('No PNG mapping for hair: Curly Hair.').isVisible());
    assert.equal(await artboard.locator('[data-avatar-slot]').count(), 5);
  }
  await page.getByLabel('Preset').selectOption('teen-avatar');
  for (const [sex, labels, initialHair, reviewed] of [
    ['male', ['Raglan Crewneck', 'Blue Layers', 'Graphite Sports Tee', 'Denim Jacket', 'Ivory Quarter-Zip'], 'Tousled', ['Mullet']],
    ['female', ['Hanni Layered Tee', 'Layered Sailor Tee', 'Blue Half-Zip', 'NewJeans Jersey', 'Ribbon Blouse'], 'Bob',
      ['Ponytail', 'Short Wolf Cut', 'Braided Shaggy Bob', 'Butterfly Bob', 'Two-Tone Long Layers']],
  ]) {
    await page.getByLabel('Template').selectOption(`teen-${sex}`);
    assert.equal(await page.getByLabel('Preset').inputValue(), 'teen-avatar');
    const outfit = page.getByLabel('Outfit', { exact: true });
    const style = page.getByLabel('Hairstyle', { exact: true });
    await outfit.selectOption('0');
    assert.equal(await outfit.locator('option:checked').textContent(), labels[0]);
    await style.selectOption(initialHair);
    assert.match(await page.getByTestId('avatar-support').textContent(), /Complete Teen composition.*Developer workbench/);
    assert.equal(await rendering.textContent(), 'Modular PNG · Exact');
    await page.getByLabel('Skin tone', { exact: true }).selectOption('5');
    await page.getByLabel('Hair color', { exact: true }).selectOption('Ink');
    await page.getByLabel('Eye color', { exact: true }).selectOption('Violet');
    for (const [slot, filename] of [
      ['outfit', `outfit_teen_${sex}_basic_0.png`], ['collar', `collar_teen_${sex}_basic_0.png`],
      ['head', `${sex}_teen_base.skin-5.png`], ['eyes', 'eye-violet'],
      ['frontHair', 'hair-ink'],
    ]) {
      const layer = artboard.locator(`[data-avatar-slot="${slot}"]`);
      assert.ok((await layer.getAttribute('src')).includes(filename));
      await layer.evaluate((img) => img.decode());
    }
    const inspector = page.locator('.inspector');
    for (const [slot, label] of [['outfit', 'Outfit'], ['collar', 'Front collar']]) {
      const layer = artboard.locator(`[data-avatar-slot="${slot}"]`);
      const toggle = inspector.getByRole('checkbox', { name: new RegExp(`^${label}`) });
      await toggle.uncheck();
      assert.equal(await layer.count(), 0);
      assert.equal(await artboard.locator(`[data-avatar-slot="${slot === 'outfit' ? 'collar' : 'outfit'}"]`).count(), 1);
      await toggle.check();
    }
    for (const choice of reviewed) {
      await style.selectOption(choice);
      assert.ok(await page.getByText('Hair occlusion checked with this basic outfit.').isVisible());
      const slots = await artboard.locator('img[data-avatar-slot]').evaluateAll((images) => images.map((image) => image.dataset.avatarSlot));
      assert.ok(slots.indexOf('backHair') >= 0 && slots.indexOf('backHair') < slots.indexOf('outfit'));
      assert.ok(slots.indexOf('head') < slots.indexOf('collar') && slots.indexOf('collar') < slots.indexOf('frontHair'));
    }
    await page.getByRole('checkbox', { name: 'Show bounds' }).check();
    assert.ok(await artboard.locator('.component-bounds[title="Front collar"]').isVisible());
    assert.match(await reference.getAttribute('src'), new RegExp(`${sex}_teen_reference`));
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.equal(await artboard.evaluate((node) => node.offsetWidth), 1254);
    for (const size of [144, 44, 36]) {
      const fitted = page.getByTestId(`composition-${size}`);
      assert.equal(await fitted.evaluate((node) => node.offsetWidth), size);
      await fitted.locator('[data-avatar-slot="collar"]').evaluate((img) => img.decode());
    }
    for (let index = 1; index <= 4; index++) {
      await outfit.selectOption(String(index));
      assert.equal(await outfit.locator('option:checked').textContent(), labels[index]);
      for (const slot of ['outfit', 'collar']) {
        const layer = artboard.locator(`[data-avatar-slot="${slot}"]`);
        assert.ok((await layer.getAttribute('src')).includes(`${slot}_teen_${sex}_basic_${index}.png`));
        await layer.evaluate((img) => img.decode());
      }
      assert.match(await artboard.locator('[data-avatar-slot="head"]').evaluate((img) => getComputedStyle(img).clipPath), /^polygon/);
      assert.ok(await page.getByText('Hair occlusion checked with this basic outfit.').isVisible());
    }
    const source = page.getByRole('checkbox', { name: 'Compare with source garment' });
    await source.check();
    await page.getByTestId('source-garment').evaluate((img) => img.decode());
    await source.uncheck();
    const requested = sex === 'male' ? 'Sweep' : 'Wavy Hair';
    const fitted = sex === 'male' ? 'Side Part' : 'Short Wolf Cut';
    await style.selectOption(requested);
    const row = page.getByRole('row').filter({ hasText: requested }).filter({ hasText: 'substituted' });
    assert.match(await row.textContent(), new RegExp(fitted));
    assert.equal(await style.inputValue(), requested);
    assert.equal(await rendering.textContent(), 'Modular PNG · Substituted');
    await outfit.selectOption('leather-jacket');
    assert.equal(await rendering.textContent(), 'Procedural fallback');
    assert.match(await page.getByTestId('avatar-support').textContent(), /missing or incompatible layers/);
    assert.ok(await page.getByText('No PNG mapping for outfit: leather-jacket.').isVisible());
    assert.equal(await page.getByText('Hair occlusion checked with this basic outfit.').count(), 0);
    assert.equal(await artboard.locator('[data-avatar-slot="outfit"], [data-avatar-slot="collar"]').count(), 0);
  }
  for (const sex of ['male', 'female']) {
    await page.getByLabel('Template').selectOption(`child-${sex}`);
    assert.equal(await age.inputValue(), '7');
    assert.match(await rendering.textContent(), /^Modular PNG/);
    assert.match(await availability.textContent(), new RegExp(`Registered.*child-${sex}`));
    const preset = page.getByLabel('Preset');
    assert.deepEqual(await preset.locator('option').allTextContents(), ['Clean Base Head', 'Facial Calibration', 'Hairstyle Calibration', 'Complete Child Avatar']);
    assert.equal(await preset.inputValue(), 'child-face');
    assert.match(await page.getByTestId('avatar-support').textContent(), /Child facial calibration · Developer workbench/);
    assert.equal(await artboard.locator('img[data-avatar-slot]').count(), 5);
    assert.ok(await checkImage(reference, 1254, 1254));
    assert.match(await reference.getAttribute('src'), new RegExp(`${sex}_child_reference`));
    assert.equal(await page.getByLabel('Hairstyle', { exact: true }).count(), 0);
    assert.equal(await page.getByLabel('Outfit', { exact: true }).count(), 0);

    await preset.selectOption('base');
    assert.equal(await artboard.locator('img[data-avatar-slot]').count(), 1);
    assert.ok(await checkImage(head, 1254, 1254));
    await preset.selectOption('child-face');
    for (const [field, value] of [
      ['Eye shape', 'Round'], ['Eyebrows', 'Arched'], ['Nose', 'Upturned'], ['Mouth', 'Small'],
      ['Eye color', 'Violet'], ['Hair color', 'Honey'], ['Skin tone', '5'], ['Background', '4'],
    ]) await page.getByLabel(field, { exact: true }).selectOption(value);
    for (const [slot, filename] of [
      ['head', 'base.skin-5'], ['eyebrows', 'arched.hair-honey'], ['eyes', 'round_amber.eye-violet'],
      ['nose', 'upturned.skin-5'], ['mouth', 'small.skin-5'],
    ]) {
      const layer = artboard.locator(`img[data-avatar-slot="${slot}"]`);
      await layer.evaluate((image) => image.decode());
      const src = await layer.getAttribute('src');
      assert.ok(src.includes('_child_') && src.includes(filename), src);
      assert.match(await page.getByTestId(`compatibility-${slot}`).textContent(), /exact/);
    }
    await page.getByRole('checkbox', { name: 'Show bounds' }).check();
    assert.equal(await artboard.locator('.component-bounds').count(), 4);
    assert.equal(await artboard.locator('[data-anchor="leftEye"]').count(), 1);
    await page.getByRole('slider', { name: /Reference overlay/ }).fill('40');
    assert.equal(await artboard.locator('.reference-overlay').evaluate((image) => getComputedStyle(image).opacity), '0.4');
    const comparison = page.getByRole('checkbox', { name: 'Compare with Teen source' });
    await comparison.check();
    const teenEye = page.getByTestId('teen-face-source').locator('[data-avatar-slot="eyes"]');
    await teenEye.evaluate((image) => image.decode());
    assert.match(await teenEye.getAttribute('src'), /eyes_teen_.*round_amber\.eye-violet/);
    assert.equal(await artboard.locator('.reference-overlay').count(), 0);
    await comparison.uncheck();
    await page.locator('.inspector').getByRole('checkbox', { name: /^Eyes / }).uncheck();
    assert.equal(await artboard.locator('[data-avatar-slot="eyes"]').count(), 0);
    await page.locator('.inspector').getByRole('checkbox', { name: /^Eyes / }).check();
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.deepEqual(await artboard.evaluate((element) => [element.clientWidth, element.clientHeight]), [1254, 1254]);
    for (const size of [144, 44, 36]) {
      const sample = page.getByTestId(`composition-${size}`);
      assert.equal(await sample.evaluate((element) => element.offsetWidth), size);
      await sample.locator('img').evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
    }
  }
  for (const [sex, defaultStyle, unsupported, other] of [
    ['male', 'Tousled', 'Middle Part', 'Buzz Cut'], ['female', 'Bob', 'Wavy Hair', 'Ponytail'],
  ]) {
    await page.getByLabel('Template').selectOption(`child-${sex}`);
    await page.getByLabel('Preset').selectOption('child-hair');
    assert.match(await rendering.textContent(), /^Modular PNG/);
    assert.equal(await age.inputValue(), '7');
    assert.match(await page.getByTestId('avatar-support').textContent(), /Child hairstyle calibration · Developer workbench/);
    assert.equal(await page.getByLabel('Outfit', { exact: true }).count(), 0);
    const style = page.getByLabel('Hairstyle', { exact: true });
    assert.equal(await style.inputValue(), defaultStyle);
    assert.match(await reference.getAttribute('src'), new RegExp(`${sex}_child_reference`));
    await page.getByLabel('Hair color', { exact: true }).selectOption('Plum');
    await page.getByLabel('Eye shape', { exact: true }).selectOption('Sharp');
    await page.getByLabel('Eyebrows', { exact: true }).selectOption('Straight');
    await style.selectOption(other);
    const slots = await artboard.locator('img[data-avatar-slot]').evaluateAll((images) => images.map((image) => image.dataset.avatarSlot));
    assert.deepEqual(slots, [
      ...(sex === 'female' ? ['backHair'] : []), 'head', 'eyebrows', 'eyes', 'nose', 'mouth', 'frontHair',
    ]);
    for (const [slot, file] of [['frontHair', `hair_child_${sex}_.*hair-plum`], ['eyebrows', 'straight.hair-plum'], ['eyes', 'sharp_amber']]) {
      const layer = artboard.locator(`[data-avatar-slot="${slot}"]`);
      assert.match(await layer.getAttribute('src'), new RegExp(file));
      await layer.evaluate((image) => image.decode());
    }
    const styles = style.locator('optgroup').first().locator('option');
    for (const choice of await styles.evaluateAll((options) => options.filter((option) =>
      !/ · (Uses|Age representation) /.test(option.textContent)).map((option) => option.value))) {
      await style.selectOption(choice);
      assert.equal(await artboard.locator('[data-avatar-slot="frontHair"]').count(), choice === 'Bald' ? 0 : 1);
      await artboard.locator('img').evaluateAll((elements) => Promise.all(elements.map((image) => image.decode())));
      assert.match(await page.getByTestId('compatibility-hair').textContent(), /exact/);
    }
    await style.selectOption(defaultStyle);
    for (const [slot, label] of [['backHair', 'Back hair'], ['frontHair', 'Front hair']]) {
      const toggle = page.locator('.inspector').getByRole('checkbox', { name: new RegExp(`^${label}`) });
      await toggle.uncheck();
      assert.equal(await artboard.locator(`[data-avatar-slot="${slot}"]`).count(), 0);
      await toggle.check();
    }
    await page.getByRole('checkbox', { name: 'Show bounds' }).check();
    assert.equal(await artboard.locator('.component-bounds[title="Front hair"], .component-bounds[title="Back hair"]').count(), 2);
    const comparison = page.getByLabel('Hair comparison', { exact: true });
    for (const stage of ['adult', 'teen']) {
      await comparison.selectOption(stage);
      await page.getByTestId(`${stage}-hair-source`).locator('[data-avatar-slot="frontHair"]').evaluate((image) => image.decode());
      assert.ok(await page.getByRole('slider', { name: /Reference overlay/ }).isDisabled());
    }
    await comparison.selectOption('reference');
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.equal(await artboard.evaluate((node) => node.clientWidth), 1254);
    for (const size of [144, 44, 36]) {
      const sample = page.getByTestId(`composition-${size}`);
      assert.equal(await sample.evaluate((node) => node.clientWidth), size);
      await sample.locator('[data-avatar-slot="frontHair"]').evaluate((image) => image.decode());
    }
    await style.selectOption(unsupported);
    assert.match(await style.locator('option:checked').textContent(), /Missing PNG/);
    assert.match(await page.getByTestId('compatibility-hair').textContent(), /unresolved/);
    assert.match(await page.getByTestId('avatar-support').textContent(), /missing or incompatible/);
    assert.equal(await artboard.locator('[data-avatar-slot="frontHair"]').count(), 0);
  }
  let reviewedChildPairs = 0;
  for (const [sex, labels] of [
    ['male', ['Raglan Crewneck', 'Blue Layers', 'Graphite Sports Tee', 'Denim Jacket', 'Ivory Quarter-Zip']],
    ['female', ['Hanni Layered Tee', 'Layered Sailor Tee', 'Blue Half-Zip', 'NewJeans Jersey', 'Ribbon Blouse']],
  ]) {
    await page.getByLabel('Template').selectOption(`child-${sex}`);
    await page.getByLabel('Preset').selectOption('child-avatar');
    assert.equal(await age.inputValue(), '7');
    assert.match(await rendering.textContent(), /^Modular PNG/);
    assert.match(await page.getByTestId('avatar-support').textContent(), /Child complete composition · Developer workbench/);
    const outfit = page.getByLabel('Outfit', { exact: true });
    const style = page.getByLabel('Hairstyle', { exact: true });
    const exactHair = await style.locator('optgroup').first().locator('option').evaluateAll((options) =>
      options.filter((option) => !/ · (Uses|Age representation) /.test(option.textContent)).map((option) => option.value));
    assert.deepEqual(await outfit.locator('optgroup').first().locator('option').allTextContents(), labels);
    assert.match(await reference.getAttribute('src'), new RegExp(`${sex}_child_reference`));
    await page.getByLabel('Skin tone', { exact: true }).selectOption('5');
    await page.getByLabel('Hair color', { exact: true }).selectOption('Honey');
    await page.getByLabel('Eye shape', { exact: true }).selectOption('Round');
    await page.getByRole('checkbox', { name: 'Show bounds' }).check();
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.equal(await artboard.evaluate((node) => node.clientWidth), 1254);
    for (const size of [144, 44, 36]) {
      assert.equal(await page.getByTestId(`composition-${size}`).evaluate((node) => node.clientWidth), size);
    }
    for (let index = 0; index < labels.length; index++) {
      await outfit.selectOption(String(index));
      for (const choice of exactHair) {
        await style.selectOption(choice);
        assert.ok(await page.getByText('Hair occlusion checked with this basic outfit.').isVisible());
        assert.match(await page.getByTestId('compatibility-outfit').textContent(), /exact/);
        await page.locator('[data-testid^="composition"] img[data-avatar-slot]').evaluateAll((images) =>
          Promise.all(images.map((image) => image.decode())));
        reviewedChildPairs++;
      }
      for (const slot of ['outfit', 'collar']) {
        assert.match(await artboard.locator(`[data-avatar-slot="${slot}"]`).getAttribute('src'),
          new RegExp(`${slot}_child_${sex}_basic_${index}\\.png`));
      }
      assert.match(await head.evaluate((image) => getComputedStyle(image).clipPath), /^polygon/);
    }
    for (const [slot, label] of [['outfit', 'Outfit'], ['collar', 'Front collar']]) {
      const toggle = page.locator('.inspector').getByRole('checkbox', { name: new RegExp(`^${label}`) });
      await toggle.uncheck();
      assert.equal(await artboard.locator(`[data-avatar-slot="${slot}"]`).count(), 0);
      await toggle.check();
    }
    await page.getByRole('checkbox', { name: 'Compare with source garment' }).check();
    await page.getByTestId('source-garment').evaluate((image) => image.decode());
    await page.getByRole('checkbox', { name: 'Compare with source garment' }).uncheck();
    const alternatives = sex === 'male' ? [['Crop', 'French Crop'], ['Sweep', 'Side Part']] :
      [['Crop', 'Bob'], ['Sweep', 'Butterfly Bob'], ['Tousled', 'Short Wolf Cut']];
    for (const [requested, resolved] of alternatives) {
      await style.selectOption(requested);
      const status = sex === 'male' ? 'substituted' : 'represented';
      assert.match(await page.getByTestId('compatibility-hair').textContent(), new RegExp(`${resolved}.*${status}`));
      assert.equal(await style.inputValue(), requested);
    }
    await outfit.selectOption('leather-jacket');
    assert.match(await page.getByTestId('compatibility-outfit').textContent(), /unresolved/);
    assert.ok(await page.getByText('No PNG mapping for outfit: leather-jacket.').isVisible());
    assert.equal(await artboard.locator('[data-avatar-slot="outfit"], [data-avatar-slot="collar"]').count(), 0);
  }
  assert.equal(reviewedChildPairs, 90);
  let reviewedInfantPairs = 0;
  for (const sex of ['male', 'female']) {
    await page.getByLabel('Template').selectOption(`infant-${sex}`);
    assert.equal(await age.inputValue(), '1');
    assert.match(await rendering.textContent(), /^Modular PNG/);
    assert.match(await availability.textContent(), new RegExp(`Registered.*infant-${sex}`));
    const preset = page.getByLabel('Preset');
    assert.deepEqual(await preset.locator('option').allTextContents(),
      ['Clean Base Head', 'Facial Calibration', 'Hairstyle Calibration', 'Complete Infant Avatar']);
    assert.equal(await preset.inputValue(), 'infant-face');
    assert.match(await page.getByTestId('avatar-support').textContent(), /Infant facial calibration · Developer workbench/);
    assert.ok(await checkImage(reference, 1254, 1254));
    assert.match(await reference.getAttribute('src'), new RegExp(`${sex}_infant_reference`));
    assert.equal(await page.getByLabel('Hairstyle', { exact: true }).count(), 0);
    assert.equal(await page.getByLabel('Outfit', { exact: true }).count(), 0);
    for (const [field, value] of [
      ['Eye shape', 'Almond'], ['Eye color', 'Amber'], ['Eyebrows', 'Classic'], ['Hair color', 'Copper'],
      ['Nose', 'Button'], ['Mouth', 'Natural'], ['Skin tone', '0'],
    ]) assert.equal(await page.getByLabel(field, { exact: true }).inputValue(), value);
    await preset.selectOption('base');
    assert.equal(await artboard.locator('img[data-avatar-slot]').count(), 1);
    assert.ok(await checkImage(head, 1254, 1254));
    await preset.selectOption('infant-face');
    for (const [field, value] of [
      ['Eye shape', 'Round'], ['Eyebrows', 'Arched'], ['Nose', 'Upturned'], ['Mouth', 'Small'],
      ['Eye color', 'Violet'], ['Hair color', 'Honey'], ['Skin tone', '5'], ['Background', '4'],
    ]) await page.getByLabel(field, { exact: true }).selectOption(value);
    for (const [slot, filename] of [
      ['head', 'base.skin-5'], ['eyebrows', 'arched.hair-honey'], ['eyes', 'round_amber.eye-violet'],
      ['nose', 'upturned.skin-5'], ['mouth', 'small.skin-5'],
    ]) {
      const layer = artboard.locator(`img[data-avatar-slot="${slot}"]`);
      await layer.evaluate((image) => image.decode());
      const src = await layer.getAttribute('src');
      assert.ok(src.includes('_infant_') && src.includes(filename), src);
      assert.match(await page.getByTestId(`compatibility-${slot}`).textContent(), /exact/);
    }
    await page.getByRole('checkbox', { name: 'Show bounds' }).check();
    assert.equal(await artboard.locator('.component-bounds').count(), 4);
    assert.equal(await artboard.locator('[data-anchor="leftEye"]').count(), 1);
    await page.getByRole('slider', { name: /Reference overlay/ }).fill('40');
    assert.equal(await artboard.locator('.reference-overlay').evaluate((image) => getComputedStyle(image).opacity), '0.4');
    const comparison = page.getByRole('checkbox', { name: 'Compare with Child fitting' });
    await comparison.check();
    const childEye = page.getByTestId('child-face-source').locator('[data-avatar-slot="eyes"]');
    await childEye.evaluate((image) => image.decode());
    assert.match(await childEye.getAttribute('src'), /eyes_child_.*round_amber\.eye-violet/);
    assert.equal(await artboard.locator('.reference-overlay').count(), 0);
    await comparison.uncheck();
    const eyesLayer = page.locator('.inspector').getByRole('checkbox', { name: /^Eyes / });
    await eyesLayer.uncheck();
    assert.equal(await artboard.locator('[data-avatar-slot="eyes"]').count(), 0);
    await eyesLayer.check();
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.deepEqual(await artboard.evaluate((element) => [element.clientWidth, element.clientHeight]), [1254, 1254]);
    for (const size of [144, 44, 36]) {
      const sample = page.getByTestId(`composition-${size}`);
      assert.equal(await sample.evaluate((element) => element.offsetWidth), size);
      await sample.locator('img').evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
    }
    const shape = page.getByLabel('Eye shape', { exact: true });
    assert.match(await shape.locator('option[value="Sharp"]').textContent(), /Missing PNG/);
    await shape.selectOption('Sharp');
    assert.match(await page.getByTestId('compatibility-eyes').textContent(), /unresolved/);
    assert.equal(await artboard.locator('[data-avatar-slot="eyes"]').count(), 0);

    await shape.selectOption('Almond');
    await preset.selectOption('infant-hair');
    assert.match(await page.getByTestId('avatar-support').textContent(), /Infant hairstyle calibration · Developer workbench/);
    assert.match(await rendering.textContent(), /^Modular PNG/);
    assert.equal(await page.getByLabel('Outfit', { exact: true }).count(), 0);
    const hair = page.getByLabel('Hairstyle', { exact: true });
    assert.equal(await hair.inputValue(), 'Tousled');
    const front = artboard.locator('img[data-avatar-slot="frontHair"]');
    const rear = artboard.locator('img[data-avatar-slot="backHair"]');
    const toggles = page.locator('.inspector');
    for (const style of ['Tousled', 'Crop', 'Sweep', 'Bald']) {
      await hair.selectOption(style);
      assert.match(await page.getByTestId('compatibility-hair').textContent(), /exact/);
      if (style === 'Bald') {
        assert.equal(await front.count() + await rear.count(), 0);
        continue;
      }
      for (const palette of ['Copper', 'Ash']) {
        await page.getByLabel('Hair color', { exact: true }).selectOption(palette);
        await front.evaluate((image) => image.decode());
        const frontSrc = await front.getAttribute('src');
        assert.ok(frontSrc.includes(`hair_infant_${sex}_${style.toLowerCase()}_front`), frontSrc);
        assert.equal(frontSrc.includes('.hair-ash.png'), palette === 'Ash');
        assert.equal(await rear.count(), Number(style === 'Tousled' && sex === 'female'));
        if (await rear.count()) {
          await rear.evaluate((image) => image.decode());
          assert.equal((await rear.getAttribute('src')).includes('.hair-ash.png'), palette === 'Ash');
          const layerSlots = await artboard.locator('img[data-avatar-slot]').evaluateAll((images) => images.map((image) => image.dataset.avatarSlot));
          assert.ok(layerSlots.indexOf('backHair') < layerSlots.indexOf('head'));
          assert.ok(layerSlots.indexOf('eyes') < layerSlots.indexOf('frontHair'));
        }
      }
    }
    await hair.selectOption('Tousled');
    const frontToggle = toggles.getByRole('checkbox', { name: /^Front hair / });
    await frontToggle.uncheck();
    assert.equal(await front.count(), 0);
    await frontToggle.check();
    if (sex === 'female') {
      const rearToggle = toggles.getByRole('checkbox', { name: /^Back hair / });
      await rearToggle.uncheck();
      assert.equal(await rear.count(), 0);
      assert.equal(await front.count(), 1);
      await rearToggle.check();
    }
    await page.getByRole('slider', { name: /Reference overlay/ }).fill('40');
    assert.equal(await artboard.locator('.reference-overlay').count(), 1);
    await hair.selectOption('Crop');
    const hairSource = page.getByRole('checkbox', { name: 'Adult artwork comparison' });
    await hairSource.check();
    const sourceFront = page.getByTestId('adult-hair-source').locator('[data-avatar-slot="frontHair"]');
    await sourceFront.evaluate((image) => image.decode());
    assert.match(await sourceFront.getAttribute('src'), /hair_male_french_crop_front/);
    assert.equal(await artboard.locator('.reference-overlay').count(), 0);
    await hairSource.uncheck();
    assert.match(await reference.getAttribute('src'), new RegExp(`${sex}_infant_reference`));
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.deepEqual(await artboard.evaluate((element) => [element.clientWidth, element.clientHeight]), [1254, 1254]);
    for (const size of [144, 44, 36]) {
      const sample = page.getByTestId(`composition-${size}`);
      assert.equal(await sample.evaluate((element) => element.offsetWidth), size);
      await sample.locator('img').evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
    }
    await hair.selectOption('Bob');
    assert.match(await page.getByTestId('compatibility-hair').textContent(), /unresolved/);
    assert.equal(await front.count() + await rear.count(), 0);

    await preset.selectOption('infant-avatar');
    assert.equal(await rendering.textContent(), 'Procedural fallback');
    const outfit = page.getByLabel('Outfit', { exact: true });
    const garment = artboard.locator('img[data-avatar-slot="outfit"]');
    const collar = artboard.locator('img[data-avatar-slot="collar"]');
    const shirtReview = page.getByText('Hair occlusion checked with this basic outfit.', { exact: true });
    await outfit.selectOption('0');
    assert.equal(await outfit.locator('option[value="0"]').textContent(), 'Charcoal Crewneck');
    assert.match(await outfit.locator('option[value="1"]').textContent(), /Age representation Charcoal Crewneck/);
    for (const style of ['Bald', 'Tousled', 'Crop', 'Sweep']) {
      await hair.selectOption(style);
      assert.equal(await rendering.textContent(), 'Modular PNG');
      assert.match(await page.getByTestId('avatar-support').textContent(), /Infant complete composition · Developer workbench/);
      assert.match(await page.getByTestId('compatibility-outfit').textContent(), /exact/);
      assert.ok(await shirtReview.isVisible());
      await garment.evaluate((image) => image.decode());
      await collar.evaluate((image) => image.decode());
      assert.match(await garment.getAttribute('src'), new RegExp(`outfit_infant_${sex}_basic_0`));
      assert.match(await collar.getAttribute('src'), new RegExp(`collar_infant_${sex}_basic_0`));
      const order = await artboard.locator('img[data-avatar-slot]').evaluateAll((images) => images.map((image) => image.dataset.avatarSlot));
      assert.deepEqual(order, [
        ...(sex === 'female' && style === 'Tousled' ? ['backHair'] : []),
        'outfit', 'head', 'collar', 'eyebrows', 'eyes', 'nose', 'mouth', ...(style === 'Bald' ? [] : ['frontHair']),
      ]);
      reviewedInfantPairs++;
    }
    const clip = (img) => getComputedStyle(img).clipPath;
    assert.match(await head.evaluate(clip), /^polygon\(/);
    const outfitToggle = toggles.getByRole('checkbox', { name: /^Outfit / });
    const collarToggle = toggles.getByRole('checkbox', { name: /^Front collar / });
    await outfitToggle.uncheck();
    assert.equal(await garment.count(), 0);
    assert.equal(await collar.count(), 1);
    await collarToggle.uncheck();
    assert.equal(await collar.count(), 0);
    assert.equal(await head.evaluate(clip), 'none');
    await outfitToggle.check();
    await collarToggle.check();
    assert.match(await reference.getAttribute('src'), new RegExp(`${sex}_infant_reference`));
    await page.getByRole('slider', { name: /Reference overlay/ }).fill('40');
    assert.equal(await artboard.locator('.reference-overlay').count(), 1);
    await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
    assert.deepEqual(await artboard.evaluate((element) => [element.clientWidth, element.clientHeight]), [1254, 1254]);
    for (const size of [144, 44, 36]) {
      const sample = page.getByTestId(`composition-${size}`);
      assert.equal(await sample.evaluate((element) => element.offsetWidth), size);
      assert.equal(await sample.locator('[data-avatar-slot="collar"]').count(), 1);
      await sample.locator('img').evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
    }
    for (const index of ['1', '2', '3', '4']) {
      await outfit.selectOption(index);
      assert.match(await page.getByTestId('compatibility-outfit').textContent(), /represented/);
      assert.equal(await rendering.textContent(), 'Modular PNG · Age representation');
      assert.equal(await garment.count() + await collar.count(), 2);
      assert.equal(await shirtReview.count(), 1);
    }
    await outfit.selectOption('leather-jacket');
    assert.match(await page.getByTestId('compatibility-outfit').textContent(), /unresolved/);
    assert.equal(await garment.count() + await collar.count(), 0);
    await outfit.selectOption('0');
    await shape.selectOption('Sharp');
    assert.match(await page.getByTestId('compatibility-eyes').textContent(), /unresolved/);
    assert.equal(await rendering.textContent(), 'Procedural fallback');
    await shape.selectOption('Almond');
    await preset.selectOption('infant-face');
  }
  assert.equal(reviewedInfantPairs, 8);
  await page.getByLabel('Gender', { exact: true }).selectOption('nonbinary');
  await stage.selectOption('adult');
  assert.equal(await availability.textContent(), 'No template assigned');
  assert.equal(await rendering.textContent(), 'Procedural fallback');
  assert.equal(await artboard.locator('[data-avatar-slot]').count(), 0);
  assert.match(await procedural.getAttribute('src'), /^data:image\/png/);
  if (!process.env.MORTAL_AVATAR_DESKTOP_ONLY) {
    await page.setViewportSize({ width: 320, height: 640 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  }
  const fixtureUrl = '/@fs/' + fileURLToPath(new URL('fixtures/mature-avatar-readiness.ts', import.meta.url)).replaceAll('\\', '/');
  const mount = (mode) => page.evaluate(async ({ fixtureUrl, mode }) => {
    (await import(fixtureUrl)).mountMatureReadiness(mode);
  }, { fixtureUrl, mode });
  const pending = Promise.withResolvers();
  await page.route('**/mature-fixture-delayed-collar.png', async (route) => {
    await pending.promise;
    await route.fulfill({ contentType: 'image/png', body: readFileSync(new URL(
      '../assets/avatars/layers/aligned/collar_male_wardrobe_leather_jacket.png', import.meta.url)) });
  });
  const fixture = page.getByRole('img', { name: 'Mature readiness fixture' });
  try {
    await Promise.all([page.waitForRequest('**/mature-fixture-delayed-collar.png', { timeout: 15_000 }), mount('delayed')]);
    await fixture.locator('[data-fixture-fallback]').waitFor();
    assert.equal(await fixture.getAttribute('data-avatar-renderer'), 'procedural');
    assert.equal(await fixture.locator(':scope > span').evaluate((node) => getComputedStyle(node).opacity), '0');
  } finally {
    pending.resolve();
  }
  await page.locator('[data-fixture-mode="delayed"] [data-avatar-renderer="png"]').waitFor();
  assert.equal(await fixture.locator('[data-fixture-fallback]').count(), 0);
  for (const mode of ['corrupt-garment', 'corrupt-pigment']) {
    await mount(mode);
    const corrupted = page.locator(`[data-fixture-mode="${mode}"]`);
    await corrupted.locator('[data-fixture-fallback]').waitFor();
    await corrupted.locator('[data-avatar-slot]').first().waitFor({ state: 'detached' });
    assert.equal(await fixture.getAttribute('data-avatar-renderer'), 'procedural');
  }
  const mountElder = (mode) => page.evaluate(async ({ fixtureUrl, mode }) => {
    (await import(fixtureUrl)).mountElderReadiness(mode);
  }, { fixtureUrl, mode });
  const elderFixture = page.getByRole('img', { name: 'Elder readiness fixture' });
  await mountElder('valid');
  await elderFixture.and(page.locator('[data-avatar-renderer="png"]')).waitFor();
  assert.equal(await elderFixture.locator('[data-elder-pigment="true"][data-pigment-ready="true"]').count(), 1);
  await mountElder('corrupt-pigment');
  await elderFixture.locator('[data-fixture-fallback]').waitFor();
  await elderFixture.locator('[data-avatar-slot]').first().waitFor({ state: 'detached' });
  assert.equal(await elderFixture.getAttribute('data-avatar-renderer'), 'procedural');
  await page.getByLabel('View', { exact: true }).selectOption('cross-age');
  await page.getByLabel('Gender', { exact: true }).selectOption('man');
  await page.getByLabel('Hairstyle', { exact: true }).selectOption('French Crop');
  await page.getByLabel('Outfit', { exact: true }).selectOption('4');
  const infantCard = page.getByTestId('cross-age-infant');
  const adultCard = page.getByTestId('cross-age-adult');
  const elderCard = page.getByTestId('cross-age-elder');
  assert.match(await infantCard.getByTestId('cross-age-hair').textContent(), /French Crop.*Crop.*represented/);
  assert.match(await infantCard.getByTestId('cross-age-outfit').textContent(), /4.*0.*represented/);
  await infantCard.locator('[data-avatar-renderer="png"]').waitFor();
  await adultCard.locator('[data-avatar-renderer="png"]').waitFor();
  assert.match(await adultCard.getByTestId('cross-age-result').textContent(), /Exact PNG.*Web gameplay/);
  await page.getByLabel('Hairstyle', { exact: true }).selectOption('Sweep');
  await elderCard.locator('[data-avatar-renderer="png"]').waitFor();
  assert.match(await elderCard.getByTestId('cross-age-hair').textContent(), /Sweep.*Side Part.*substituted/);
  await page.getByRole('checkbox', { name: 'Dyed hair' }).check();
  assert.match(await elderCard.getByTestId('cross-age-result').textContent(), /Gray level 0/);
  for (const choice of ['Prescription Frames', 'Square Frames']) {
    await page.getByLabel('Eyewear', { exact: true }).selectOption(choice);
    assert.match(await infantCard.getByTestId('cross-age-glasses').textContent(), /unresolved/);
    for (const stageId of ['child', 'teen']) {
      const card = page.getByTestId(`cross-age-${stageId}`);
      await card.locator('[data-avatar-renderer="png"]').waitFor();
      const layer = card.locator('[data-avatar-slot="glasses"]');
      assert.match(await layer.getAttribute('src'), /eyewear_male_basic_(prescription|square_frames)/);
      assert.match(await card.getByTestId('cross-age-glasses').textContent(), /exact/);
    }
  }
  await page.getByLabel('Eyewear', { exact: true }).selectOption('None');
  await page.getByLabel('Eye shape', { exact: true }).selectOption('Sharp');
  assert.match(await infantCard.getByTestId('cross-age-eyes').textContent(), /Sharp.*unresolved/);
  assert.match(await infantCard.getByTestId('cross-age-result').textContent(), /Procedural fallback/);
  await page.getByLabel('Gender', { exact: true }).selectOption('nonbinary');
  assert.equal(await page.locator('.cross-age-portrait[data-avatar-renderer="procedural"]').count(), 6);
  await page.getByLabel('View', { exact: true }).selectOption('inheritance');
  const inheritance = page.getByTestId('avatar-inheritance');
  await inheritance.getByLabel('Parent B Eye shape').selectOption('Sharp');
  await inheritance.getByLabel('Parent A Freckles').selectOption('None');
  await inheritance.getByLabel('Parent B Freckles').selectOption('None');
  const sibling = inheritance.getByTestId('inheritance-sibling-1');
  assert.match(await sibling.getByTestId('inheritance-age-0').textContent(), /Procedural fallback.*eyes: Sharp/);
  await sibling.getByTestId('inheritance-age-18').locator('[data-avatar-renderer="png"]').waitFor();
  await sibling.getByText('Physical traits and sources', { exact: true }).click();
  const known = await sibling.locator('dl').textContent();
  assert.match(known, /Natural hair color.*(Parent A|Parent B)/);
  await inheritance.getByRole('button', { name: 'Clear parent a traits' }).click();
  await inheritance.getByRole('button', { name: 'Clear parent b traits' }).click();
  assert.match(await sibling.locator('dl').textContent(), /Independent contribution/);
  await inheritance.getByLabel('Child ID prefix').fill('fixture');
  assert.equal(await sibling.getByRole('heading').textContent(), 'fixture-1');
  assert.equal(await inheritance.getByTestId('inheritance-sibling-3').getByRole('heading').textContent(), 'fixture-3');
  assert.deepEqual(errors, []);
  assert.deepEqual(failedPngs, []);
  console.log('Avatar workbench passed all six stages, inheritance diagnostics, cross-age comparison, gray progression, and delayed/corrupt PNG fallback.');
} finally {
  await browser.close();
}
