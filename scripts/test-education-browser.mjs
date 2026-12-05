import assert from 'node:assert/strict';
import { eventById } from '../src/data/events.ts';
import { createLife } from '../src/engine/create.ts';
import { allContacts } from '../src/engine/npcs.ts';
import { currentClass } from '../src/engine/school.ts';
import { advance } from '../src/engine/simulation.ts';
import { acknowledgeEvents, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
const slotId = 'education-browser-test';

function act(life, action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function olderSave() {
  let life = createLife(4);
  for (let age = 1; age <= 17; age++) {
    life = act(life, { type: 'age' });
    if (life.pending) {
      life = act(life, { type: 'choose', event: life.pending, choice: eventById.get(life.pending).choices[0].id });
    }
    if (age >= 6) life = act(life, { type: 'activity', activity: 'study' });
    if (age === 6) {
      const classmate = currentClass(life).find(({ role }) => role === 'Classmate');
      Object.assign(classmate.bond, { affection: 83, trust: 80, respect: 78, familiarity: 75, compatibility: 81, resentment: 0 });
      life = act(life, { type: 'befriend', person: classmate.id });
    }
  }
  for (const person of [life.character, ...allContacts(life)]) delete person.genetics;
  return { ...life, academic: undefined, career: undefined, finance: undefined, illnesses: undefined, notices: undefined,
    lifestyle: undefined, version: 1 };
}

const browser = await startBrowser();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const read = async () => JSON.parse((await page.evaluate(saveSlot, { id: slotId })).payload);
  const click = (name) => button(name).click();

  await page.goto(url);
  await button('New Life').waitFor();
  const legacy = olderSave();
  const { firstName, lastName, city, age } = legacy.character;
  const oldFriend = legacy.schoolContacts.find(({ friend }) => friend);
  await page.evaluate(saveSlot, { id: slotId, entry: {
    id: slotId, name: `${firstName} ${lastName}`, city, age, year: legacy.year, completed: false, revision: 0,
    updatedAt: Date.now(), payload: JSON.stringify(legacy),
  } });
  await page.reload();
  await click('Continue Life');
  await heading('Life Journal').waitFor();
  await click('Occupation');
  await page.getByRole('navigation', { name: 'Current occupation and schedule' }).getByRole('button').first().click();
  await page.getByText('Grade unavailable', { exact: true }).waitFor();
  assert.equal(await page.getByText('Academic year', { exact: true }).count(), 0);
  await click(`${city} High School`);
  const institution = page.getByRole('dialog', { name: 'Institution Details' });
  await institution.getByText('Academic year', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await institution.waitFor({ state: 'hidden' });
  assert.equal((await read()).version, 1);
  await click('Back to Occupation');
  await click('Close Occupation');
  await click('Age Up');
  await button('Apply to University').waitFor();
  assert.ok(await button('Age Up').isDisabled());
  await page.reload();
  await button('Apply to University').waitFor();
  const migrated = await read();
  assert.equal(migrated.version, 11);
  assert.equal(migrated.pending, 'graduation-plan');
  assert.equal(migrated.academic.qualifications[0].title, 'High School Diploma');
  assert.equal(migrated.schoolContacts.find(({ friend }) => friend).id, oldFriend.id);
  await click('Apply to University');
  await page.locator('dialog[data-life-event="decision-graduation-plan"]').waitFor({ state: 'hidden' });
  await acknowledgeEvents(page);
  await click('Occupation');
  await click('Education');
  await click('Browse Programs');
  await click('Education');
  await click('Apply to Program');
  await page.getByRole('dialog', { name: 'Admission Offer' }).waitFor();
  await acknowledgeEvents(page);
  await click('Apply for Academic Scholarship');
  await acknowledgeEvents(page);
  await click('Enroll in Program');
  await heading('University').waitFor();
  assert.equal(await page.locator('.bottom-nav').count(), 0);
  const frame = await page.locator('.mortal-frame').boundingBox();
  assert.ok(frame && Math.abs(frame.width / frame.height - 9 / 16) < .001);
  assert.equal(await page.getByText('Tuition each year', { exact: true }).count(), 0);
  await click('Bellmere University');
  await institution.getByText('Tuition each year', { exact: true }).waitFor();
  await institution.getByText('Scholarship', { exact: true }).waitFor();
  await click('Close Institution Details');
  await click('Class');
  await heading('Professor').waitFor();
  await heading('Students').waitFor();
  assert.notEqual((await read()).character.city, 'Bellmere');
  const roster = (title) => page.locator('.play-group').filter({ has: heading(title) }).getByRole('button');
  await roster('Professor').click();
  await click('Ask for Academic Help');
  await page.getByRole('dialog', { name: 'Help with Coursework' }).waitFor();
  await acknowledgeEvents(page);
  assert.ok(await button('Ask for Academic Help').isEnabled());
  assert.equal(await button('Become Friends').count(), 0);
  await click('Back to Class');
  const student = roster('Students').first();
  const newFriend = await student.locator('strong').textContent();
  await student.click();
  assert.ok(await button('Study Together').isEnabled());
  await click('Become Friends');
  await page.getByRole('dialog', { name: 'A New Friend' }).waitFor();
  await acknowledgeEvents(page);
  await page.getByText(/^Casual Friend · Age /).waitFor();
  assert.ok(await button('Hang Out').isDisabled());
  assert.equal(await heading('Relationship & Communication').count(), 0);
  assert.equal(await page.getByText(/Long-distance/).count(), 0);
  await click(newFriend);
  const campusProfile = page.getByRole('dialog', { name: 'Character Profile' });
  await campusProfile.getByText('Campus city', { exact: true }).locator('..').getByText('Bellmere', { exact: true }).waitFor();
  await click('Close Character Profile');
  await click('Back to Class');
  await click('Back to University');
  await click('Academic Records');
  await heading('Scholarships').waitFor();
  await page.reload();
  await heading('Academic Records').waitFor();
  assert.equal((await read()).academic.enrollment.programId, 'education');
  await click('Back to University');
  await click('Back to Occupation');
  await click('Close Occupation');
  for (let years = 1; years <= 3; years++) {
    await click('Age Up');
    await page.locator('.profile-identity p').filter({ hasText: `Age ${18 + years} ·` }).waitFor();
    await acknowledgeEvents(page, true);
    if (years < 3) await new Promise((resolve) => setTimeout(resolve, 375));
  }
  await click('Family');
  await heading('Friends').waitFor();
  assert.ok(await button(oldFriend.name).isVisible());
  await click(newFriend);
  assert.ok(await button('Hang Out').isVisible());
  assert.equal(await button('View Profile').count(), 0);
  await click(newFriend);
  const profile = page.getByRole('dialog', { name: 'Character Profile' });
  await profile.getByText('Graduate', { exact: true }).waitFor();
  await profile.getByText('Gender identity', { exact: true }).waitFor();
  await click('Close Character Profile');
  await click('Back to Relationships');
  const mother = legacy.family[0].name;
  await click(mother);
  await click('Spend Time Together');
  await page.getByRole('dialog', { name: /^(Time Together|Maybe Another Time)$/ }).getByText(new RegExp(mother)).waitFor();
  await acknowledgeEvents(page);
  assert.ok(await button('Spend Time Together').isEnabled());
  assert.equal(await button('Ask for Academic Help').count(), 0);
  await click(mother);
  await profile.getByText('Occupation', { exact: true }).waitFor();
  const graduate = await read();
  const education = graduate.academic.qualifications.at(-1);
  assert.equal(education.title, 'Bachelor of Education');
  assert.equal(education.year, graduate.year);
  assert.equal(graduate.academic.scholarships[0].receivedTotal, 9000);
  assert.equal(graduate.transactions.filter(({ label }) => label.includes('tuition')).length, 3);
  assert.equal(graduate.character.bank, graduate.transactions.reduce((total, { amount }) => total + amount, 0));
  assert.deepEqual(pageErrors, []);
  console.log('Browser education and IndexedDB migration passed.');
} finally {
  await browser.close();
}
