import assert from 'node:assert/strict';
import { postTransaction } from '../src/engine/journal.ts';
import { styleQuote } from '../src/engine/personalStyle.ts';
import { money } from '../src/i18n/en.ts';
import { maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { acknowledgeEvents, openPlayPage, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
import { lifeAt, seedLife } from './lib/lifespan-browser-fixtures.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 740 } });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  const event = page.locator('dialog[data-life-event][open]');
  const id = 'wellbeing-spa';
  const saved = async () => JSON.parse((await page.evaluate(saveSlot, { id })).payload);
  const life = lifeAt(117, 29, 'man');
  life.character.appearance = { ...maleAvatarDefaults };
  Object.assign(life.character.attributes, { health: 75, stress: 48, looks: 60 });
  postTransaction(life, 'Test savings', 50000, 'other');
  const capture = process.env.MORTAL_WELLBEING_SCREENSHOTS;
  const fits = (element) => element.evaluate((node) =>
    node.scrollWidth <= node.clientWidth + 1 && node.getBoundingClientRect().width <= innerWidth &&
    document.documentElement.scrollWidth <= innerWidth);

  await page.goto(url);
  await button('New Life').waitFor();
  await seedLife(page, id, life);
  await openPlayPage(page, id, 'activities');
  await button('Mind & Body').click();
  const mindBody = page.getByRole('navigation', { name: 'Mind & Body menu' });
  assert.deepEqual(await mindBody.locator('.play-row-main > strong').allTextContents(), ['Walk', 'Meditate', 'Library', 'Gym']);
  if (capture) await page.screenshot({ path: `${capture}/mind-body-390.png` });

  const walk = dialog('Walk');
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    await button('Walk').click();
    await walk.getByLabel('Pace').waitFor();
    assert.deepEqual(await walk.getByLabel('Pace').locator('option').allTextContents(), ['Easy', 'Steady', 'Brisk']);
    assert.deepEqual(await walk.getByLabel('Duration').locator('option').allTextContents(), ['15 minutes', '30 minutes', '45 minutes', '60 minutes']);
    assert.ok(await fits(walk), `Walk dialog overflows at ${width}px`);
    if (capture && width === 390) await page.screenshot({ path: `${capture}/walk-390.png` });
    await page.keyboard.press('Escape');
    assert.ok(await button('Walk').evaluate((node) => node === document.activeElement));
  }
  await button('Walk').click();
  await walk.getByLabel('Pace').selectOption('Brisk');
  await walk.getByLabel('Duration').selectOption('45');
  await button('Start Walk').click();
  await event.getByText(/45-minute walk at a brisk pace/).waitFor();
  assert.ok((await saved()).character.attributes.stress < life.character.attributes.stress);
  await acknowledgeEvents(page);

  const beforeMeditation = (await saved()).character.attributes.stress;
  await button('Meditate').click();
  await dialog('Meditate').getByRole('button', { name: 'Meditate', exact: true }).click();
  await event.getByRole('progressbar', { name: 'Stress' }).waitFor();
  assert.ok((await saved()).character.attributes.stress < beforeMeditation);
  await acknowledgeEvents(page);

  await button('Library').click();
  await page.waitForURL('**/local-library/mind-body');
  await button('Read a Book').click();
  await page.waitForURL('**/library-books/mind-body');
  await button('Back to Library').click();
  await page.waitForURL('**/local-library/mind-body');
  await button('Back to Mind & Body').click();
  await button('Gym').click();
  await page.getByRole('heading', { name: 'Gym Membership', exact: true }).waitFor();
  await button('Home Workout').waitFor();
  await button('Back to Mind & Body').click();
  await button('Back to Activities').click();
  await page.setViewportSize({ width: 390, height: 740 });
  await button('Salon & Spa').click();
  const spa = page.getByRole('navigation', { name: 'Salon & Spa menu' });
  const services = [
    ['Barber', 'Hairstyle', 'Side Part'], ['Dye Job', 'Hair color', 'Ink'], ['Massage', 'Massage type', 'Hot Stone'],
    ['Nail Salon', 'Nail service', 'Pedicure'], ['Tanning Salon', 'Shade', 'Bronze'], ['Waxing Salon', 'Area', 'Legs'],
  ];
  assert.deepEqual(await spa.locator('.play-row-main > strong').allTextContents(), services.map(([title]) => title));
  if (capture) await page.screenshot({ path: `${capture}/salon-spa-390.png` });
  await page.setViewportSize({ width: 320, height: 740 });
  for (const [title, field, option] of services) {
    await button(title).click();
    const service = dialog(title);
    const choices = service.getByRole('combobox', { name: field, exact: true });
    await choices.selectOption({ label: option });
    await service.getByText('Cost', { exact: true }).waitFor();
    if (title === 'Barber' || title === 'Dye Job') {
      await service.getByRole('img', { name: 'Style preview' }).and(service.locator('[data-avatar-renderer="png"]')).waitFor();
    } else {
      assert.equal(await service.getByRole('img', { name: 'Style preview' }).count(), 0);
    }
    assert.ok(await fits(service), `${title} dialog overflows at 320px`);
    await button(`Close ${title}`).click();
  }
  assert.equal((await saved()).character.bank, life.character.bank);

  await page.setViewportSize({ width: 390, height: 740 });
  await button('Massage').click();
  const massage = dialog('Massage');
  const price = massage.getByText('Cost', { exact: true }).locator('..');
  const original = await price.textContent();
  await massage.getByLabel('Massage type').selectOption({ label: 'Deep Tissue' });
  const beforeBooking = await saved();
  const fee = styleQuote(beforeBooking, { type: 'personal-style', change: 'salon', provider: 'studio', service: 'massage', option: 'Deep Tissue' }).fee;
  assert.notEqual(await price.textContent(), original);
  await price.getByText(money(fee), { exact: true }).waitFor();
  if (capture) await page.screenshot({ path: `${capture}/massage-390.png` });
  await button('Book a massage').click();
  await event.getByText(/Deep Tissue/).waitFor();
  const booked = await saved();
  assert.equal(booked.character.bank, beforeBooking.character.bank - fee);
  assert.equal(booked.character.attributes.stress, beforeBooking.character.attributes.stress - 4);
  assert.equal(booked.personalCare.style.services.massage, life.year);
  assert.deepEqual(booked.character.appearance, beforeBooking.character.appearance);
  await page.reload();
  await event.getByText(/Deep Tissue/).waitFor();
  await acknowledgeEvents(page);
  await button('Massage').click();
  assert.ok(await button('Book a massage').isDisabled());
  await massage.getByText('This service is already recorded for the year.').waitFor();
  await button('Close Massage').click();
  await button('Back to Activities').click();
  await button('Mind & Body').waitFor();
  assert.deepEqual(errors, []);
  console.log('Mind & Body and Salon & Spa browser checks passed.');
} finally {
  await browser.close();
}
