import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { eventById } from '../src/data/events.ts';
import { doctors } from '../src/data/doctors.ts';
import { createLife } from '../src/engine/create.ts';
import { startIllness } from '../src/engine/health.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { localExpense } from '../src/engine/pricing.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { money } from '../src/i18n/en.ts';
import { resolveWebPortrait } from '../web/resolvePortrait.ts';
import { acknowledgeEvents, saveSlot, openPlayPage, startBrowser, url } from './browserTestSupport.mjs';

async function verifyPortrait(portrait, { appearance, gender }, age) {
  const page = portrait.page();
  const result = resolveWebPortrait(appearance, age, gender, (path) => path);
  assert.equal(result.mode, 'png');
  await portrait.and(page.locator(`[data-avatar-renderer="png"][data-avatar-template="${result.templateId}"]`)).waitFor();
  const painted = new Set(result.scene.layers.flatMap(({ pigment }) => pigment ? [pigment.parent] : []));
  for (const { id, slot, source, pigment } of result.scene.layers) {
    if (pigment) continue;
    if (painted.has(id)) {
      const layer = portrait.locator(`canvas[data-avatar-slot="${slot}"]`);
      assert.equal(await layer.getAttribute('data-pigment-ready'), 'true');
      const levels = [...new Set(result.scene.layers.filter((pass) => pass.pigment?.parent === id).map((pass) => pass.pigment.level))];
      assert.equal(await layer.getAttribute('data-gray-levels'), levels.join(','));
    } else {
      const layer = portrait.locator(`img[data-avatar-slot="${slot}"]`);
      const src = await layer.getAttribute('src');
      const bytes = src.startsWith('data:') ? Buffer.from(src.split(',')[1], 'base64') :
        await (await page.request.get(new URL(src, page.url()).href)).body();
      assert.ok(bytes.equals(await readFile(new URL(`../assets/avatars/${source}`, import.meta.url))), `Wrong portrait layer ${source}`);
    }
  }
}

function atAge(age) {
  let life = createLife(4);
  while (life.character.age < age || life.pending) {
    const action = life.pending ? { type: 'choose', event: life.pending,
      choice: eventById.get(life.pending).choices[0].id } : { type: 'age' };
    const result = advance(life, action);
    assert.ok(result.life, result.error);
    life = result.life;
  }
  return { ...life, notices: [], illnesses: [] };
}

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });

  async function open(id, life) {
    const { firstName, lastName, city, age } = life.character;
    await page.evaluate(saveSlot, { id, entry: { id, name: `${firstName} ${lastName}`, city, age,
      year: life.year, completed: false, revision: 0, updatedAt: Date.now(), payload: JSON.stringify(life) } });
    await page.goto(new URL(`#play/${id}/journal`, url).href);
    await page.getByRole('heading', { name: 'Life Journal' }).waitFor();
  }

  await page.goto(url);
  await button('New Life').waitFor();
  await open('health-child', atAge(0));
  await button('Age Up').click();
  await dialog('First Steps').waitFor();
  await page.reload();
  const first = dialog('First Steps');
  await first.getByRole('button', { name: 'Continue', exact: true }).waitFor();
  const bounds = await first.boundingBox();
  const frame = await page.locator('.mortal-frame').boundingBox();
  assert.ok(bounds && frame && bounds.width < frame.width && bounds.height < frame.height);
  await acknowledgeEvents(page);
  await page.getByText('I took my first steps across the living room.', { exact: true }).waitFor();
  assert.equal(JSON.parse((await page.evaluate(saveSlot, { id: 'health-child' })).payload).notices.length, 0);
  await openPlayPage(page, 'health-child', 'doctor');
  await button('Medical Doctor').click();
  const roster = dialog('Medical Doctor');
  await roster.getByText(/available from age 5/i).waitFor();
  assert.ok(await roster.getByRole('button', { name: 'General Checkup' }).isDisabled());
  assert.equal(await roster.getByRole('button', { name: /^Dr\./ }).count(), 0);
  await page.keyboard.press('Escape');

  await open('health-choice', atAge(5));
  await button('Age Up').click();
  const classroom = dialog('First Classroom');
  await classroom.waitFor();
  await page.keyboard.press('Escape');
  assert.ok(await classroom.isVisible());
  assert.equal(await classroom.getByRole('button', { name: 'Continue', exact: true }).count(), 0);
  await acknowledgeEvents(page, true);
  await classroom.waitFor({ state: 'hidden' });

  const adult = atAge(18);
  const parent = adult.family[0];
  parent.city = adult.character.city;
  adult.character.attributes.health = 56;
  adult.character.attributes.stress = 42;
  postTransaction(adult, 'Savings', 2600 - adult.character.bank, 'other');
  startIllness(adult, 'pneumonia');
  startIllness(adult, 'migraine');
  startIllness(adult, 'cold', parent);
  const [urgent, migraine] = adult.illnesses;
  assert.ok(urgent.urgent);
  const emergencyFee = localExpense(adult.world, adult.character.city, 3600);
  const doctorFee = localExpense(adult.world, adult.character.city, 250);
  await open('health-adult', adult);
  await dialog('I Fell Ill').getByText(/breathing difficulty/).waitFor();
  assert.equal(await dialog('I Fell Ill').getByText(/pneumonia/i).count(), 0);
  await dialog('I Fell Ill').getByRole('button', { name: 'Open Doctors' }).click();
  await page.getByRole('heading', { name: 'Doctor' }).waitFor();
  await acknowledgeEvents(page);
  await button('Emergency Room').click();
  const emergency = dialog('Emergency Room');
  await emergency.getByText('Fever, cough and breathing difficulty · Urgent', { exact: true }).waitFor();
  await emergency.getByText(`Public care covers ${money(emergencyFee - 2600)}.`, { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await button('Optometrist').click();
  await dialog('Optometrist').getByRole('button', { name: 'Routine Eye Exam', exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await button('Psychiatrist').click();
  await dialog('Psychiatrist').getByRole('button', { name: 'Book Session' })
    .getByText(money(localExpense(adult.world, adult.character.city, 400))).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await button('Donate Blood').count(), 0);
  await button('Medical Doctor').click();
  const clinic = dialog('Medical Doctor');
  await clinic.getByText('Headache and sensitivity to light · Moderate', { exact: true }).waitFor();
  assert.equal(await clinic.getByText(/runny nose/i).count(), 0);
  await page.keyboard.press('Escape');
  await openPlayPage(page, 'health-adult', `person/${parent.id}`);
  await button('Arrange Medical Care').click();
  await button('Medical Doctor').click();
  await clinic.getByText('Runny nose and a sore throat · Mild', { exact: true }).waitFor();
  const names = doctors.map((doctor) => doctor.names[adult.character.city]);
  for (const [index, doctor] of doctors.entries()) {
    const option = clinic.locator('.healthcare-option').filter({ has: button(names[index]) });
    const amount = localExpense(adult.world, adult.character.city, Math.round(250 * doctor.price));
    await option.getByText(money(amount), { exact: true }).waitFor();
    assert.equal(await option.getByRole('progressbar', { name: 'Reputation' }).getAttribute('value'), String(doctor.reputation));
  }
  assert.equal(await clinic.getByText(/treatment success/).count(), 0);
  const clinicBounds = await clinic.boundingBox();
  assert.ok(clinicBounds && frame && clinicBounds.width < frame.width && clinicBounds.height <= frame.height);
  await page.setViewportSize({ width: 390, height: 844 });
  await button(names[0]).click();
  await dialog('Doctor Visit').getByText(/identified common cold/).waitFor();
  await page.reload();
  await dialog('Doctor Visit').waitFor();
  await dialog('Doctor Visit').getByText('Amount paid').waitFor();
  await acknowledgeEvents(page);
  await page.getByRole('button', { name: /^Back to / }).click();
  assert.match(page.url(), new RegExp(`/person/${parent.id}$`));
  await openPlayPage(page, 'health-adult', 'doctor');

  await button('Emergency Room').click();
  await emergency.getByText(`Public care covers ${money(emergencyFee - 2600 + doctorFee)}.`, { exact: true }).waitFor();
  await button('Visit Emergency Room').click();
  await dialog('Emergency Room Visit').getByText(/symptoms stabilized/).waitFor();
  await acknowledgeEvents(page);
  await button('Medical Doctor').click();
  await clinic.getByRole('option', { name: 'Pneumonia · Stabilized', exact: true }).waitFor({ state: 'attached' });
  await clinic.getByRole('combobox', { name: 'Medical Case' }).selectOption(migraine.id);
  await clinic.getByRole('option', { name: 'Headache and sensitivity to light · Moderate', exact: true }).waitFor({ state: 'attached' });
  const saved = JSON.parse((await page.evaluate(saveSlot, { id: 'health-adult' })).payload);
  assert.deepEqual(saved.transactions.filter(({ category }) => category === 'medical').map(({ amount }) => amount),
    [-doctorFee, -(2600 - doctorFee)]);
  assert.equal(saved.character.bank, 0);
  assert.equal(saved.illnesses.find(({ id }) => id === migraine.id).history, undefined);
  await page.keyboard.press('Escape');

  const eyesight = atAge(27);
  postTransaction(eyesight, 'Savings', 18000, 'other');
  startIllness(eyesight, 'vision-limitation');
  await open('health-optometry', eyesight);
  await acknowledgeEvents(page);
  await button('Open my profile').click();
  await button('Open Doctors').click();
  await button('Optometrist').click();
  await button('Book Eye Exam').click();
  await dialog('Eye Care Visit').getByText(/persistent vision limitation/).waitFor();
  await acknowledgeEvents(page);
  await button('Optometrist').click();
  await button('Get Prescription Frames').click();
  await dialog('Eye Care Visit').getByText(/received a prescription/).waitFor();
  await dialog('Eye Care Visit').getByRole('button', { name: 'Manage Prescription Frames', exact: true }).click();
  await page.getByRole('heading', { name: 'Eyewear', exact: true }).waitFor();
  assert.equal(await page.getByRole('combobox', { name: 'Hat', exact: true }).count(), 0);
  await page.getByRole('combobox', { name: 'Glasses' }).selectOption('Prescription Frames');
  await button('Save Accessories').click();
  await acknowledgeEvents(page);
  const eyeSave = JSON.parse((await page.evaluate(saveSlot, { id: 'health-optometry' })).payload);
  assert.equal(eyeSave.character.appearance.accessories.glasses, 'Prescription Frames');
  assert.equal(eyeSave.illnesses[0].status, 'managed');
  await page.getByRole('combobox', { name: 'Glasses' }).selectOption('Round Frames');
  await page.getByText('Prescribed lenses equipped.').waitFor();
  const preview = page.getByRole('img', { name: 'Accessory preview' });
  const procedural = await preview.getAttribute('src');
  const frames = preview.locator('[data-avatar-slot="glasses"][src*="round_frames"]');
  const previewWithRoundFrames = procedural ?? await frames.getAttribute('src');
  assert.ok(previewWithRoundFrames);
  await button('Save Accessories').click();
  await page.waitForFunction(({ source, procedural }) => {
    const selector = procedural ? 'img' : '[data-avatar-slot="glasses"]';
    return document.querySelector(`.profile-portrait-button ${selector}`)?.getAttribute('src') === source;
  }, { source: previewWithRoundFrames, procedural: !!procedural });
  await page.reload();
  await page.getByText('Prescribed lenses equipped.').waitFor();
  const corrected = JSON.parse((await page.evaluate(saveSlot, { id: 'health-optometry' })).payload);
  assert.deepEqual(corrected.character.appearance.accessories, { hat: 'None', glasses: 'Round Frames', prescription: true });
  await button('Back to Doctor').click();
  await page.getByRole('heading', { name: 'Doctor', exact: true }).waitFor();

  const reproductiveAdult = atAge(27);
  reproductiveAdult.character.gender = 'woman';
  postTransaction(reproductiveAdult, 'Savings', 12000, 'other');
  reproductiveAdult.reproductive = { self: { cases: { chlamydia: { year: reproductiveAdult.year } } } };
  await open('health-reproductive', reproductiveAdult);
  await button('Activities').click();
  await button('Love').click();
  await button('Reproductive Care').click();
  await button('STI Screening').click();
  await dialog('STI Screening').getByRole('button', { name: 'Get Screened', exact: true }).click();
  await dialog('Screening Results').getByText(/detected Chlamydia/).waitFor();
  await page.reload();
  await dialog('Screening Results').waitFor();
  await acknowledgeEvents(page);
  await button('STI Treatment').click();
  await dialog('STI Treatment').getByRole('button', { name: 'Start Treatment', exact: true }).click();
  await dialog('STI Treatment').getByText(/infection cleared/).waitFor();
  await acknowledgeEvents(page);
  await button('Hepatitis B Vaccination').click();
  await dialog('Hepatitis B Vaccination').getByRole('button', { name: 'Complete Vaccination', exact: true }).click();
  await dialog('Hepatitis B Vaccination').getByText(/I completed the clinic/).waitFor();
  await acknowledgeEvents(page);
  await button('Birth Control Plan').click();
  await dialog('Birth Control Plan').getByRole('button', { name: 'Start Birth Control', exact: true }).click();
  await dialog('Birth Control Plan').getByText(/lowers the chance of pregnancy/).waitFor();
  await acknowledgeEvents(page);
  const reproductiveSave = JSON.parse((await page.evaluate(saveSlot, { id: 'health-reproductive' })).payload);
  assert.deepEqual(reproductiveSave.reproductive.self, { cases: {}, vaccinated: true, birthControlYear: reproductiveSave.year });
  assert.equal(reproductiveSave.transactions.filter(({ category }) => category === 'medical').length, 4);

  const unwell = atAge(32);
  unwell.character.attributes.stress = 38;
  unwell.illnesses = [{ patient: 'self', illness: 'pneumonia', level: 'severe', started: unwell.year }];
  await open('health-wellbeing', unwell);
  await openPlayPage(page, 'health-wellbeing', 'mind-body');
  assert.ok(await button('Walk').isDisabled());
  await openPlayPage(page, 'health-wellbeing', 'wellbeing-routines');
  await button('Physical Fitness').click();
  assert.ok(await button('Strength Training').isDisabled());
  assert.ok(await button('Home Workout').isDisabled());
  await button('Back to Wellbeing & Routines').click();
  await button('Rest').click();
  await dialog('Time to Rest').getByText(/symptoms were still bothering me/).waitFor();
  const resting = JSON.parse((await page.evaluate(saveSlot, { id: 'health-wellbeing' })).payload);
  assert.deepEqual(resting.illnesses, unwell.illnesses);
  await page.setViewportSize({ width: 320, height: 740 });
  const loss = atAge(18);
  const lovedOne = loss.family[0];
  Object.assign(lovedOne, { age: 74, health: 0, city: loss.character.city });
  const next = advance(loss, { type: 'age' }).life;
  assert.ok(next);
  const noticed = next.pending ? advance(next, { type: 'choose', event: next.pending, choice: eventById.get(next.pending).choices[0].id }).life : next;
  await open('health-death', noticed);
  const death = dialog('Death');
  await death.waitFor();
  await page.reload();
  const portrait = death.getByRole('img', { name: `Portrait of ${lovedOne.name}` });
  await verifyPortrait(portrait, lovedOne, 75);
  await death.getByText('Declining health', { exact: true }).waitFor();
  assert.equal(await death.getByRole('button').count(), 3);
  const deathBounds = await death.boundingBox();
  assert.ok(deathBounds && deathBounds.width < 320 && deathBounds.height < 500);
  if (process.env.MORTAL_CAPTURE_EVENT_DIALOGS) await page.screenshot({ path: '.expo/web-qa/death-dialog.png' });
  await button('Attend Funeral').click();
  await death.waitFor({ state: 'hidden' });
  await page.getByText(/I attended .* funeral and shared a memory/).waitFor();

  const finalLife = createLife(15);
  finalLife.character.age = 114;
  finalLife.year += 114;
  finalLife.world = newWorld(finalLife.seed, finalLife.year, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await open('health-player-death', finalLife);
  await button('Age Up').click();
  await acknowledgeEvents(page, true, 'End of Life');
  const end = dialog('End of Life');
  const name = `${finalLife.character.firstName} ${finalLife.character.lastName}`;
  await verifyPortrait(end.getByRole('img', { name: `Portrait of ${name}` }), finalLife.character, 115);
  await end.getByRole('button', { name: 'View Life Summary', exact: true }).click();
  await page.getByRole('heading', { name: 'Life Summary' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Health, death choices, and NPC and player portraits passed at 320px and 390px.');
} finally {
  await browser.close();
}
