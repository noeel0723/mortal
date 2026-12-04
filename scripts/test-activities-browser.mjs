import assert from 'node:assert/strict';
import { createLife } from '../src/engine/create.ts';
import { defaultDatingProfile } from '../src/engine/dating.ts';
import { pendingDatingProfile } from '../src/engine/datingDiscovery.ts';
import { fertilityQuote } from '../src/engine/fertility.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { changeRomance } from '../src/engine/love.ts';
import { afterpartyVisible, nightlifePrice } from '../src/engine/nightlife.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { advance } from '../src/engine/simulation.ts';
import { acknowledgeEvents, openPlayPage, saveSlot, startBrowser, url } from './browserTestSupport.mjs';
import { lifeAt, seedLife } from './lib/lifespan-browser-fixtures.mjs';

const browser = await startBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const dialog = (name) => page.getByRole('dialog', { name, exact: true });
  const id = 'activities-directory';
  await page.goto(url);
  await button('New Life').waitFor();
  await seedLife(page, id, createLife(29));
  const saved = await page.evaluate(saveSlot, { id });
  await openPlayPage(page, id, 'journal');
  await heading('Life Journal').waitFor();

  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : 740 });
    await button('Activities').click();
    await heading('Activities').waitFor();
    const region = page.getByRole('region', { name: 'Activities', exact: true });
    const directory = region.getByRole('navigation', { name: 'Activities menu' });
    const doctor = directory.getByRole('button', { name: 'Doctor', exact: true });
    const love = directory.getByRole('button', { name: 'Love', exact: true });
    await love.getByText('Find love and meet new people', { exact: true }).waitFor();
    await doctor.getByText('Seek medical care.', { exact: true }).waitFor();
    assert.deepEqual(await region.locator('.play-row-main > strong').allTextContents(),
      ['Accessories', 'Adoption', 'Doctor', 'Fertility', 'Identity', 'Love', 'Mind & Body', 'Nightlife', 'Plastic Surgery', 'Salon & Spa']);
    assert.equal(await region.getByRole('heading').count(), 0);
    assert.equal(await love.locator('.emoji').count(), 1);
    assert.equal(await love.locator('.play-row-chevron').count(), 1);
    assert.equal(await love.getAttribute('aria-describedby'), await love.locator('.play-row-detail').getAttribute('id'));
    const layout = await love.evaluate(async (row) => {
      await document.fonts.ready;
      const description = row.querySelector('.play-row-detail');
      const region = row.closest('[data-play-page="activities"]');
      const details = getComputedStyle(description);
      return {
        fontLoaded: [...document.fonts].some((font) => font.family === 'DM Sans Variable' && font.status === 'loaded'),
        singleLine: description.getBoundingClientRect().height <= parseFloat(details.lineHeight) + 1,
        textFits: description.scrollWidth <= description.clientWidth + 1,
        fullWidth: Math.abs(row.clientWidth - region.clientWidth) <= 1,
        white: getComputedStyle(region).backgroundColor === 'rgb(255, 255, 255)',
        noOverflow: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    assert.ok(Object.values(layout).every(Boolean), JSON.stringify({ width, ...layout }));
    if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.locator('.mortal-frame').screenshot({ path: `.expo/web-qa/activities-${width}.png` });
    await button('Accessories').click();
    await heading('Accessories').waitFor();
    const accessories = page.getByRole('navigation', { name: 'Accessories menu' });
    assert.deepEqual(await accessories.locator('.play-row-main > strong').allTextContents(), ['Eyewear', 'Headwear', 'Outfit']);
    if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.locator('.mortal-frame').screenshot({ path: `.expo/web-qa/accessories-menu-${width}.png` });
    for (const [category, label, hidden] of [['Eyewear', 'Glasses', 'Hat'], ['Headwear', 'Hat', 'Glasses']]) {
      await button(category).click();
      await dialog(category).getByRole('combobox', { name: label, exact: true }).waitFor();
      assert.equal(await dialog(category).getByRole('combobox', { name: hidden, exact: true }).count(), 0);
      assert.ok(await dialog(category).evaluate((node) => node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().width <= innerWidth));
      if (process.env.MORTAL_CAPTURE_ACTIVITIES && width === 390) {
        await page.locator('.mortal-frame').screenshot({ path: `.expo/web-qa/accessories-${category.toLowerCase()}-390.png` });
      }
      await page.keyboard.press('Escape');
      assert.equal(await button(category).evaluate((item) => item === document.activeElement), true);
    }
    await button('Outfit').click();
    await heading('Outfit').waitFor();
    await button('Change Basic Outfit').waitFor();
    await button('Back to Accessories').click();
    await heading('Accessories').waitFor();
    await button('Back to Activities').click();
    await button('Nightlife').click();
    await heading('Nightlife').waitFor();
    const nightlife = page.getByRole('navigation', { name: 'Nightlife menu' });
    assert.deepEqual(await nightlife.locator('.play-row-main > strong').allTextContents(),
      ['Go to a Bar', 'Club Night', 'House Party', 'Late Night Hangout']);
    await button('Go to a Bar').click();
    const bar = dialog('Go to a Bar');
    await bar.getByRole('status').getByText('Available from age 18.').waitFor();
    assert.ok(await bar.getByRole('button', { name: 'Go Out' }).isDisabled());
    assert.ok(await bar.evaluate((node) => node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().width <= innerWidth));
    await page.keyboard.press('Escape');
    await button('Back to Activities').click();
    await doctor.click();
    await heading('Doctor').waitFor();
    assert.deepEqual(await page.locator('[data-play-page="doctor"] .play-row-main > strong').allTextContents(),
      ['Medical Doctor', 'Emergency Room', 'Optometrist', 'Psychiatrist']);
    await button('Back to Activities').click();
    await love.focus();
    await page.keyboard.press('Enter');
    await heading('Love').waitFor();
    for (const name of ['Find a Date', 'Dating App', 'Hook Up', 'Threesome']) {
      assert.ok(await button(name).isDisabled(), `${name} needs to remain age-restricted`);
    }
    assert.equal(await button('Dating Profile').count(), 0);
    await button('Back to Activities').click();
    await love.waitFor();
    await button('Close Activities').click();
    await heading('Life Journal').waitFor();
  }

  assert.deepEqual(await page.evaluate(saveSlot, { id }), saved);

  const adult = lifeAt(117, 28, 'man');
  adult.social.datingProfile = { ...defaultDatingProfile, goal: 'not-looking', gender: 'man', distance: 'distant' };
  const identityId = 'identity-directory';
  await seedLife(page, identityId, adult);
  await openPlayPage(page, identityId, 'activities');
  await button('Identity').click();
  await heading('Identity').waitFor();
  const identity = page.getByRole('navigation', { name: 'Identity menu' });
  assert.deepEqual(await identity.locator('.play-row-main > strong').allTextContents(), ['Gender', 'Name Change', 'Sexuality']);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: width === 1280 ? 900 : 740 });
    if (process.env.MORTAL_CAPTURE_ACTIVITIES && width === 390) {
      await page.locator('.mortal-frame').screenshot({ path: '.expo/web-qa/identity-390.png' });
    }
    await button('Sexuality').click();
    const preferences = dialog('Sexuality');
    await preferences.waitFor();
    for (const label of ['I’m straight', 'I’m bisexual', 'I’m gay']) {
      await preferences.getByRole('button', { name: label, exact: true }).waitFor();
    }
    assert.ok(await preferences.evaluate((node) => node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().width <= innerWidth));
    if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.locator('.mortal-frame').screenshot({ path: `.expo/web-qa/sexuality-${width}.png` });
    await page.keyboard.press('Escape');
    await preferences.waitFor({ state: 'hidden' });
  }
  await button('Gender').click();
  await dialog('Gender').getByRole('button', { name: 'Female', exact: true }).click();
  await button('Name Change').click();
  await dialog('Name Change').getByRole('textbox', { name: 'First name' }).fill('Avery');
  await dialog('Name Change').getByRole('textbox', { name: 'Last name' }).fill('Reyes');
  await button('Save Name').click();
  await page.getByRole('heading', { name: 'Avery Reyes' }).waitFor();
  await button('Sexuality').click();
  await dialog('Sexuality').getByRole('button', { name: 'I’m gay', exact: true }).click();
  await dialog('Sexuality').waitFor({ state: 'hidden' });
  await page.reload();
  await identity.getByText('Gay', { exact: true }).waitFor();
  await identity.getByText('Female', { exact: true }).waitFor();
  await button('Back to Activities').click();
  await button('Love').click();
  assert.equal(await button('Dating Profile').count(), 0);
  await openPlayPage(page, identityId, 'dating-profile');
  await heading('Love').waitFor();
  await button('Dating App').click();
  await dialog('Dating App').getByText('Women', { exact: true }).waitFor();
  await button('Find a Profile').click();
  await dialog('Dating Profile').waitFor();
  const updated = JSON.parse((await page.evaluate(saveSlot, { id: identityId })).payload);
  assert.equal(updated.character.genderIdentity, 'woman');
  assert.equal(updated.character.sexuality, 'gay');
  assert.equal(updated.social.datingProfile.goal, 'not-looking');
  assert.equal(pendingDatingProfile(updated)?.person.gender, 'woman');
  assert.deepEqual(updated.character.appearance, adult.character.appearance);

  const clinicLife = lifeAt(71, 30, 'man');
  clinicLife.character.attributes.health = 95;
  postTransaction(clinicLife, 'Clinic savings', 80000, 'other');
  const clinicId = 'clinic-directory';
  const readClinic = async () => JSON.parse((await page.evaluate(saveSlot, { id: clinicId })).payload);
  await seedLife(page, clinicId, clinicLife);
  await openPlayPage(page, clinicId, 'activities');
  assert.equal(await button('Fertility').locator('.emoji').textContent(), '🧬');
  await button('Fertility').click();
  const fertility = page.getByRole('navigation', { name: 'Fertility services' });
  assert.deepEqual(await fertility.locator('.play-row-main > strong').allTextContents(), ['Donate Sperm', 'IVF', 'Surrogate', 'Vasectomy']);
  await page.setViewportSize({ width: 390, height: 740 });
  if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.screenshot({ path: '.expo/web-qa/fertility-menu-390.png' });
  await button('IVF').click();
  assert.ok(await dialog('IVF').getByRole('button', { name: 'Confirm Appointment' }).isDisabled());
  await button('Close IVF').click();
  await button('Donate Sperm').click();
  await dialog('Donate Sperm').getByText('Clinic payment', { exact: true }).waitFor();
  await button('Confirm Appointment').click();
  await dialog('Donate Sperm').getByText(/accepted my donation/).waitFor();
  await acknowledgeEvents(page);
  const donated = await readClinic();
  assert.equal(donated.character.bank, clinicLife.character.bank + fertilityQuote(clinicLife, 'donate-sperm').fee);
  await button('Vasectomy').click();
  await button('Confirm Vasectomy').click();
  await dialog('Vasectomy').getByText(/completed the procedure/).waitFor();
  await acknowledgeEvents(page);
  await page.reload();
  assert.equal((await readClinic()).reproductive.self.vasectomyYear, clinicLife.year);
  await button('Donate Sperm').click();
  assert.ok(await dialog('Donate Sperm').getByRole('button', { name: 'Confirm Appointment' }).isDisabled());
  await button('Close Donate Sperm').click();
  await button('Back to Activities').click();
  await button('Plastic Surgery').click();
  const procedures = page.getByRole('navigation', { name: 'Plastic surgery procedures' });
  const procedureTitles = ['Botox', 'Eyelid Surgery', 'Face Lift', 'Gender Reassignment', 'Liposuction',
    'Nose Job', 'Penis Enlargement Surgery', 'Tummy Tuck'];
  assert.deepEqual(await procedures.locator('.play-row-main > strong').allTextContents(), procedureTitles);
  if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.screenshot({ path: '.expo/web-qa/surgery-menu-390.png' });
  await page.setViewportSize({ width: 320, height: 740 });
  for (const name of procedureTitles) {
    await button(name).click();
    const consultation = dialog(name);
    assert.equal(await consultation.getByRole('progressbar', { name: 'Reputation' }).count(), 3);
    assert.ok(await consultation.evaluate((node) => node.scrollWidth <= node.clientWidth && node.getBoundingClientRect().width <= innerWidth));
    await button(`Close ${name}`).click();
  }
  await page.setViewportSize({ width: 390, height: 740 });
  await button('Penis Enlargement Surgery').click();
  const enlargement = dialog('Penis Enlargement Surgery');
  await enlargement.getByRole('button', { name: 'Dr. Aoi Takahashi' }).click();
  if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.screenshot({ path: '.expo/web-qa/surgeon-dialog-390.png' });
  await button('Complete Consultation').click();
  await button('Confirm Procedure').waitFor();
  assert.equal((await readClinic()).personalCare.assessed.surgeon, 'specialist');
  await button('Confirm Procedure').click();
  const recovery = page.getByRole('dialog', { name: /^(Cosmetic Recovery|Surgery Complication)$/ });
  await recovery.waitFor();
  assert.equal((await readClinic()).personalCare.records.at(-1).procedure, 'enlargement');

  const nightId = 'activities-nightlife';
  const night = Array.from({ length: 12 }, (_, index) => lifeAt(180 + index, 26, 'man')).find((life) => {
    postTransaction(life, 'Savings', 25000, 'other');
    const outing = advance(life, { type: 'nightlife', outing: 'bar' });
    return outing.life && afterpartyVisible(outing.life);
  });
  assert.ok(night);
  const partner = makeNpc(night, 'npc-nightlife-browser-partner', 26, 'Acquaintance', undefined, { gender: 'woman' });
  partner.health = 90;
  night.social.people.push(partner);
  ensureNpc(night, partner).preferences = ['man'];
  changeRomance(night, partner.id, 'dating', 'We started dating.');
  await seedLife(page, nightId, night);
  await openPlayPage(page, nightId, 'nightlife');
  await heading('Nightlife').waitFor();
  assert.equal(await button('Afterparty').count(), 0);
  await button('Club Night').click();
  const club = dialog('Club Night');
  await club.getByRole('checkbox', { name: 'Open to flirting' }).check();
  assert.ok(await club.getByRole('checkbox', { name: 'Open to flirting' }).isChecked());
  assert.ok(await club.evaluate((node) => node.scrollWidth <= node.clientWidth));
  await page.keyboard.press('Escape');
  await button('Go to a Bar').click();
  await dialog('Go to a Bar').getByText('Cost', { exact: true }).waitFor();
  await button('Go Out').click();
  const barResult = dialog('Go to a Bar');
  await barResult.getByText('Bank balance', { exact: true }).waitFor();
  await barResult.getByRole('button', { name: 'Continue', exact: true }).click();
  const readNight = async () => JSON.parse((await page.evaluate(saveSlot, { id: nightId })).payload);
  assert.equal((await readNight()).character.bank, night.character.bank - nightlifePrice(night, 'bar'));
  const eligibleNight = await readNight();
  await button('Back to Activities').click();
  await button('Nightlife').click();
  await button('Afterparty').waitFor();
  await page.reload();
  await button('Afterparty').click();
  const afterparty = dialog('Afterparty');
  await afterparty.getByRole('combobox', { name: 'Company' }).selectOption(partner.id);
  if (process.env.MORTAL_CAPTURE_ACTIVITIES) await page.screenshot({ path: '.expo/web-qa/nightlife-afterparty-390.png' });
  await button('Go to the Afterparty').click();
  const invitation = page.locator('dialog[data-life-event="decision-social-make-love"][open]');
  await invitation.waitFor();
  const invitationText = (await readNight()).journal.at(-1).text;
  await invitation.getByText(invitationText, { exact: true }).waitFor();
  await invitation.getByRole('button', { name: 'Not Now' }).click();
  await acknowledgeEvents(page);
  assert.equal((await readNight()).social.pendingPerson, null);
  assert.equal((await readNight()).character.bank, night.character.bank - nightlifePrice(night, 'bar') - nightlifePrice(night, 'afterparty'));
  assert.equal(await button('Afterparty').count(), 0);
  await button('Back to Activities').click();
  await heading('Activities').waitFor();

  const expireId = 'activities-nightlife-expire';
  await seedLife(page, expireId, eligibleNight);
  await openPlayPage(page, expireId, 'activities');
  await button('Mind & Body').click();
  await button('Meditate').click();
  await dialog('Meditate').getByRole('button', { name: 'Meditate', exact: true }).click();
  await page.locator('dialog[data-life-event][open]').waitFor();
  await acknowledgeEvents(page);
  await button('Back to Activities').click();
  await button('Nightlife').click();
  await heading('Nightlife').waitFor();
  assert.equal(await button('Afterparty').count(), 0);

  const guestId = 'activities-nightlife-guest';
  const clubGuest = Array.from({ length: 16 }, (_, index) => lifeAt(200 + index, 26, 'man')).map((life) => {
    postTransaction(life, 'Savings', 25000, 'other');
    const result = advance(life, { type: 'nightlife', outing: 'club' }).life;
    return { life: result, guest: result?.social.people.find(({ id }) => id.startsWith('npc-nightlife-')) };
  }).find(({ guest }) => guest);
  assert.ok(clubGuest);
  await seedLife(page, guestId, clubGuest.life);
  await openPlayPage(page, guestId, 'relationships');
  await page.locator('dialog[data-life-event][open]').waitFor();
  await acknowledgeEvents(page);
  await button('Acquaintances').click();
  await button('Nightlife').click();
  await heading('Nightlife').waitFor();
  await button(clubGuest.life.character.city).click();
  await button(clubGuest.guest.name).waitFor();
  await button(clubGuest.guest.name).getByText(/Club Night/).waitFor();
  assert.equal(clubGuest.guest.friend, false);
  assert.deepEqual(errors, []);
  console.log('Activities, Identity, fertility appointments, surgery consultations and Nightlife passed.');
} finally {
  await browser.close();
}
