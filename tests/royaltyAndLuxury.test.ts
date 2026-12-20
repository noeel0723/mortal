import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { residenceLocation } from '../src/data/geography.ts';
import { activeFwbFor, activeFwbList } from '../src/engine/adultLife.ts';
import { playerAssetPrestige } from '../src/engine/assetPrestige.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { activeLuxuryAssets, advanceLuxury, luxuryFleetValue } from '../src/engine/luxury.ts';
import { evaluateLifeRibbon } from '../src/engine/ribbons.ts';
import { activeRoyalty, advanceRoyalty, canAscendThrone, royalDisplayTitle } from '../src/engine/royalty.ts';
import { advance } from '../src/engine/simulation.ts';
import { estate } from '../src/engine/wealth.ts';
import { newWorld } from '../src/engine/world.ts';
import { eventPopup } from '../src/eventView.ts';
import type { Action, Life } from '../src/engine/types.ts';

function richAdult(seed: number, age = 28): Life {
  const life = createLife(seed);
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true);
  Object.assign(life.character.attributes, {
    health: 92,
    happiness: 80,
    looks: 88,
    smarts: 84,
    discipline: 80,
    stress: 20,
  });
  postTransaction(life, 'Trust fund', 2_000_000_000, 'other');
  return life;
}

function act(life: Life, action: Action): Life {
  const res = advance(life, action);
  assert.ok(res.life, res.error ?? `Action ${action.type} failed`);
  return res.life;
}

function clearNotices(life: Life): Life {
  let cur = life;
  while (cur.notices.length) {
    cur = act(cur, { type: 'acknowledge-event', entry: cur.notices[0]!.entry });
  }
  return cur;
}

test('Luxury Lifestyle: buy Yacht & Jet, boost Prestige & Net Worth, host VIP Yacht Party, fly Jet Getaway with FWB, and pass strict codec', () => {
  let life = richAdult(410, 28);
  const prestigeBefore = playerAssetPrestige(life).bonusPoints;

  // Buy Yacht & Private Jet
  life = clearNotices(act(life, { type: 'luxury-buy', catalogId: 'yacht-mediterranean' }));
  life = clearNotices(act(life, { type: 'luxury-buy', catalogId: 'jet-light-business' }));
  assert.equal(activeLuxuryAssets(life, 'yacht').length, 1);
  assert.equal(activeLuxuryAssets(life, 'jet').length, 1);
  assert.ok(luxuryFleetValue(life) > 0);
  assert.ok(estate(life).vehicles >= luxuryFleetValue(life), 'Fleet value should be reflected in estate');
  assert.ok(playerAssetPrestige(life).bonusPoints > prestigeBefore, 'Luxury fleet should boost Asset Prestige');

  // Create FWB and invite to Yacht Deck Party & Private Jet Getaway
  life = clearNotices(act(life, { type: 'fwb-search', rule: 'no-strings' }));
  const fwb = activeFwbList(life)[0]!;
  const encBefore = fwb.encounters;

  life = clearNotices(act(life, { type: 'luxury-party', theme: 'yacht-deck', audience: 'fwb-vip' }));
  assert.equal(life.luxury?.partiesHosted, 1);
  assert.equal(activeFwbFor(life, fwb.person)!.encounters, encBefore + 1);

  life = clearNotices(act(life, { type: 'luxury-jet-trip', destination: 'monaco', companionId: fwb.person }));
  assert.equal(life.luxury?.jetTripsTaken, 1);
  assert.equal(activeFwbFor(life, fwb.person)!.encounters, encBefore + 2);

  // Annual upkeep wear + refurbish + sell
  life.year += 1;
  life.character.age += 1;
  life.world = newWorld(life.seed, life.year, true);
  advanceLuxury(life);
  const yacht = activeLuxuryAssets(life, 'yacht')[0]!;
  assert.ok(yacht.condition < 100);
  life = clearNotices(act(life, { type: 'luxury-maintain', id: yacht.id }));
  assert.ok(activeLuxuryAssets(life, 'yacht')[0]!.condition > yacht.condition);

  const bankBeforeSell = life.character.bank;
  life = clearNotices(act(life, { type: 'luxury-sell', id: yacht.id }));
  assert.equal(activeLuxuryAssets(life, 'yacht').length, 0);
  assert.ok(life.character.bank > bankBeforeSell);
  assert.ok(decodeLife(JSON.stringify(life)));

  // Tampered luxury state must fail codec
  const tampered = JSON.parse(JSON.stringify(life)) as Life;
  tampered.luxury!.partiesHosted = -5;
  assert.throws(() => decodeLife(JSON.stringify(tampered)), /invalid luxury lifestyle data/i);
});

test('Royalty & Aristocracy: birthright, localized titles, duties, decrees, coronation, dilemmas, abdication, gala marriage, and Royal Ribbon', () => {
  // 1. Born as Indonesian Crown Prince (Putra Mahkota of Keraton Nusantara)
  const birth = createLife(512, {
    firstName: 'Bagas',
    lastName: 'Kusuma',
    gender: 'man',
    country: 'Indonesia',
    ...residenceLocation('Jakarta'),
    background: 'affluent',
    birthYear: 2000,
    talent: null,
    royalty: 'prince',
  });
  assert.equal(activeRoyalty(birth)?.houseName, 'Keraton Nusantara');
  assert.equal(royalDisplayTitle(birth), 'Putra Mahkota');
  assert.ok(decodeLife(JSON.stringify(birth)));

  // Age to 30 and perform royal duties, decree, banquet, ascend to Sultan!
  let life = birth;
  life.character.age = 30;
  life.year = life.character.birthYear + 30;
  life.family.forEach((p) => { p.age += 30; });
  life.world = newWorld(life.seed, life.year, true, 'id');
  postTransaction(life, 'Royal trust', 25_000_000, 'other');

  life = clearNotices(act(life, { type: 'royalty-service' }));
  life = clearNotices(act(life, { type: 'royalty-decree', decree: 'national-holiday' }));
  life = clearNotices(act(life, { type: 'royalty-banquet' }));
  assert.ok(canAscendThrone(life));

  life = clearNotices(act(life, { type: 'royalty-ascend' }));
  assert.equal(activeRoyalty(life)?.rank, 'monarch');
  assert.equal(royalDisplayTitle(life), 'Sultan');

  // Annual royal stipend paid automatically
  const bankBeforeStipend = life.character.bank;
  const expectedStipend = activeRoyalty(life)!.stipendAnnual;
  life.year += 1;
  life.character.age += 1;
  life.world = newWorld(life.seed, life.year, true, 'id');
  advanceRoyalty(life);
  assert.equal(life.character.bank, bankBeforeStipend + expectedStipend);

  // Interactive royal dilemma popup
  life.notices.unshift({
    entry: life.journal.length - 1,
    title: 'Anti-Monarchy Protest',
    details: { kind: 'royal-dilemma', dilemma: 'public-protest' },
  });
  const popup = eventPopup(life);
  assert.equal(popup?.presentation, 'decision');
  assert.equal(popup?.actions.length, 3);
  assert.ok(decodeLife(JSON.stringify(life)));
  life = clearNotices(act(life, popup!.actions[1]!.action));

  // Royal Ribbon check
  const endedCopy = JSON.parse(JSON.stringify(life)) as Life;
  endedCopy.character.causeOfDeath = 'Old age';
  assert.equal(evaluateLifeRibbon(endedCopy).id, 'royal');

  // Abdicate cleanly
  life = clearNotices(act(life, { type: 'royalty-abdicate' }));
  assert.equal(activeRoyalty(life), null);
  assert.equal(life.royalty?.endReason, 'abdicated');
  assert.ok(decodeLife(JSON.stringify(life)));

  // 2. Commoner marries into Royalty via Royal Gala
  let marriedRoyal: Life | null = null;
  for (let seed = 600; seed < 640; seed += 1) {
    const candidate = clearNotices(act(richAdult(seed, 25), { type: 'royalty-gala' }));
    if (activeRoyalty(candidate)) {
      marriedRoyal = candidate;
      break;
    }
  }
  assert.ok(marriedRoyal, 'Expected commoner to marry into Royalty at a Royal Gala');
  assert.equal(activeRoyalty(marriedRoyal)?.origin, 'marriage');
  assert.ok(decodeLife(JSON.stringify(marriedRoyal)));

  // Tampered royalty must fail strict codec
  const tampered = JSON.parse(JSON.stringify(marriedRoyal)) as Life;
  tampered.royalty!.respect = 150;
  assert.throws(() => decodeLife(JSON.stringify(tampered)), /invalid royalty data/i);
});
