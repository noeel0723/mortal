import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { decodeLife } from '../src/database/codec.ts';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import { events } from '../src/data/events.ts';
import { createLife } from '../src/engine/create.ts';
import { financeSummaryRows } from '../src/wealthView.ts';
import { acknowledgeEvents, openPlayPage, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
import { seedLife } from './lib/lifespan-browser-fixtures.mjs';

const output = process.env.MORTAL_JOURNEY_SCREENSHOTS;
if (output) await mkdir(output, { recursive: true });
const browser = await startBrowser();

try {
  const page = await browser.newPage({ viewport: { width: 320, height: 720 } });
  const id = 'journey-assets-fixture';
  const life = createLife(2, undefined, ['woman', 'man']);
  life.seen = events.map(({ id }) => id);
  life.notices = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  await page.getByRole('button', { name: 'New Life', exact: true }).waitFor();
  await seedLife(page, id, life);
  await openPlayPage(page, id, 'journal');

  const button = (name) => page.getByRole('button', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const click = (name) => button(name).click();
  const groups = page.locator('.timeline-group');
  const stored = () => page.evaluate(saveSlot, { id });
  const read = async () => decodeLife((await stored()).payload);
  await heading('Age 0').waitFor();
  const original = (await stored()).payload;

  await click('Assets');
  const assets = page.locator('.game-content[data-play-page="assets"]');
  const shopping = button('Go Shopping...');
  const categories = (label) => page.getByRole('navigation', { name: label }).getByRole('button');
  const finance = page.getByRole('dialog', { name: 'Finances', exact: true });
  const financeButton = button('Finances');
  const propertySection = assets.locator('section').filter({ has: heading('Properties') });
  const financeLabels = finance.locator('dt');
  const financeValues = finance.locator('dd');
  assert.equal(await propertySection.getByRole('button').count(), 1);
  assert.equal(await propertySection.getByRole('button', { name: 'Properties', exact: true }).count(), 1);
  assert.equal(await assets.locator(':scope > div').last().getByRole('button', { name: 'Go Shopping...' }).count(), 1);
  assert.equal(await financeButton.getAttribute('aria-haspopup'), 'dialog');
  for (const width of [320, 390, 1180]) {
    await page.setViewportSize({ width, height: width === 320 ? 720 : 850 });
    const checkSize = async (target) => assert.ok(await target.evaluate((node) =>
      node.scrollWidth <= node.clientWidth && document.documentElement.scrollWidth === innerWidth));
    const capture = (name) => output && page.screenshot({ path: join(output, `${name}-${width}.png`) });
    await shopping.waitFor();
    await checkSize(assets);
    await capture('assets');
    await click('Finances');
    await finance.waitFor();
    assert.match(page.url(), /\/assets$/);
    const rows = financeSummaryRows(life);
    assert.deepEqual(await financeLabels.allTextContents(), rows.map(({ label }) => label));
    assert.deepEqual(await financeValues.allTextContents(), rows.map(({ value }) => value));
    await finance.locator('[data-avatar-renderer="png"]').waitFor();
    await checkSize(finance.locator('.detail-dialog-body'));
    await capture('finances');
    if (width === 320) await page.keyboard.press('Escape');
    else await click('Close Finances');
    await finance.waitFor({ state: 'detached' });
    assert.ok(await financeButton.evaluate((node) => document.activeElement === node));
    await click('Properties');
    assert.deepEqual(await categories('Properties menu').evaluateAll((nodes) => nodes.map((node) => node.querySelector('strong').textContent)),
      ['Vehicles', 'Housing']);
    await checkSize(page.getByRole('navigation', { name: 'Properties menu' }));
    await capture('properties');
    await click('Housing');
    await heading('Where you live').waitFor();
    await click('Back to Properties');
    await click('Back to Assets');
    await click('Go Shopping...');
    assert.deepEqual(await categories('Shopping menu').evaluateAll((nodes) => nodes.map((node) => node.querySelector('strong').textContent)),
      ['Vehicles', 'Real Estate']);
    await checkSize(page.getByRole('navigation', { name: 'Shopping menu' }));
    await capture('shopping');
    await click('Vehicles');
    assert.equal(await categories('Vehicle shopping menu').count(), 2);
    await click('Motorcycles');
    await heading('Motorcycles').waitFor();
    await page.reload();
    await heading('Motorcycles').waitFor();
    await click('Back to Vehicles');
    await click('Back to Shopping');
    await click('Real Estate');
    await heading('Houses').waitFor();
    await click('Back to Shopping');
    await click('Back to Assets');
  }
  assert.equal((await stored()).payload, original);
  await click('Transaction History');
  await click('View Detailed Finances');
  await heading('Current Net Worth').waitFor();
  await click('Loans & Debts');
  await heading('Loans & Debts').waitFor();
  await click('Back to Finances');
  await click('Back to Transaction History');
  await click('Back to Assets');
  await click('Close Assets');

  for (const age of [1, 2, 3]) {
    await click('Age Up');
    const latest = groups.last();
    await latest.locator('h2').filter({ hasText: new RegExp(`^Age ${age}$`) }).waitFor();
    assert.equal(await latest.locator('h2').textContent(), `Age ${age}`);
    const articles = await latest.locator('article').count();
    if (age < 3) assert.equal(articles, 0);
    else assert.ok(articles >= 1);
    await acknowledgeEvents(page, true);
    const ageHeadings = Array.from({ length: age + 1 }, (_, index) => `Age ${index}`);
    assert.deepEqual(await groups.locator('h2').allTextContents(), ageHeadings);
    assert.ok(await latest.locator('h2').evaluate((node) => {
      const region = node.closest('.game-content').getBoundingClientRect();
      const bounds = node.getBoundingClientRect();
      return bounds.top >= region.top && bounds.bottom <= region.bottom;
    }));
    // The shared Age Up control coalesces rapid repeat clicks.
    await page.waitForTimeout(400);
  }
  const reached = await read();
  assert.ok(reached.journal.every(({ age }) => age !== 1 && age !== 2));
  assert.deepEqual(importPortableLife(exportPortableLife(reached)).journal, reached.journal);
  await page.reload();
  await heading('Age 3').waitFor();
  assert.deepEqual(await groups.locator('h2').allTextContents(), ['Age 0', 'Age 1', 'Age 2', 'Age 3']);
  assert.deepEqual(await groups.nth(3).locator('article p > span:first-child').allTextContents(),
    reached.journal.filter(({ age }) => age === 3).map(({ text }) => text));
  assert.deepEqual(errors, []);
  console.log('Journey empty birthdays, reload, finance modal, Assets and Shopping navigation passed at 320px, 390px and desktop.');
} finally { await browser.close(); }
