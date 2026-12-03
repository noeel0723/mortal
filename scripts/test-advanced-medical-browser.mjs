import assert from 'node:assert/strict';
import { createLife } from '../src/engine/create.ts';
import { doctors } from '../src/data/doctors.ts';
import { startIllness } from '../src/engine/health.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { newWorld } from '../src/engine/world.ts';
import { acknowledgeEvents, saveSlot, startBrowser, url } from './browserTestSupport.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  const id = 'advanced-health-browser';
  const life = createLife(4);
  life.character.age = 48;
  life.year += 48;
  life.world = newWorld(life.seed, life.year, true);
  postTransaction(life, 'Savings for care', 29000 - life.character.bank, 'other');
  for (const condition of ['heart-disease', 'cavity', 'major-trauma']) startIllness(life, condition);
  const [heart, dental, injury] = life.illnesses;

  await page.goto(url);
  await button('New Life').waitFor();
  const { firstName, lastName, city, age } = life.character;
  await page.evaluate(saveSlot, { id, entry: { id, name: `${firstName} ${lastName}`, city, age, year: life.year,
    completed: false, revision: 0, updatedAt: Date.now(), payload: JSON.stringify(life) } });
  await page.goto(new URL(`#play/${id}/journal`, url).href);
  await button('Open Doctors').click();
  await acknowledgeEvents(page);

  await button('Medical Doctor').click();
  const list = dialog('Medical Doctor');
  await list.getByRole('combobox', { name: 'Medical Case' }).selectOption(dental.id);
  const bounds = await list.boundingBox();
  assert.ok(bounds && bounds.width <= 320 && bounds.height < 740);
  assert.match(await list.locator('select option:checked').textContent(), /tooth sensitivity/i);
  await page.keyboard.press('Escape');

  await button('Open my profile').click();
  await button('Health Records').click();
  await button('Health Coverage').click();
  await dialog('Health Coverage').getByText(/annual coverage limit/).first().waitFor();
  await button('Join Community Plus').click();
  await dialog('Health Coverage').getByText(/healthcare coverage is active for this year/).waitFor();
  await acknowledgeEvents(page);

  await button('Back to My Profile').click();
  await button('Open Doctors').click();
  await button('Emergency Room').click();
  const hospital = dialog('Emergency Room');
  await hospital.getByText(/Private cover/).waitFor();
  await button('Arrange Admission').click();
  await dialog('Medical Update').getByText(/assessed and stabilized/).waitFor();
  await page.reload();
  await dialog('Medical Update').waitFor();
  await acknowledgeEvents(page);
  for (const step of ['Proceed with Treatment', 'Review Monitoring', 'Discharge & Follow-Up']) {
    await button('Medical Doctor').click();
    await list.getByRole('combobox', { name: 'Medical Case' }).selectOption(injury.id);
    await button(step).click();
    await dialog('Medical Update').waitFor();
    await acknowledgeEvents(page);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await button('Medical Doctor').click();
  await list.getByRole('combobox', { name: 'Medical Case' }).selectOption(dental.id);
  await button('Dental Examination').click();
  await dialog('Dental Examination').getByText(/identified 1 relevant finding.*dental decay/i).waitFor();
  await acknowledgeEvents(page);

  await button('Medical Doctor').click();
  await list.getByRole('combobox', { name: 'Medical Case' }).selectOption(heart.id);
  await button(doctors[0].names[life.character.city]).click();
  await dialog('Doctor Visit').getByText(/specialist can complete the assessment/).waitFor();
  await acknowledgeEvents(page);
  await button('Medical Doctor').click();
  await list.getByRole('combobox', { name: 'Medical Case' }).selectOption(heart.id);
  await button('Cardiology').click();
  await dialog('Medical Update').getByText(/assessment identified heart disease/i).waitFor();
  await acknowledgeEvents(page);
  await button('Medical Doctor').click();
  await list.getByRole('combobox', { name: 'Medical Case' }).selectOption(heart.id);
  await list.getByText(/Plan follow-up/).waitFor();
  await button('Pause Plan').click();
  await dialog('Medical Update').getByText(/paused the care plan/).waitFor();
  await acknowledgeEvents(page);

  await button('Back to My Profile').click();
  await button('Health Records').click();
  await button('Medical History').click();
  const history = dialog('Medical History');
  await history.getByText(/procedure for major trauma/).waitFor();
  await history.getByText(/dental examination identified/i).waitFor();
  await page.keyboard.press('Escape');
  const saved = JSON.parse((await page.evaluate(saveSlot, { id })).payload);
  assert.equal(saved.illnesses.find(({ id: item }) => item === injury.id).clinical.hospital.stage, 'discharged');
  assert.equal(saved.illnesses.find(({ id: item }) => item === heart.id).clinical.plan.status, 'paused');
  assert.equal(saved.medical.advanced.admissions, 1);
  const expense = saved.medical.advanced.expenses;
  assert.equal(expense.gross, expense.patient + expense.insurer + expense.public);
  assert.deepEqual(errors, []);
  console.log('Advanced Doctors flows passed at 320px and 390px, including insured admission and treatment after reload.');
} finally {
  await browser.close();
}
