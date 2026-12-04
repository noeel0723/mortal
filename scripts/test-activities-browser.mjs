import assert from 'node:assert/strict';
import { createLife } from '../src/engine/create.ts';
import { defaultDatingProfile } from '../src/engine/dating.ts';
import { pendingDatingProfile } from '../src/engine/datingDiscovery.ts';
import { openPlayPage, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
import { lifeAt, seedLife } from './lib/lifespan-browser-fixtures.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  const id = 'activities-directory';
  await page.goto(url);
  await button('New Life').waitFor();
  await seedLife(page, id, createLife(29));
  const saved = await page.evaluate(saveSlot, { id });
  await openPlayPage(page, id, 'journal');
  await heading('Life Journal').waitFor();

  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : 740 });
    await button('Activities').click();
    await heading('Activities').waitFor();
    const region = page.getByRole('region', { name: 'Activities', exact: true });
    const directory = region.getByRole('navigation', { name: 'Activities menu' });
    const doctor = directory.getByRole('button', { name: 'Doctor', exact: true });
    const love = directory.getByRole('button', { name: 'Love', exact: true });
    await love.getByText('Find love and meet new people', { exact: true }).waitFor();
    await doctor.getByText('Seek medical care.', { exact: true }).waitFor();
    assert.deepEqual(await region.locator('.play-row-main > strong').allTextContents(),
      ['Accessories', 'Adoption', 'Doctor', 'Identity', 'Love', 'Mind & Body', 'Salon & Spa']);
    assert.equal(await region.getByRole('heading').count(), 0);
    assert.equal(await love.locator('.emoji').count(), 1);
    assert.equal(await love.locator('.play-row-chevron').count(), 1);
    assert.equal(await love.getAttribute('aria-describedby'), await love.locator('.play-row-detail').getAttribute('id'));
    const layout = await love.evaluate(async (row) => {
      await document.fonts.ready;
      const description = row.querySelector('.play-row-detail');
      const region = row.closest('[data-play-page="activities"]');
      const details = getComputedStyle(description);
      return {
        fontLoaded: [...document.fonts].some((font) => font.family === 'DM Sans Variable' && font.status === 'loaded'),
        singleLine: description.getBoundingClientRect().height <= parseFloat(details.lineHeight) + 1,
        textFits: description.scrollWidth <= description.clientWidth + 1,
        fullWidth: Math.abs(row.clientWidth - region.clientWidth) <= 1,
        white: getComputedStyle(region).backgroundColor === 'rgb(255, 255, 255)',
        noOverflow: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    assert.ok(Object.values(layout).every(Boolean), JSON.stringify({ width, ...layout }));
    if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.locator('.mortal-frame').screenshot({ path: `.expo/web-qa/activities-${width}.png` });
    await button('Accessories').click();
    await heading('Accessories').waitFor();
    const accessories = page.getByRole('navigation', { name: 'Accessories menu' });
    assert.deepEqual(await accessories.locator('.play-row-main > strong').allTextContents(), ['Eyewear', 'Headwear', 'Outfit']);
    if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.locator('.mortal-frame').screenshot({ path: `.expo/web-qa/accessories-menu-${width}.png` });
    for (const [category, label, hidden] of [['Eyewear', 'Glasses', 'Hat'], ['Headwear', 'Hat', 'Glasses']]) {
      await button(category).click();
      await dialog(category).getByRole('combobox', { name: label, exact: true }).waitFor();
      assert.equal(await dialog(category).getByRole('combobox', { name: hidden, exact: true }).count(), 0);
      assert.ok(await dialog(category).evaluate((node) => node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().width <= innerWidth));
      if (process.env.MORTAL_CAPTURE_ACTIVITIES && width === 390) {
        await page.locator('.mortal-frame').screenshot({ path: `.expo/web-qa/accessories-${category.toLowerCase()}-390.png` });
      }
      await page.keyboard.press('Escape');
      assert.equal(await button(category).evaluate((item) => item === document.activeElement), true);
    }
    await button('Outfit').click();
    await heading('Outfit').waitFor();
    await button('Change Basic Outfit').waitFor();
    await button('Back to Accessories').click();
    await heading('Accessories').waitFor();
    await button('Back to Activities').click();
    await doctor.click();
    await heading('Doctor').waitFor();
    assert.deepEqual(await page.locator('[data-play-page="doctor"] .play-row-main > strong').allTextContents(),
      ['Medical Doctor', 'Emergency Room', 'Optometrist', 'Psychiatrist']);
    await button('Back to Activities').click();
    await love.focus();
    await page.keyboard.press('Enter');
    await heading('Love').waitFor();
    for (const name of ['Find a Date', 'Dating App', 'Hook Up', 'Threesome']) {
      assert.ok(await button(name).isDisabled(), `${name} needs to remain age-restricted`);
    }
    assert.equal(await button('Dating Profile').count(), 0);
    await button('Back to Activities').click();
    await love.waitFor();
    await button('Close Activities').click();
    await heading('Life Journal').waitFor();
  }

  assert.deepEqual(await page.evaluate(saveSlot, { id }), saved);

  const adult = lifeAt(117, 28, 'man');
  adult.social.datingProfile = { ...defaultDatingProfile, goal: 'not-looking', gender: 'man', distance: 'distant' };
  const identityId = 'identity-directory';
  await seedLife(page, identityId, adult);
  await openPlayPage(page, identityId, 'activities');
  await button('Identity').click();
  await heading('Identity').waitFor();
  const identity = page.getByRole('navigation', { name: 'Identity menu' });
  assert.deepEqual(await identity.locator('.play-row-main > strong').allTextContents(), ['Gender', 'Name Change', 'Sexuality']);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : 740 });
    if (process.env.MORTAL_CAPTURE_ACTIVITIES && width === 390) {
      await page.locator('.mortal-frame').screenshot({ path: '.expo/web-qa/identity-390.png' });
    }
    await button('Sexuality').click();
    const preferences = dialog('Sexuality');
    await preferences.waitFor();
    for (const label of ['I’m straight', 'I’m bisexual', 'I’m gay']) {
      await preferences.getByRole('button', { name: label, exact: true }).waitFor();
    }
    assert.ok(await preferences.evaluate((node) => node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().width <= innerWidth));
    if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.locator('.mortal-frame').screenshot({ path: `.expo/web-qa/sexuality-${width}.png` });
    await page.keyboard.press('Escape');
    await preferences.waitFor({ state: 'hidden' });
  }
  await button('Gender').click();
  await dialog('Gender').getByRole('button', { name: 'Female', exact: true }).click();
  await button('Name Change').click();
  await dialog('Name Change').getByRole('textbox', { name: 'First name' }).fill('Avery');
  await dialog('Name Change').getByRole('textbox', { name: 'Last name' }).fill('Reyes');
  await button('Save Name').click();
  await page.getByRole('heading', { name: 'Avery Reyes' }).waitFor();
  await button('Sexuality').click();
  await dialog('Sexuality').getByRole('button', { name: 'I’m gay', exact: true }).click();
  await dialog('Sexuality').waitFor({ state: 'hidden' });
  await page.reload();
  await identity.getByText('Gay', { exact: true }).waitFor();
  await identity.getByText('Female', { exact: true }).waitFor();
  await button('Back to Activities').click();
  await button('Love').click();
  assert.equal(await button('Dating Profile').count(), 0);
  await openPlayPage(page, identityId, 'dating-profile');
  await heading('Love').waitFor();
  await button('Dating App').click();
  await dialog('Dating App').getByText('Women', { exact: true }).waitFor();
  await button('Find a Profile').click();
  await dialog('Dating Profile').waitFor();
  const updated = JSON.parse((await page.evaluate(saveSlot, { id: identityId })).payload);
  assert.equal(updated.character.genderIdentity, 'woman');
  assert.equal(updated.character.sexuality, 'gay');
  assert.equal(updated.social.datingProfile.goal, 'not-looking');
  assert.equal(pendingDatingProfile(updated)?.person.gender, 'woman');
  assert.deepEqual(updated.character.appearance, adult.character.appearance);
  assert.deepEqual(errors, []);
  console.log('Activities, Identity, sexuality-driven dating, age gates and save reload passed at 1280px, 390px and 320px.');
} finally {
  await browser.close();
}
