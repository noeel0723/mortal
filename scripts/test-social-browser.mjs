import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { withoutInitialAncestorLinks } from './fixtures/legacy-family.ts';
import { adoptionCandidates } from '../src/engine/adoption.ts';
import { eventById } from '../src/data/events.ts';
import { giftById } from '../src/data/gifts.ts';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { cinemaRotation } from '../src/engine/cinema.ts';
import { giftPrice } from '../src/engine/gifts.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { activeRomance, partnerDatePrice, romanceFor } from '../src/engine/love.ts';
import { ensureNpc, makeNpc, npcRandom } from '../src/engine/npcs.ts';
import { cities, genderLabels } from '../src/data/veyra.ts';
import { discoveryEvent, pendingDatingProfile } from '../src/engine/datingDiscovery.ts';
import { candidateNetWorth } from '../src/engine/datingPool.ts';
import { agreementFor, boundaryEvidence, relationshipSatisfaction, relationshipState, setAgreement, visitFee } from '../src/engine/relationships.ts';
import { advance } from '../src/engine/simulation.ts';
import { estate } from '../src/engine/wealth.ts';
import { money } from '../src/i18n/en.ts';
import { resolveWebPortrait } from '../web/resolvePortrait.ts';
import { acknowledgeEvents, saveSlot, openPlayPage, startBrowser, url } from './browserTestSupport.mjs';

async function assertPortrait(locator, { appearance, age, gender }) {
  const resolution = resolveWebPortrait(appearance, age, gender, (path) => path);
  const page = locator.page();
  assert.equal(resolution.mode, 'png');
  await locator.and(page.locator(`[data-avatar-renderer="png"][data-avatar-template="${resolution.templateId}"]`)).waitFor();
  const painted = new Set(resolution.scene.layers.flatMap(({ pigment }) => pigment ? [pigment.parent] : []));
  for (const { slot, id, source, pigment } of resolution.scene.layers) {
    if (pigment) continue;
    const layer = locator.locator(`[data-avatar-slot="${slot}"]`);
    if (painted.has(id)) {
      assert.equal(await layer.getAttribute('data-pigment-ready'), 'true');
      continue;
    }
    const actual = await layer.getAttribute('src');
    const bytes = actual.startsWith('data:') ? Buffer.from(actual.split(',')[1], 'base64') :
      await (await page.request.get(new URL(actual, page.url()).href)).body();
    assert.ok(bytes.equals(await readFile(new URL(`../assets/avatars/${source}`, import.meta.url))), `Wrong portrait layer ${source}`);
  }
}

function scenario() {
  for (let seed = 1; seed < 240; seed++) {
    const life = createLife(seed);
    life.character.age = 25;
    life.year += 25;
    life.property.residence = 'rent';
    for (const parent of life.family) parent.age += 25;
    postTransaction(life, 'Savings', 180000, 'other');
    const id = `library-${life.year}`;
    const friend = { ...makeNpc(life, id, 25, 'Acquaintance', 'Casey Books'), role: 'Friend', friend: true, hobby: 'playing chess' };
    Object.assign(friend.bond, { affection: 96, trust: 97, familiarity: 93, compatibility: 96, resentment: 0 });
    life.communityFriends.push(friend);
    const payload = JSON.stringify({ ...withoutInitialAncestorLinks(life), version: 6, social: undefined });
    let test = decodeLife(payload);
    test = advance(test, { type: 'romance', person: id, action: 'ask' }).life;
    if (activeRomance(test)?.status !== 'dating') continue;
    test = advance(test, { type: 'relationship-care', person: id, action: 'exclusive' }).life;
    if (activeRomance(test)?.status !== 'committed') continue;
    test = advance(test, { type: 'age' }).life;
    if (test.pending) test = advance(test, { type: 'choose', event: test.pending, choice: eventById.get(test.pending).choices[0].id }).life;
    if (activeRomance(test)?.status !== 'engaged') test = advance(test, { type: 'romance', person: id, action: 'propose' }).life;
    if (!test || activeRomance(test)?.status !== 'engaged') continue;
    test = advance(test, { type: 'wedding', person: id, plan: 'civil' }).life;
    if (test?.social.romances.some(({ status }) => status === 'married')) return { life, payload, friend };
  }
  throw new Error('No deterministic social scenario was found.');
}

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const section = (name) => page.locator('.play-group').filter({ has: heading(name) });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  const click = (name) => button(name).click();
  const slot = 'social-v6-test';
  const read = async () => JSON.parse((await page.evaluate(saveSlot, { id: slot })).payload);
  const { payload, life, friend } = scenario();

  async function prepareSearch(source, preferences) {
    const entry = await page.evaluate(saveSlot, { id: slot });
    const fixture = decodeLife(entry.payload);
    for (let step = 0; step < 400; step++, fixture.seed++) {
      const shown = advance(fixture, { type: 'dating-match', source, preferences }).life;
      const candidate = shown && pendingDatingProfile(shown);
      if (!candidate) continue;
      const matched = advance(shown, { type: 'choose', event: discoveryEvent, choice: 'like' }).life;
      if (matched?.notices.at(-1)?.title !== 'Mutual Match') continue;
      const dated = advance(matched, { type: 'romance', action: 'ask', person: candidate.person.id }).life;
      if (!dated || romanceFor(dated, candidate.person.id)?.status !== 'dating') continue;
      await page.evaluate(saveSlot, { id: slot, entry: { ...entry, payload: JSON.stringify(fixture) } });
      await page.reload();
      await heading('Love').waitFor();
      return;
    }
    assert.fail(`Could not find a compatible ${source} fixture`);
  }

  async function becomePartners({ id, name }) {
    await click('Send Like');
    await dialog('Mutual Match').waitFor();
    await acknowledgeEvents(page);
    await click('My Love Life');
    await heading('Getting to Know Each Other').waitFor();
    await click(name);
    assert.equal(await heading('Relationship & Communication').count(), 0);
    assert.equal(await button('Send a Message').count(), 0);
    await button('Discuss Shared Interests').waitFor();
    assert.equal(await button('Discuss Exclusivity').count(), 0);
    await click('Ask on a Date');
    await dialog('Choose a Date Venue').getByRole('button', { name: 'Music Concert', exact: true }).waitFor();
    if (process.env.MORTAL_CAPTURE_DATING) await page.screenshot({ path: '.expo/web-qa/first-date-venues.png' });
    await click('Walk in the Park');
    await dialog('A First Date').waitFor();
    await dialog('A First Date').getByRole('progressbar', { name: 'Date Quality', exact: true }).waitFor();
    await acknowledgeEvents(page);
    const saved = await read();
    assert.equal(romanceFor(saved, id)?.status, 'dating', `${name}: ${saved.journal.at(-1)?.text}`);
    await click('Back to Relationships');
    await click('Close Relationships');
  }

  await page.goto(url);
  await button('New Life').waitFor();
  await page.evaluate(saveSlot, { id: slot, entry: { id: slot, name: `${life.character.firstName} ${life.character.lastName}`,
    city: life.character.city, age: 25, year: life.year, completed: false, revision: 0, updatedAt: Date.now(), payload } });
  await page.goto(new URL(`#play/${slot}/journal`, url).href);
  await click('Activities');
  await click('Love');
  await click('Dating App');
  const appDialog = dialog('Dating App');
  await appDialog.getByRole('combobox', { name: 'Preferred Age' }).waitFor();
  await appDialog.getByText(money(estate(await read()).total), { exact: true }).waitFor();
  await click('Close Dating App');
  await click('Find a Date');
  await dialog('Dating Profile').waitFor();
  await click('Pass');
  await dialog('Dating Profile').waitFor({ state: 'hidden' });
  assert.equal((await read()).version, 11);
  await click('My Love Life');
  await click('Ask Someone Out');
  await heading('Dating Profiles').waitFor();
  await page.getByText(/compatibility/).first().waitFor();
  await click(friend.name);
  const interactions = section('Interactions');
  for (const name of ['Hook Up', 'Ask on a Date', 'Flirt']) await interactions.getByRole('button', { name, exact: true }).waitFor();
  assert.equal(await heading('Love Life').count(), 0);
  assert.equal(await heading('Relationship & Communication').count(), 0);
  await click('Ask on a Date');
  await click('Walk in the Park');
  await dialog('A First Date').waitFor();
  await page.reload();
  await dialog('A First Date').waitFor();
  await acknowledgeEvents(page);
  await section('Love Life').getByRole('button', { name: 'Make Love', exact: true }).waitFor();
  for (const option of ['Call', 'Video Call', 'Discuss Exclusivity', 'Discuss Non-Exclusivity', 'Discuss the Future']) {
    assert.equal(await button(option).count(), 0);
  }
  await button('Have a Conversation').waitFor();
  await click('Back to Relationships');
  await click('Close Relationships');
  const datedFile = await page.evaluate(saveSlot, { id: slot });
  const datedFixture = decodeLife(datedFile.payload);
  const traitFixture = datedFixture.social.profiles[friend.id];
  Object.assign(traitFixture.traits, { loyalty: 95, riskTolerance: 30 });
  traitFixture.datingGoal = 'marriage';
  let expectationsReady = false;
  for (let attempt = 0; attempt < 400; attempt++, datedFixture.seed++) {
    const next = advance(datedFixture, { type: 'age' }).life;
    if (next?.pending !== 'social-expectations') continue;
    const accepted = advance(next, { type: 'choose', event: 'social-expectations', choice: 'accept' }).life;
    if (!accepted || agreementFor(accepted, friend.id) !== 'exclusive') continue;
    const proposed = advance(accepted, { type: 'romance', person: friend.id, action: 'propose' }).life;
    if (proposed && romanceFor(proposed, friend.id)?.status === 'engaged') {
      expectationsReady = true;
      break;
    }
  }
  assert.ok(expectationsReady, 'Could not prepare a deterministic agreement and wedding');
  await page.evaluate(saveSlot, { id: slot, entry: { ...datedFile, payload: JSON.stringify(datedFixture) } });
  await page.reload();
  await click('Age Up');
  await page.locator('.profile-identity p').filter({ hasText: 'Age 26 ·' }).waitFor();
  assert.equal((await read()).pending, 'social-expectations');
  await dialog('Relationship Expectations').getByText(/an exclusive relationship/).waitFor();
  await page.reload();
  await click('Agree Together');
  await dialog('Relationship Expectations').waitFor({ state: 'hidden' });
  assert.equal(agreementFor(await read(), friend.id), 'exclusive');
  await acknowledgeEvents(page, true, 'An Agreement');
  await dialog('An Agreement').waitFor();
  await acknowledgeEvents(page);
  await click('Family');
  for (const parent of life.family) await section('Parents').getByRole('button', { name: parent.name, exact: true }).waitFor();
  await section('Love Life').getByRole('button', { name: friend.name, exact: true }).waitFor();
  assert.equal(await section('Family').getByRole('button', { name: friend.name, exact: true }).count(), 0);
  await click('Open Love Life');
  await click(friend.name);
  if ((await read()).social.romances.find(({ person }) => person === friend.id).status === 'committed') {
    await click('Propose Marriage');
    await dialog('Engaged').waitFor();
    await acknowledgeEvents(page);
  }
  await click('Civil Ceremony');
  await dialog('Wedding Day').waitFor();
  await acknowledgeEvents(page);
  await click(friend.name);
  await dialog('Character Profile').getByRole('heading', { name: 'Relationship Milestones' }).waitFor();
  await dialog('Character Profile').getByText('Marriage', { exact: true }).waitFor();
  await dialog('Character Profile').getByText('Last contact attempt', { exact: true }).waitFor();
  await dialog('Character Profile').getByText('Last successful interaction', { exact: true }).waitFor();
  await dialog('Character Profile').getByRole('heading', { name: 'Shared history' }).waitFor();
  await click('Close Character Profile');
  assert.equal(await button('Discuss Adoption').count(), 0);
  assert.equal(await button('Discuss Family Planning').count(), 0);
  assert.equal(await button('Have Dinner Together').getByText(/\$/).count(), 0);
  const beforeDinner = await read();
  const partner = beforeDinner.communityFriends.find(({ id }) => id === friend.id);
  const quote = partnerDatePrice(beforeDinner, partner, 'dinner', 'premium');
  await click('Have Dinner Together');
  const dinner = dialog('Have Dinner Together');
  const fineDining = dinner.getByRole('button', { name: 'Fine Dining', exact: true });
  await fineDining.getByText(money(quote), { exact: true }).waitFor();
  await fineDining.click();
  await dinner.getByText(/fine dining/).waitFor();
  await dinner.getByRole('progressbar', { name: 'Dinner Enjoyment', exact: true }).waitFor();
  await acknowledgeEvents(page);
  assert.equal((await read()).character.bank, beforeDinner.character.bank - quote);

  const beforeGift = await read();
  await click('Give a Gift');
  const giftDialog = dialog('Give a Gift');
  await giftDialog.getByRole('img', { name: `Portrait of ${friend.name}` }).waitFor();
  const picker = giftDialog.getByRole('combobox', { name: 'Choose a gift' });
  await picker.waitFor();
  const shown = await picker.locator('option').evaluateAll((options) => options.map((option) => option.value));
  assert.equal(shown.length, 7);
  await click('Cancel');
  await giftDialog.waitFor({ state: 'hidden' });
  assert.deepEqual(await read(), beforeGift);
  await click('Give a Gift');
  await picker.waitFor();
  const refreshed = await picker.locator('option').evaluateAll((options) => options.map((option) => option.value));
  assert.equal(refreshed.length, 7);
  assert.ok(refreshed.every((id) => !shown.includes(id)));
  const selectedGift = giftById.get(refreshed[1]);
  const selectedPrice = giftPrice(beforeGift, partner, selectedGift);
  await picker.selectOption(selectedGift.id);
  assert.equal(await picker.locator('option:checked').textContent(), `${selectedGift.name} · ${money(selectedPrice)}`);
  await giftDialog.locator('.gift-price').getByText(money(selectedPrice), { exact: true }).waitFor();
  if (process.env.MORTAL_CAPTURE_GIFTS) await page.screenshot({ path: '.expo/web-qa/gift-picker.png' });
  await click('Give Gift');
  const given = dialog('Gift Given');
  const appreciation = given.getByRole('progressbar', { name: 'Appreciation', exact: true });
  const giftScore = Number(await appreciation.getAttribute('value'));
  await page.reload();
  assert.equal(Number(await appreciation.getAttribute('value')), giftScore);
  assert.equal((await read()).character.bank, beforeGift.character.bank - selectedPrice);
  await acknowledgeEvents(page);

  await click('Watch a Movie');
  const movie = dialog('Watch a Movie');
  const beforeMovie = await read();
  const [firstMovie] = cinemaRotation(beforeMovie, 0, friend.id);
  const [nextMovie] = cinemaRotation(beforeMovie, 1, friend.id);
  await movie.getByRole('button', { name: firstMovie.title, exact: true }).waitFor();
  await click('Close Watch a Movie');
  await click('Watch a Movie');
  await movie.getByRole('button', { name: nextMovie.title, exact: true }).click();
  const enjoyment = Number(await movie.getByRole('progressbar', { name: 'Movie Enjoyment' }).getAttribute('value'));
  assert.ok(enjoyment >= 4 && enjoyment < 100);
  assert.equal((await read()).character.bank, beforeMovie.character.bank - partnerDatePrice(beforeMovie,
    beforeMovie.communityFriends.find(({ id }) => id === friend.id), 'movie', undefined, nextMovie.id));
  await acknowledgeEvents(page);
  await click('Back to Relationships');
  const parent = life.family[0];
  await click(parent.name);
  await click('Give a Gift');
  await giftDialog.getByRole('img', { name: `Portrait of ${parent.name}` }).waitFor();
  await click('Cancel');
  await click('Back to Relationships');
  await click('Close Relationships');
  await click('Activities');
  await click('Adoption');
  await click(adoptionCandidates(await read())[0].person.name);
  await click('Adopt');
  await dialog('Adoption Day').waitFor();
  await acknowledgeEvents(page);
  const adoptionAge = (await read()).character.age;
  await click('Back to Activities');
  await click('Close Activities');
  await click('Age Up');
  await heading(`Age ${adoptionAge + 1}`).waitFor();
  await acknowledgeEvents(page, true);
  const child = (await read()).social.people.find(({ role }) => role === 'Child');
  await click('Family');
  const spouseRole = { woman: 'Wife', man: 'Husband', nonbinary: 'Spouse' }[friend.gender];
  const spouseRow = section('Family').getByRole('button', { name: friend.name, exact: true });
  await spouseRow.getByText(spouseRole, { exact: true }).waitFor();
  const spouseMeter = spouseRow.getByRole('progressbar', { name: 'Relationship' });
  const current = await read();
  assert.equal(Number(await spouseMeter.getAttribute('value')), relationshipSatisfaction(current, current.communityFriends.find(({ id }) => id === friend.id)));
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill(child.name);
  assert.equal(await spouseRow.count(), 0);
  await page.getByRole('searchbox', { name: 'Search contacts' }).fill('');
  await page.getByRole('combobox', { name: 'Sort contacts' }).selectOption('name');
  await spouseRow.waitFor();
  await section('Family').getByRole('button', { name: child.name, exact: true }).waitFor();
  assert.equal(await section('Love Life').getByRole('button', { name: friend.name, exact: true }).count(), 0);
  assert.equal(await button('Family Tree').count(), 0);
  const relationshipOrder = await page.locator('.relationship-list').evaluate((list) => [...list.children].map((entry) => entry.className));
  assert.deepEqual(relationshipOrder, ['relationship-directory', 'relationship-all']);
  if (process.env.MORTAL_CAPTURE_RELATIONSHIPS) await page.screenshot({ path: '.expo/web-qa/relationships.png' });
  await click('Open my profile');
  await heading('My Profile').waitFor();
  await click('Family Tree');
  await heading('Children').waitFor();
  await click(child.name);
  await click('Read Together');
  await dialog('Read Together').getByRole('progressbar', { name: 'Trust' }).waitFor();
  await acknowledgeEvents(page);
  await click('Read Together');
  await dialog('Read Together').waitFor();
  await acknowledgeEvents(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await click(child.name);
  await dialog('Character Profile').getByText('Personality', { exact: true }).waitFor();
  await dialog('Character Profile').getByText('Parents', { exact: true }).waitFor();
  await click('Close Character Profile');
  await click('Back to Family Tree');
  await click('Back to My Profile');
  await click('Close My Profile');
  await click('Family');
  await click(friend.name);
  await click('Divorce');
  await dialog('Divorce').waitFor();
  await acknowledgeEvents(page);
  await click('Back to Relationships');
  await heading('Former Relationships').waitFor();
  const saved = await read();
  assert.equal(saved.social.romances.find(({ person }) => person === friend.id).status, 'divorced');
  assert.deepEqual(saved.social.parents[child.id], ['self', friend.id]);
  assert.equal(saved.communityFriends.filter(({ id }) => id === friend.id).length, 1);
  assert.equal(saved.character.bank, saved.transactions.reduce((sum, { amount }) => sum + amount, 0));
  await click(friend.name);
  assert.equal(await heading('Love Life').count(), 0);
  await click('Hook Up');
  const contactInvitation = dialog('Hook Up');
  await contactInvitation.getByText(new RegExp(friend.name)).last().waitFor();
  assert.equal((await read()).social.pendingPerson, friend.id);
  await page.reload();
  await contactInvitation.waitFor();
  await click('Not Now');
  await contactInvitation.waitFor({ state: 'hidden' });
  assert.ok((await read()).communityFriends.some(({ id }) => id === friend.id));
  await click('Flirt');
  await dialog('Flirt').waitFor();
  await acknowledgeEvents(page);
  assert.equal(romanceFor(await read(), friend.id)?.status, 'divorced');
  assert.ok(await button('Flirt').isDisabled());
  await click('Back to Relationships');

  await click('Close Relationships');
  await page.setViewportSize({ width: 320, height: 740 });
  await click('Activities');
  const activities = page.getByRole('navigation', { name: 'Activities menu' });
  await activities.getByRole('button', { name: 'Love', exact: true }).waitFor();
  assert.deepEqual(await activities.locator('.play-row-main > strong').allTextContents(),
    ['Accessories', 'Adoption', 'Doctor', 'Fertility', 'Identity', 'Love', 'Mind & Body', 'Nightlife', 'Plastic Surgery', 'Salon & Spa']);
  assert.equal(await page.locator('.play-group h2').count(), 0);
  await openPlayPage(page, slot, 'mind-body');
  await heading('Mind & Body').waitFor();
  assert.deepEqual(await page.getByRole('navigation', { name: 'Mind & Body menu' }).locator('.play-row-main > strong').allTextContents(),
    ['Walk', 'Meditate', 'Library', 'Gym']);
  await openPlayPage(page, slot, 'wellbeing-routines');
  await heading('Wellbeing & Routines').waitFor();
  for (const label of ['Take a Walk', 'Rest', 'Physical Fitness', 'Nutrition', 'Meditate']) await button(label).waitFor();
  assert.deepEqual(await page.locator('.play-group h2').allTextContents(), ['Physical Health', 'Mental Wellbeing', 'Recreation', 'Lifestyle Management']);
  await openPlayPage(page, slot, 'activities');
  await click('Love');
  await heading('Love').waitFor();
  assert.deepEqual(await page.locator('.play-group h2').allTextContents(), ['Discover', 'Casual Encounters', 'Your Love Life']);
  for (const label of ['Find a Date', 'Dating App', 'LGBTQ+ Dating', 'Hook Up', 'Threesome']) {
    await button(label).waitFor();
  }
  for (const label of ['Spotlight Dating', 'Casual Date', 'Matchmaking']) assert.equal(await button(label).count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await button('Dating Profile').count(), 0);
  await prepareSearch('app', { age: '25-34', netWorth: '1000-4999' });
  await click('Dating App');
  assert.equal(await appDialog.getByRole('combobox', { name: 'Preferred Age' }).inputValue(), 'any');
  assert.equal(await appDialog.getByRole('combobox', { name: 'Preferred Net Worth' }).inputValue(), 'any');
  await appDialog.getByRole('combobox', { name: 'Preferred Age' }).selectOption('25-34');
  await appDialog.getByRole('combobox', { name: 'Preferred Net Worth' }).selectOption('1000-4999');
  const formBounds = await appDialog.boundingBox();
  assert.ok(formBounds && formBounds.width < 320 && formBounds.height < 500);
  if (process.env.MORTAL_CAPTURE_DATING) await page.screenshot({ path: '.expo/web-qa/dating-filters.png' });
  await click('Find a Profile');
  const match = dialog('Dating Profile');
  await match.waitFor();
  const matchedLife = await read();
  const selected = pendingDatingProfile(matchedLife);
  const date = selected.person;
  assert.ok(!matchedLife.social.people.some(({ id }) => id === date.id));
  assert.ok(date.age >= 25 && date.age <= 34);
  const worth = candidateNetWorth(selected);
  assert.ok(worth >= 100000 && worth <= 499999);
  await page.reload();
  const datePortrait = match.getByRole('img', { name: `Portrait of ${date.name}` });
  await assertPortrait(datePortrait, date);
  await match.getByText(`Age ${date.age} · ${genderLabels[date.gender]} · ${date.occupation}`, { exact: true }).waitFor();
  await match.getByText(money(worth), { exact: true }).waitFor();
  if (process.env.MORTAL_CAPTURE_DATING) await page.screenshot({ path: '.expo/web-qa/dating-discovery.png' });
  await becomePartners(date);

  async function ageUp() {
    const nextAge = (await read()).character.age + 1;
    // A second Age Up within 350 ms of the last save is ignored.
    await page.waitForTimeout(350);
    await click('Age Up');
    await page.locator('.profile-identity p').filter({ hasText: `Age ${nextAge} ·` }).waitFor();
    return read();
  }

  async function keepDatingCasual() {
    await acknowledgeEvents(page);
    const expectations = page.locator('dialog[data-life-event="decision-social-expectations"][open]');
    if (await expectations.isVisible()) {
      await expectations.getByRole('button', { name: 'Decline for Now' }).click();
      await expectations.waitFor({ state: 'hidden' });
    }
    await acknowledgeEvents(page, true);
  }

  await ageUp();
  await keepDatingCasual();
  assert.equal(romanceFor(await read(), date.id)?.status, 'dating');
  await click('Activities');
  await click('Love');
  await prepareSearch('lgbtq', { age: '35-44', netWorth: 'under-250' });
  await click('LGBTQ+ Dating');
  const pride = dialog('LGBTQ+ Dating');
  await pride.getByRole('combobox', { name: 'Preferred Age' }).selectOption('35-44');
  await pride.getByRole('combobox', { name: 'Preferred Net Worth' }).selectOption('under-250');
  await click('Find a Profile');
  await match.waitFor();
  const prideLife = await read();
  const prideMatch = pendingDatingProfile(prideLife);
  assert.ok(prideMatch.person.age >= 35 && prideMatch.person.age <= 44);
  assert.ok(candidateNetWorth(prideMatch) < 25000);
  await becomePartners(prideMatch.person);
  await click('Family');
  await click('Open Love Life');
  await heading('Current Partners').waitFor();
  const { social } = await read();
  const partners = social.romances.filter(({ status }) => status === 'dating').map(({ person }) => social.people.find(({ id }) => id === person));
  assert.equal(partners.length, 2);
  await click(partners[0].name);
  await click('Make Love');
  await dialog('Make Love').waitFor();
  await click('Not Now');
  await dialog('Make Love').waitFor({ state: 'hidden' });
  await click('Back to Relationships');
  await click('Close Relationships');
  await click('Activities');
  await click('Love');
  await click('Threesome');
  await heading('Choose First Guest').waitFor();
  await click(partners[0].name);
  await heading('Choose Second Guest').waitFor();
  await click(partners[1].name);
  const group = dialog('Threesome');
  await group.waitFor();
  await page.reload();
  const invitation = group.locator('.event-story');
  await invitation.waitFor();
  const groupStory = await invitation.textContent();
  for (const person of partners) assert.ok(groupStory.includes(person.name));
  assert.equal((await read()).social.pendingGuest, partners[1].id);
  await click('Ask Both');
  await dialog('Choose Protection').getByRole('button', { name: /^Use Barrier Protection/ }).click();
  const groupResult = dialog('Just the Three of Us');
  await groupResult.or(dialog('Invitation Declined')).or(dialog('Protection Choice Declined')).waitFor();
  if (await groupResult.isVisible()) assert.equal(await groupResult.getByRole('progressbar').count(), 3);
  await acknowledgeEvents(page);
  assert.equal((await read()).social.pendingGuest, undefined);
  await click('Back to Love');
  await click('Back to Activities');
  await click('Close Activities');

  const grown = await ageUp();
  assert.notEqual(grown.pending, 'social-affair');
  assert.ok(partners.every(({ id }) => grown.social.relationships[id].agreement === 'casual'));
  await keepDatingCasual();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await heading('Life Journal').waitFor();
  const casualPartners = (await read()).social.romances;
  assert.equal(casualPartners.filter(({ ended, status }) => ended === null && ['dating', 'engaged', 'committed'].includes(status)).length, 2);
  await click('Activities');
  await click('Love');
  await click('Hook Up');
  const hookup = dialog('Hook Up');
  await hookup.waitFor();
  const hookupLife = await read();
  const matchId = hookupLife.social.pendingPerson;
  const guest = hookupLife.social.people.find(({ id }) => id === matchId);
  await assertPortrait(hookup.getByRole('img', { name: `Portrait of ${guest.name}` }), guest);
  await hookup.getByText(`Age ${guest.age} · ${guest.occupation}`, { exact: true }).waitFor();
  const looks = hookup.getByRole('progressbar', { name: 'Looks', exact: true });
  const looksValue = await looks.getAttribute('value');
  assert.ok(Number(looksValue) >= 0 && Number(looksValue) <= 100);
  if (process.env.MORTAL_CAPTURE_DATING) await page.screenshot({ path: '.expo/web-qa/hookup-profile.png' });
  await page.reload();
  await looks.waitFor();
  assert.equal(await looks.getAttribute('value'), looksValue);
  await click('Spend the Night');
  const protection = dialog('Choose Protection');
  const barrier = protection.getByRole('button', { name: /^Use Barrier Protection/ });
  await barrier.waitFor();
  await page.reload();
  await barrier.waitFor();
  assert.equal((await read()).social.pendingPerson, matchId);
  if (process.env.MORTAL_CAPTURE_DATING) await page.screenshot({ path: '.expo/web-qa/encounter-protection.png' });
  await barrier.click();
  const night = dialog('A Night Together');
  const ownEnjoyment = night.getByRole('progressbar', { name: 'Your Enjoyment', exact: true });
  await ownEnjoyment.waitFor();
  const value = await ownEnjoyment.getAttribute('value');
  assert.equal(await night.getByRole('progressbar').count(), 2);
  await page.reload();
  await ownEnjoyment.waitFor();
  assert.equal(await ownEnjoyment.getAttribute('value'), value);
  const popupBounds = await night.boundingBox();
  assert.ok(popupBounds && popupBounds.width < 390 && popupBounds.height < 500);
  if (process.env.MORTAL_CAPTURE_EVENT_DIALOGS) await page.screenshot({ path: '.expo/web-qa/enjoyment-dialog.png' });
  await acknowledgeEvents(page, false, 'After the Encounter');
  const followup = dialog('After the Encounter');
  await followup.getByRole('img', { name: `Portrait of ${guest.name}` }).waitFor();
  await page.reload();
  for (const label of ['Stay in Touch', 'Remain Acquaintances', 'Express Romantic Interest', 'End Communication']) {
    await followup.getByRole('button', { name: label, exact: true }).waitFor();
  }
  await acknowledgeEvents(page);
  assert.ok((await read()).social.people.some(({ id }) => id === matchId));
  assert.deepEqual((await read()).social.romances, casualPartners);
  for (let search = 0; search < 4; search++) {
    await click('Hook Up');
    await dialog('Hook Up').waitFor();
    const skipped = (await read()).social.pendingPerson;
    await click('Pass');
    await dialog('Hook Up').waitFor({ state: 'hidden' });
    assert.ok(!(await read()).social.people.some(({ id }) => id === skipped));
  }
  assert.ok(await button('Hook Up').isDisabled());
  await click('Back to Activities');
  await click('Close Activities');

  const file = await page.evaluate(saveSlot, { id: slot });
  const breach = JSON.parse(file.payload);
  const listener = breach.social.people.find(({ id }) => id === partners[0].id);
  Object.assign(listener.bond, { affection: 88, trust: 82, compatibility: 88, respect: 78, familiarity: 84, resentment: 0 });
  setAgreement(breach, listener.id, 'exclusive');
  boundaryEvidence(breach, [matchId], 'intimacy');
  let verified = false;
  for (let index = 0; index < 60; index++, breach.seed++) {
    if (advance(breach, { type: 'age' }).life?.pending === 'social-affair') {
      verified = true;
      break;
    }
  }
  assert.ok(verified);
  await page.evaluate(saveSlot, { id: slot, entry: { ...file, payload: JSON.stringify(breach) } });
  await page.reload();
  await heading('Life Journal').waitFor();
  const discovered = await ageUp();
  assert.equal(discovered.social.pendingPerson, listener.id);
  const caught = dialog('Caught Dating');
  await caught.waitFor();
  await page.reload();
  await caught.getByText(/crossed the exclusive agreement/).waitFor();
  await click('Offer Time Apart');
  await caught.waitFor({ state: 'hidden' });
  const repaired = await read();
  assert.equal(repaired.social.pendingPerson, null);
  assert.equal(relationshipState(repaired, listener.id).apartUntil, repaired.year + 1);
  assert.ok(repaired.notices.some(({ title }) => title === 'Time Apart'));
  await acknowledgeEvents(page);

  const remoteFile = await page.evaluate(saveSlot, { id: slot });
  const remoteFixture = decodeLife(remoteFile.payload);
  const distant = remoteFixture.social.people.find(({ id }) => id === partners[1].id);
  distant.city = cities.find((city) => city !== remoteFixture.character.city);
  await page.evaluate(saveSlot, { id: slot, entry: { ...remoteFile, payload: JSON.stringify(remoteFixture) } });
  await page.reload();
  await click('Family');
  await click(distant.name);
  const communication = section('Relationship & Communication');
  await communication.getByRole('button', { name: 'Plan a Visit', exact: true }).waitFor();
  await communication.getByRole('button', { name: 'Send a Message', exact: true }).waitFor();
  assert.equal(await button('Video Call').count(), 0);
  await click('Have a Conversation');
  const conversation = dialog('Have a Conversation');
  await conversation.getByRole('button', { name: 'Phone Call', exact: true }).waitFor();
  await conversation.getByRole('button', { name: 'Video Call', exact: true }).click();
  await page.getByRole('dialog', { name: /^(Making Time|A Difficult Conversation)$/ }).getByText(/video called/).waitFor();
  await acknowledgeEvents(page);
  assert.ok((await read()).usedActions.includes(`care:${distant.id}:video`));

  const custodyFile = await page.evaluate(saveSlot, { id: slot });
  const custodyFixture = decodeLife(custodyFile.payload);
  const custodyChild = makeNpc(custodyFixture, 'npc-browser-custody-child', 2, 'Child', 'Morgan Brooks');
  custodyChild.city = distant.city;
  custodyFixture.social.people.push(custodyChild);
  ensureNpc(custodyFixture, custodyChild);
  custodyFixture.social.parents[custodyChild.id] = ['self', distant.id];
  custodyFixture.social.children[custodyChild.id] = { year: custodyFixture.year - custodyChild.age, adopted: false, wellbeing: 75,
    learning: 50, confidence: 50, supportEnded: false };
  custodyFixture.social.custody = { ...custodyFixture.social.custody,
    [custodyChild.id]: { other: distant.id, residence: 'other', since: custodyFixture.year } };
  const cost = visitFee(custodyFixture, custodyChild);
  if (custodyFixture.character.bank < cost) postTransaction(custodyFixture, 'Travel savings', cost, 'other');
  for (let attempt = 0; attempt < 100 && npcRandom(custodyFixture, `household:${distant.id}:custody-visit`, custodyFixture.year).next() >= .1; attempt++) {
    custodyFixture.seed++;
  }
  await page.evaluate(saveSlot, { id: slot, entry: { ...custodyFile, payload: JSON.stringify(custodyFixture) } });
  await page.reload();
  const coParenting = section(`Co-parenting · ${custodyChild.name}`);
  await coParenting.getByRole('button', { name: 'Manage Options', exact: true }).click();
  assert.ok(await coParenting.getByRole('button', { name: 'Shared care', exact: true }).isDisabled());
  await coParenting.getByRole('button', { name: `Visit ${custodyChild.name}`, exact: true }).click();
  await dialog('A Visit With Family').waitFor();
  const visited = await read();
  assert.equal(visited.character.bank, custodyFixture.character.bank - cost);
  assert.equal(visited.social.relationships[custodyChild.id].visit.city, distant.city);
  assert.deepEqual(visited.social.parents[custodyChild.id], ['self', distant.id]);
  assert.equal(visited.social.custody[custodyChild.id].residence, 'other');
  await acknowledgeEvents(page);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log('Social smoke passed at 320px and 390px: gifts, outings, relationships, encounters, and cross-city custody visits after reload.');
} finally {
  await browser.close();
}
