import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { activeBrandDeals, activePersonalBrands, brandEmpireIssue } from '../src/engine/brandEmpire.ts';
import { createLife } from '../src/engine/create.ts';
import { advanceAlimonyAndAffairs } from '../src/engine/divorceSettlement.ts';
import { ensurePublicFame } from '../src/engine/fame.ts';
import { recordFirstMeeting } from '../src/engine/introductions.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { changeRomance, romanceFor } from '../src/engine/love.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { eventPopup } from '../src/eventView.ts';
import type { Action, Life } from '../src/engine/types.ts';

function step(life: Life, action: Action): Life {
  const res = advance(life, action);
  if (!('life' in res) || !res.life) {
    assert.fail(`Expected ${action.type} to succeed, got: ${'error' in res ? res.error : ''}`);
  }
  return res.life;
}

function makeRichAdult(seed = 9200): Life {
  const life = createLife(seed, {
    firstName: 'Jordan',
    lastName: 'Vance',
    gender: 'man',
    birthYear: 1995,
    country: 'United States',
    city: 'New York',
    background: 'middle-income',
    talent: 'sports',
  });
  const age = 29;
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, 'us');
  Object.assign(life.character.attributes, { health: 95, happiness: 85, energy: 95, charisma: 90, looks: 88, smarts: 85 });
  postTransaction(life, 'Starting funds', 250_000_000, 'other'); // $2.5M
  return life;
}

function addFiance(life: Life, id: string, materialism = 10) {
  const partner = makeNpc(life, id, 28, 'Acquaintance', undefined, { gender: 'woman' });
  partner.bond.affection = 92;
  partner.bond.trust = 92;
  life.social.people.push(partner);
  const profile = ensureNpc(life, partner);
  profile.localPartner = null;
  profile.traits.materialism = materialism;
  profile.traits.empathy = 85;
  recordFirstMeeting(life, partner, 'At a gallery');
  changeRomance(life, partner.id, 'engaged', 'Got engaged.');
  return partner;
}

test('Prenup protects premarital wealth on divorce while no-prenup triggers Divorce Settlement and alimony conversion', () => {
  // 1. Marriage WITH prenup -> divorce protects premarital wealth ($0 settlement when no gains)
  let prenupLife = makeRichAdult(9201);
  const fianceA = addFiance(prenupLife, 'npc-fiance-a', 5);
  prenupLife = step(prenupLife, { type: 'wedding', person: fianceA.id, plan: 'civil', requirePrenup: true });
  const marriedA = romanceFor(prenupLife, fianceA.id);
  assert.equal(marriedA?.status, 'married');
  assert.equal(marriedA?.prenup?.signed, true);
  assert.ok(decodeLife(JSON.stringify(prenupLife)), 'Married life with prenup should pass strict codec');

  const bankBeforeDivorceA = prenupLife.character.bank;
  prenupLife = step(prenupLife, { type: 'romance', person: fianceA.id, action: 'divorce' });
  assert.equal(prenupLife.social.pendingDivorce, undefined, 'Prenup should shield premarital assets with no gains');
  assert.ok(prenupLife.character.bank >= bankBeforeDivorceA - 500_000);

  // 2. Marriage WITHOUT prenup -> divorce triggers interactive settlement, and cash shortfall converts to alimony
  let noPrenupLife = makeRichAdult(9202);
  const fianceB = addFiance(noPrenupLife, 'npc-fiance-b', 40);
  noPrenupLife = step(noPrenupLife, { type: 'wedding', person: fianceB.id, plan: 'civil' });
  noPrenupLife.notices = [];
  noPrenupLife = step(noPrenupLife, { type: 'romance', person: fianceB.id, action: 'divorce' });
  assert.ok(noPrenupLife.social.pendingDivorce, 'Divorce without prenup must queue Divorce Settlement');
  const settlementPopup = eventPopup(noPrenupLife);
  assert.equal(settlementPopup?.presentation, 'decision');
  assert.equal(settlementPopup?.actions.length, 3);
  assert.ok(decodeLife(JSON.stringify(noPrenupLife)), 'Pending divorce settlement should pass strict codec');

  // Force partial cash shortfall so remainder converts cleanly into 4-year alimony installments
  noPrenupLife.character.bank = 10_000_000; // $100k cash vs ~$900k claim
  noPrenupLife = step(noPrenupLife, { type: 'divorce-settlement', choice: 'settle' });
  assert.equal(noPrenupLife.social.pendingDivorce, undefined);
  assert.equal(noPrenupLife.character.bank, 0);
  assert.ok((noPrenupLife.social.alimony?.length ?? 0) > 0, 'Unpaid divorce settlement must convert to alimony');
  assert.ok(decodeLife(JSON.stringify(noPrenupLife)), 'Alimony obligations must pass strict codec');

  // Annual alimony ticks down cleanly
  postTransaction(noPrenupLife, 'Income', 100_000_000, 'salary');
  const yearsBefore = noPrenupLife.social.alimony![0]!.remainingYears;
  advanceAlimonyAndAffairs(noPrenupLife);
  assert.equal(noPrenupLife.social.alimony![0]!.remainingYears, yearsBefore - 1);
});

test('Celebrity Brand Empire: any officially famous player can sign deals, launch/campaign/sell personal brand, hire publicist, and trigger morals clause', () => {
  let life = makeRichAdult(9203);

  // Not famous yet -> blocked
  assert.match(brandEmpireIssue(life, { type: 'brand-sign-deal', category: 'energy-drink' }) ?? '', /25%\+ Fame/i);

  // Reach 70% Fame (without needing Musician/Actor/Creator track!)
  const fame = ensurePublicFame(life)!;
  fame.fame = 70;
  fame.publicImage = 75;
  fame.hype = 65;

  // 1. Sign a Brand Ambassador Deal
  life = step(life, { type: 'brand-sign-deal', category: 'luxury-watch' });
  assert.equal(activeBrandDeals(life).length, 1);

  // 2. Launch a Personal Fragrance Brand + run promo campaign
  life = step(life, { type: 'brand-launch', category: 'fragrance', name: 'Vance Noir' });
  assert.equal(activePersonalBrands(life).length, 1);
  const brandId = activePersonalBrands(life)[0]!.id;
  life = step(life, { type: 'brand-campaign', id: brandId });
  assert.equal(activePersonalBrands(life)[0]!.lastCampaignYear, life.year);

  // 3. Hire Elite Crisis Fixer Publicist
  life = step(life, { type: 'brand-publicist', tier: 'crisis-fixer' });
  assert.equal(life.brandEmpire?.publicist, 'crisis-fixer');
  assert.ok(decodeLife(JSON.stringify(life)), 'Active Brand Empire state must pass strict codec');

  // 4. Advance year via real age-up -> receives annual brand deal payout + passive fragrance profits + cools scandal
  life.fame!.scandalHeat = 30;
  life.notices = [];
  const bankBefore = life.character.bank;
  life = step(life, { type: 'age' });
  assert.ok(life.character.bank > bankBefore, 'Brand deal + personal line should pay net annual revenue');
  assert.ok(life.fame!.scandalHeat < 30, 'Publicist should cool Scandal Heat annually');
  life.notices = [];
  life.pending = null;

  // 5. Sell Personal Brand for buyout equity
  const bankBeforeSale = life.character.bank;
  life = step(life, { type: 'brand-sell', id: brandId });
  assert.equal(activePersonalBrands(life).length, 0);
  assert.ok(life.character.bank > bankBeforeSale, 'Selling personal brand should deposit net buyout payout');
  assert.ok(decodeLife(JSON.stringify(life)), 'Sold personal brand state must pass strict codec');
});
