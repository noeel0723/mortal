import assert from 'node:assert/strict';
import { startBrowser, url } from './browserTestSupport.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(new URL('avatar-preview.html', url).href);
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
    await toggle.uncheck();
    assert.equal(await layer.count(), 0);
    assert.equal(await artboard.locator('img').count(), 8);
    assert.equal(await page.getByTestId('composition-44').locator('img').count(), 8);
    await toggle.check();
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
  await page.getByRole('button', { name: /left eye center.*493, 615/i }).waitFor();
  await page.getByText('17 slots awaiting PNGs').waitFor();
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
  await page.getByText('No PNG mapping for glasses: Prescription Frames.').waitFor();
  await page.setViewportSize({ width: 320, height: 640 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  assert.deepEqual(errors, []);
  console.log('Avatar workbench passed for both templates, approved presets, layer/guide toggles, 1:1 display, 144px/44px/36px portraits, modular palettes, and missing mappings.');
} finally {
  await browser.close();
}
