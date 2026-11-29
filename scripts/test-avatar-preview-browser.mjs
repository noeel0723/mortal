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
  const maleEye = page.getByRole('button', { name: /left eye center.*518, 620/i });
  await maleEye.click();
  assert.equal(await maleEye.getAttribute('aria-pressed'), 'true');
  assert.equal(await artboard.locator('.marker--focused').count(), 1);
  await page.getByRole('checkbox', { name: 'Show anchors' }).uncheck();
  assert.equal(await artboard.locator('.marker').count(), 0);
  await page.getByRole('checkbox', { name: 'Base head' }).uncheck();
  assert.equal(await head.count(), 0);
  await page.getByRole('checkbox', { name: 'Base head' }).check();
  await page.getByRole('checkbox', { name: '1:1 pixels' }).check();
  assert.equal(await artboard.evaluate((element) => element.clientWidth), 1254);
  await page.getByRole('checkbox', { name: '1:1 pixels' }).uncheck();

  await page.getByLabel('Template').selectOption('adult-female');
  assert.ok(await checkImage(head, 1254, 1254));
  assert.ok(await checkImage(reference, 1200, 1200));
  assert.match(await head.getAttribute('src'), /female_adult_base\.png/);
  await page.getByRole('button', { name: /left eye center.*493, 615/i }).waitFor();
  await page.getByText('15 slots awaiting PNGs').waitFor();
  if (process.env.MORTAL_CAPTURE_AVATAR) {
    await page.screenshot({ path: '.expo/web-qa/avatar-foundation-female-preview.png', fullPage: true });
    await page.getByLabel('Template').selectOption('adult-male');
    assert.ok(await checkImage(head, 1254, 1254));
    assert.ok(await checkImage(reference, 1254, 1254));
    await page.screenshot({ path: '.expo/web-qa/avatar-foundation-male-preview.png', fullPage: true });
  }
  await page.setViewportSize({ width: 320, height: 640 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  assert.deepEqual(errors, []);
  console.log('Avatar workbench passed for both original PNG templates, asset dimensions, guides, layer visibility, and 1:1 display.');
} finally {
  await browser.close();
}
