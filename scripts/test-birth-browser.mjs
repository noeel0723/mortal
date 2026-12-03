import assert from 'node:assert/strict';
import { createLife } from '../src/engine/create.ts';
import { activeNpcUnion } from '../src/engine/npcUnions.ts';
import { acknowledgeEvents, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
import { seedLife } from './lib/lifespan-browser-fixtures.mjs';

const browser = await startBrowser();
const errors = [];
const button = (page, name) => page.getByRole('button', { name, exact: true });
const journal = (page) => page.getByRole('region', { name: 'Journal entries' });
const ready = (page) => page.getByRole('heading', { name: 'Life Journal' }).waitFor();
const read = async (page, id) => JSON.parse((await page.evaluate(saveSlot, { id })).payload);

async function newPage() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  await button(page, 'New Life').waitFor();
  return page;
}

try {
  for (const mode of ['Random', 'Custom']) {
    const page = await newPage();
    await button(page, 'New Life').click();
    if (mode === 'Random') await button(page, 'Start Random Life').click();
    else {
      await button(page, 'Create a Character').click();
      await page.getByLabel('First name').fill('Robin');
      await page.getByLabel('Last name').fill('Vale');
      await page.getByLabel('Family background').selectOption('affluent');
      await button(page, 'Begin Life').click();
    }
    await ready(page);
    await page.getByRole('region', { name: 'Life overview' }).getByText('$0.00', { exact: true }).waitFor();
    await journal(page).getByRole('heading', { name: 'Age 0' }).waitFor();
    const id = new URL(page.url()).hash.split('/')[1];
    const life = await read(page, id);
    assert.equal(life.character.age, 0);
    assert.equal(life.character.bank, 0);
    assert.equal(life.wealth.savings, 0);
    assert.deepEqual(life.transactions, []);
    await journal(page).getByText(`I was born in ${life.character.city}, Veyra.`, { exact: true }).waitFor();
    await journal(page).getByText(life.family.length === 2 ? /^My parents are / : /is raising me on (his|her) own/).waitFor();
    if (mode === 'Custom') assert.equal(life.character.background, 'affluent');
    await page.close();
  }

  const page = await newPage();
  const initial = createLife(29);
  const id = 'birth-introduction-test';
  assert.deepEqual(initial.family.map(({ role }) => role), ['Father']);
  await seedLife(page, id, initial);
  await page.goto(new URL(`#play/${id}/journal`, url).href);
  await ready(page);
  const father = initial.family[0];
  await journal(page).getByText(`My father, ${father.name}, is raising me on his own.`, { exact: true }).waitFor();
  async function birthday(age) {
    await button(page, 'Age Up').click();
    await page.getByRole('region', { name: 'Life overview' }).getByText(new RegExp(`^Age ${age} ·`)).waitFor();
    await acknowledgeEvents(page, true);
    // The shared UI coalesces rapid Age Up clicks.
    await page.waitForTimeout(400);
  }
  for (const age of [1, 2, 3]) await birthday(age);
  const ageThree = await read(page, id);
  const union = activeNpcUnion(ageThree, father.id);
  const partner = ageThree.social.people.find(({ id }) => id !== father.id && union?.people.includes(id));
  assert.ok(partner);
  assert.equal(ageThree.social.profiles[partner.id].unmet, true);
  assert.equal(await journal(page).getByText(partner.name, { exact: false }).count(), 0);
  await button(page, 'Family').click();
  await page.getByRole('heading', { name: 'Relationships', exact: true }).waitFor();
  assert.equal(await button(page, partner.name).count(), 0);
  await button(page, 'Close Relationships').click();
  await birthday(4);
  const intro = journal(page).getByText(`My father introduced me to ${partner.name} during a family visit.`, { exact: false });
  await intro.waitFor();
  assert.equal(await intro.count(), 1);

  await button(page, 'Family').click();
  await button(page, 'Acquaintances').click();
  await button(page, 'Other').click();
  await button(page, partner.name).click();
  await button(page, partner.name).click();
  const profile = page.getByRole('dialog', { name: 'Character Profile' });
  await profile.getByText('Met at age', { exact: true }).waitFor();
  await profile.getByText('Through my father', { exact: true }).waitFor();
  await profile.getByText(String(initial.year + 4), { exact: true }).first().waitFor();
  await page.goto(new URL(`#play/${id}/journal`, url).href);
  await page.reload();
  await intro.waitFor();
  assert.equal(await intro.count(), 1);
  const afterReload = await read(page, id);
  assert.equal(afterReload.social.people.filter(({ id }) => id === partner.id).length, 1);
  assert.deepEqual(afterReload.social.profiles[partner.id].firstMeeting, { year: initial.year + 4, source: 'Through my father' });
  assert.deepEqual(errors, []);
  console.log('Random and Custom birth, zero balance, family introduction at a real birthday, profile origin, and save reload passed.');
} finally {
  await browser.close();
}
