import assert from 'node:assert/strict';
import { startIllness } from '../src/engine/health.ts';
import { recordNotice } from '../src/engine/eventNotices.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { doctors } from '../src/data/doctors.ts';
import { localExpense } from '../src/engine/pricing.ts';
import { money } from '../src/i18n/en.ts';
import { acknowledgeEvents, openPlayPage, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
import { lifeAt, seedLife } from './lib/lifespan-browser-fixtures.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const payload = async (id) => JSON.parse((await page.evaluate(saveSlot, { id })).payload);
  const screenshots = process.env.MORTAL_DOCTOR_SCREENSHOTS;
  const screenshot = async (name, width) => {
    if (screenshots) await page.locator('.mortal-frame').screenshot({ path: `${screenshots}/${name}-${width}.png` });
  };

  await page.goto(url);
  await button('New Life').waitFor();
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 880 });
    const id = `doctor-activity-${width}`;
    const life = lifeAt(117, 29, 'woman');
    life.character.attributes.stress = 46;
    postTransaction(life, 'Appointment savings', 8000, 'other');
    startIllness(life, 'cold', undefined, undefined, false);
    await seedLife(page, id, life);
    await openPlayPage(page, id, 'journal');
    await button('Activities').click();
    await heading('Activities').waitFor();
    await screenshot('activities', width);
    await button('Doctor').click();
    await heading('Doctor').waitFor();
    const services = page.getByRole('navigation', { name: 'Doctor services' });
    assert.deepEqual(await services.locator('.play-row-detail').allTextContents(), [
      'Visit a doctor.', 'Receive urgent care.', 'Get your eyes examined.', 'Seek mental health support.',
    ]);
    assert.equal(await services.getByRole('button').count(), 4);
    await screenshot('doctor', width);
    await button('Emergency Room').click();
    await dialog('Emergency Room').getByText('No urgent condition qualifies for emergency care right now.').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await button('Emergency Room').evaluate((current) => current === document.activeElement), true);
    await button('Medical Doctor').click();
    const clinic = dialog('Medical Doctor');
    const provider = doctors[0].names[life.character.city];
    await clinic.getByRole('button', { name: provider }).waitFor();
    assert.equal(await clinic.getByText(/common cold/i).count(), 0);
    const unclipped = await clinic.evaluate((element) => element.scrollWidth <= element.clientWidth && element.getBoundingClientRect().width <= innerWidth);
    assert.ok(unclipped);
    await screenshot('providers', width);
    await clinic.getByRole('button', { name: provider }).evaluate((element) => { element.click(); element.click(); });
    const result = dialog('Doctor Visit');
    await result.getByText('Diagnosis', { exact: true }).waitFor();
    await result.getByText('Common cold', { exact: true }).waitFor();
    const fee = localExpense(life.world, life.character.city, 250);
    await result.getByText(money(fee), { exact: true }).waitFor();
    await screenshot('result', width);
    const treated = await payload(id);
    assert.equal(treated.transactions.filter(({ category }) => category === 'medical').length, 1);
    assert.equal(treated.character.bank, life.character.bank - fee);
    assert.equal(treated.journal.length, life.journal.length + 1);
    await acknowledgeEvents(page);
    await button('Psychiatrist').click();
    await button('Book Session').click();
    await dialog('Psychiatry Session').getByText('-10 pts', { exact: true }).waitFor();
    await acknowledgeEvents(page);
    await button('Psychiatrist').click();
    assert.ok(await button('Book Session').isDisabled());
    await page.keyboard.press('Escape');
    assert.equal((await payload(id)).character.attributes.stress, life.character.attributes.stress - 10);
  }

  const child = lifeAt(117, 8, 'man');
  const childId = 'doctor-healthy-child';
  await seedLife(page, childId, child);
  await openPlayPage(page, childId, 'doctor');
  await button('Medical Doctor').click();
  await button('General Checkup').click();
  await dialog('General Checkup').getByText(/no symptoms needing further assessment/).waitFor();
  await dialog('General Checkup').getByText('$0.00', { exact: true }).waitFor();
  const examined = await payload(childId);
  assert.deepEqual(examined.illnesses, []);
  assert.equal(examined.character.bank, 0);

  const parent = lifeAt(117, 27, 'woman');
  const parentId = 'doctor-prenatal';
  postTransaction(parent, 'Appointment savings', 8000, 'other');
  const otherParent = makeNpc(parent, 'npc-prenatal-partner', 29, 'Acquaintance', undefined, { gender: 'man' });
  parent.social.people.push(otherParent);
  ensureNpc(parent, otherParent);
  parent.social.pregnancies = [{ mother: 'self', father: otherParent.id, dueYear: parent.year + 1 }];
  recordNotice(parent, 'family', 'Pregnancy', 'A pregnancy was confirmed and the birth is due next year.');
  await acknowledgeEvents(page);
  await seedLife(page, parentId, parent);
  await openPlayPage(page, parentId, 'journal');
  await dialog('Pregnancy').getByRole('button', { name: 'Open Prenatal Care', exact: true }).click();
  await heading('Reproductive Care').waitFor();
  await button('Close Reproductive Care').click();
  await heading('Life Journal').waitFor();
  await openPlayPage(page, parentId, 'player-profile');
  await button('Reproductive Care').click();
  await button('Prenatal Care').click();
  await dialog('Prenatal Care').getByRole('button', { name: 'Prenatal Care', exact: true }).click();
  await dialog('Prenatal Care').getByText(/recorded a prenatal visit/).waitFor();
  await page.reload();
  await dialog('Prenatal Care').getByText(/recorded a prenatal visit/).waitFor();
  await acknowledgeEvents(page);
  await button('Prenatal Care').click();
  await dialog('Prenatal Care').getByText(/already has a prenatal visit/).waitFor();
  assert.deepEqual((await payload(parentId)).social.pregnancies, parent.social.pregnancies);
  assert.deepEqual(errors, []);
  console.log('Doctor directory, provider and result dialogs at 320px, 390px and 1280px. Public checkup, repeat limits and prenatal persistence passed.');
} finally {
  await browser.close();
}
