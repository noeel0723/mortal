import assert from 'node:assert/strict';
import { advancedOffer } from '../src/engine/advancedMedical.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { acknowledgeEvents, openPlayPage, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
import { lifeAt, seedLife } from './lib/lifespan-browser-fixtures.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  const read = async (id) => JSON.parse((await page.evaluate(saveSlot, { id })).payload);
  const screenshot = async (name) => {
    if (process.env.MORTAL_FAMILY_CARE_SCREENSHOTS) {
      await page.locator('.mortal-frame').screenshot({ path: `${process.env.MORTAL_FAMILY_CARE_SCREENSHOTS}/${name}.png` });
    }
  };

  await page.goto(url);
  await button('New Life').waitFor();
  for (const [width, choice] of [[320, 'Stay Acquaintances'], [390, 'Become Friends'], [1280, 'Surprise Me']]) {
    await page.setViewportSize({ width, height: 760 });
    const id = `friendship-${width}`;
    const life = lifeAt(117, 13, 'man');
    const inviter = makeNpc(life, 'npc-friendship-preview', 14, 'Acquaintance', 'Andrew Brooks', { gender: 'man' });
    life.social.people.push(inviter);
    ensureNpc(life, inviter);
    life.pending = 'social-friendship';
    life.seen.push(life.pending);
    life.social.pendingPerson = inviter.id;
    await seedLife(page, id, life);
    await openPlayPage(page, id, 'journal');
    const invite = dialog('Friendship Invitation');
    await invite.getByRole('img', { name: 'Portrait of Andrew Brooks' }).waitFor();
    await invite.getByText('Andrew Brooks would like to become your friend.', { exact: true }).waitFor();
    assert.deepEqual(await invite.locator('dd').allTextContents(), ['Andrew Brooks', 'Male', '14']);
    for (const name of ['Looks', 'Sociability', 'Compatibility']) await invite.getByRole('progressbar', { name }).waitFor();
    assert.ok(await invite.evaluate((element) => element.scrollWidth <= element.clientWidth && element.getBoundingClientRect().width <= innerWidth));
    await page.keyboard.press('Escape');
    assert.ok(await invite.isVisible());
    await screenshot(`friendship-${width}`);
    await invite.getByRole('button', { name: choice, exact: true }).click();
    await invite.waitFor({ state: 'hidden' });
    const saved = await read(id);
    assert.equal(saved.pending, null);
    if (choice !== 'Surprise Me') assert.equal(saved.social.people.find(({ id }) => id === inviter.id).friend, choice === 'Become Friends');
    await acknowledgeEvents(page);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  for (const [id, savings, willing, refusal] of [
    ['parent-pays', 30_000, true, undefined],
    ['parent-cannot-afford', 0, true, /cannot afford/],
    ['parent-declines', 30_000, false, /decided not to pay/],
  ]) {
    const life = lifeAt(117, 13, 'woman');
    for (const parent of life.family) {
      const profile = ensureNpc(life, parent);
      Object.assign(profile, { savings, income: 20_000, expenses: 18_000, commitments: 0 });
      Object.assign(profile.traits, { empathy: willing ? 95 : 5, loyalty: willing ? 95 : 5, materialism: willing ? 5 : 95 });
    }
    await seedLife(page, id, life);
    const before = await page.evaluate(saveSlot, { id });
    await openPlayPage(page, id, 'doctor');
    await button('Optometrist').click();
    const vision = dialog('Optometrist');
    await vision.getByText(/asks a parent to cover the fee/).waitFor();
    await vision.getByRole('button', { name: 'Routine Eye Exam', exact: true }).click();
    if (refusal) {
      await vision.getByRole('alert').filter({ hasText: refusal }).waitFor();
      assert.equal(await page.locator('.game-content > .feedback').isVisible(), false);
      assert.deepEqual(await page.evaluate(saveSlot, { id }), before);
      if (willing) await screenshot('appointment-refused');
      await page.keyboard.press('Escape');
      continue;
    }
    const result = dialog('Routine Eye Exam');
    const quote = advancedOffer(life, { service: 'eye-exam' });
    await result.getByText('Paid by a parent', { exact: true }).waitFor();
    await result.getByText('You paid', { exact: true }).waitFor();
    await result.getByText(`${quote.support.parent.name} paid`, { exact: false }).waitFor();
    await screenshot('appointment-paid');
    const saved = await read(id);
    assert.equal(saved.character.bank, 0);
    assert.equal(saved.social.profiles[quote.support.parent.id].savings, savings - quote.fee);
    assert.deepEqual(saved.transactions, life.transactions);
    await page.reload();
    await result.getByText('Paid by a parent', { exact: true }).waitFor();
    await acknowledgeEvents(page);
    await button('Optometrist').click();
    assert.ok(await button('Routine Eye Exam').isDisabled());
    assert.equal((await read(id)).social.profiles[quote.support.parent.id].savings, savings - quote.fee);
    await page.keyboard.press('Escape');
  }
  assert.deepEqual(errors, []);
  console.log('Friendship choices at 320, 390 and 1280 px and parent-paid, unaffordable and declined appointments passed.');
} finally {
  await browser.close();
}
