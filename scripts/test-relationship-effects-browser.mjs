import assert from 'node:assert/strict';
import { createLife } from '../src/engine/create.ts';
import { findContact } from '../src/engine/school.ts';
import { relationshipSatisfaction } from '../src/engine/relationships.ts';
import { advance } from '../src/engine/simulation.ts';
import { eventById } from '../src/data/events.ts';
import { acknowledgeEvents, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
import { seedLife } from './lib/lifespan-browser-fixtures.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const id = 'child-relationship-effects';
  const button = (name) => page.getByRole('button', { name, exact: true });
  const read = async () => JSON.parse((await page.evaluate(saveSlot, { id })).payload);
  let life = createLife(3);
  while (life.character.age < 3 || life.pending) {
    const event = life.pending;
    const choices = event && eventById.get(event).choices;
    const action = event ? { type: 'choose', event, choice: (choices.find(({ id }) => id === 'pass') ?? choices[0]).id } : { type: 'age' };
    const result = advance(life, action);
    assert.ok(result.life, result.error);
    life = result.life;
  }
  life.notices = [];
  await page.goto(url);
  await button('New Life').waitFor();
  await seedLife(page, id, life);
  await page.goto(new URL(`#play/${id}/journal`, url).href);
  await button('Age Up').click();
  await page.getByRole('heading', { name: 'Age 4', exact: true }).waitFor();
  await acknowledgeEvents(page, true);

  for (const [personId, title, narrative] of [
    ['parent-1', 'Play Together', /pretend shop|built a tower|rolled a ball/],
    ['npc-grandparent-1', 'Visit Family', /I went with .* to visit/],
  ]) {
    const before = await read();
    const relative = findContact(before, personId);
    assert.ok(relative?.alive);
    const startingScore = relationshipSatisfaction(before, relative);
    await page.goto(new URL(`#play/${id}/relationships`, url).href);
    await button(relative.name).click();
    await button(title).click();
    const dialog = page.getByRole('dialog', { name: title, exact: true });
    const meter = dialog.getByRole('progressbar', { name: 'Relationship', exact: true });
    await meter.waitFor();
    const next = await read();
    const score = relationshipSatisfaction(next, findContact(next, personId));
    assert.ok(score > startingScore);
    assert.equal(await meter.getAttribute('value'), String(score));
    await dialog.getByText(`${startingScore}% → ${score}% (+${score - startingScore} pts)`, { exact: true }).waitFor();
    for (const label of ['Affection', 'Familiarity', 'Happiness']) await dialog.getByText(label, { exact: true }).waitFor();
    assert.match(await dialog.locator('.event-story').textContent(), narrative);
    assert.match(next.journal.at(-1).text, narrative);
    await page.reload();
    assert.equal(await meter.getAttribute('value'), String(score));
    await acknowledgeEvents(page);
    await button(relative.name).click();
    const profile = page.getByRole('dialog', { name: 'Character Profile' });
    const quality = profile.locator('.data-row').filter({ hasText: 'Relationship quality' });
    await quality.getByText(`${score}%`, { exact: true }).waitFor();
    await button('Close Character Profile').click();
    await button('Back to Relationships').click();
    assert.equal(await button(relative.name).getByRole('progressbar', { name: 'Relationship', exact: true }).getAttribute('value'), String(score));
  }
  assert.deepEqual(errors, []);
  console.log('Age-four family play and grandparent visits passed for rendered results, current profile score, Journal, and reload.');
} finally {
  await browser.close();
}
