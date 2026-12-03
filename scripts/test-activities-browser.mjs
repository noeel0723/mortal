import assert from 'node:assert/strict';
import { createLife } from '../src/engine/create.ts';
import { openPlayPage, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
import { seedLife } from './lib/lifespan-browser-fixtures.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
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
    assert.deepEqual(await region.locator('.play-row-main > strong').allTextContents(), ['Doctor', 'Love']);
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
    await button('Dating Profile').click();
    await heading('Dating Profile').waitFor();
    await button('Back to Love').click();
    await button('Back to Activities').click();
    await love.waitFor();
    await button('Close Activities').click();
    await heading('Life Journal').waitFor();
  }

  assert.deepEqual(await page.evaluate(saveSlot, { id }), saved);
  assert.deepEqual(errors, []);
  console.log('Activities passed at 1280px, 390px and 320px, including typography, keyboard and return navigation, Love age gates and save integrity.');
} finally {
  await browser.close();
}
