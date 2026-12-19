import assert from 'node:assert/strict';
import { test } from 'node:test';
import { careerCard } from '../src/careerView.ts';
import { decodeLife } from '../src/database/codec.ts';
import {
  activeCompany,
  closedCompanies,
  ipoIssue,
  playerBusinessEquity,
  startupCostQuote,
} from '../src/engine/business.ts';
import { createLife } from '../src/engine/create.ts';
import { founderGenetics } from '../src/engine/geneticInheritance.ts';
import { createDescendantLife } from '../src/engine/legacy.ts';
import { generateNpcAppearanceV2 } from '../src/engine/npcAppearance.ts';
import { syncNpcs } from '../src/engine/npcs.ts';
import { advance } from '../src/engine/simulation.ts';
import { estate } from '../src/engine/wealth.ts';
import { newWorld } from '../src/engine/world.ts';
import type { SocialPerson } from '../src/engine/socialTypes.ts';
import type { Life } from '../src/engine/types.ts';
import { sfxForAction } from '../web/audio.ts';

function adultFounderLife(seed = 2026): Life {
  const life = createLife(seed, {
    firstName: 'Nadia',
    lastName: 'Santoso',
    gender: 'woman',
    country: 'Indonesia',
    city: 'Jakarta',
    background: 'affluent',
    birthYear: 2026,
    talent: 'academic',
  });
  life.character.age = 26;
  life.year = 2052;
  life.world = newWorld(seed, 2052, true, 'id');
  life.pets = { records: [] };
  life.character.education = 'completed';
  life.character.bank = 250_000_000; // $2,500,000
  return life;
}

test('founding a company validates age and funds, updates estate and careerCard, and survives codec round-trip', () => {
  const minor = createLife(10);
  const blocked = advance(minor, { type: 'found-business', businessType: 'cafe', name: 'Kid Cafe', capital: 2_000_000 });
  assert.ok(blocked.error);

  const founder = adultFounderLife(301);
  const minCost = startupCostQuote(founder, 'tech-startup');
  const tooLow = advance(founder, { type: 'found-business', businessType: 'tech-startup', name: 'Aether', capital: minCost - 100 });
  assert.ok(tooLow.error);

  const capital = minCost * 2;
  const founded = advance(founder, { type: 'found-business', businessType: 'tech-startup', name: 'Nusantara Labs', capital });
  assert.ok(founded.life, founded.error);

  const company = activeCompany(founded.life);
  assert.ok(company);
  assert.equal(company.name, 'Nusantara Labs');
  assert.equal(company.industry, 'Technology');
  assert.equal(company.ownershipPercent, 100);
  assert.equal(founded.life.character.bank, founder.character.bank - capital);
  assert.equal(careerCard(founded.life).title, 'CEO & Founder · Nusantara Labs');
  assert.equal(estate(founded.life).business, playerBusinessEquity(founded.life));
  assert.ok(playerBusinessEquity(founded.life) > 0);
  assert.equal(sfxForAction({ type: 'found-business', businessType: 'tech-startup', name: 'Nusantara Labs', capital }, founder, founded.life), 'positive');

  // Strict codec round-trip
  const decoded = decodeLife(JSON.stringify(founded.life));
  assert.equal(activeCompany(decoded)?.name, 'Nusantara Labs');

  // Tampered business state must be rejected by codec
  const tampered = JSON.parse(JSON.stringify(founded.life)) as Life;
  tampered.business!.companies[0]!.ownershipPercent = 150;
  assert.throws(() => decodeLife(JSON.stringify(tampered)), /business or company data/i);
});

test('executive controls (staffing, strategy, R&D, finance, annual P&L) operate and settle cleanly on Age Up', () => {
  let life = adultFounderLife(402);
  const capital = startupCostQuote(life, 'cafe') * 3;
  life = advance(life, { type: 'found-business', businessType: 'cafe', name: 'Kopi Senja', capital }).life!;

  // Hire staff & adjust strategy
  const hired = advance(life, { type: 'business-staff', mode: 'hire', count: 5 });
  assert.ok(hired.life, hired.error);
  assert.equal(activeCompany(hired.life)!.employees, 7);
  life = hired.life;

  const strat = advance(life, { type: 'business-strategy', pricing: 'premium', marketing: 'regional' });
  assert.ok(strat.life, strat.error);
  assert.equal(activeCompany(strat.life)!.pricing, 'premium');
  assert.equal(activeCompany(strat.life)!.marketing, 'regional');
  life = strat.life;

  // R&D once per year
  const qualityBefore = activeCompany(life)!.quality;
  const rd = advance(life, { type: 'business-invest', kind: 'r-and-d' });
  assert.ok(rd.life, rd.error);
  assert.equal(activeCompany(rd.life)!.quality, Math.min(100, qualityBefore + 8));
  const rdAgain = advance(rd.life, { type: 'business-invest', kind: 'r-and-d' });
  assert.ok(rdAgain.error, 'Should limit R&D investment to once per year');
  life = rd.life;

  // Inject capital & pay dividend
  const bankBefore = life.character.bank;
  const injected = advance(life, { type: 'business-finance', mode: 'inject', amount: 1_000_000 });
  assert.ok(injected.life, injected.error);
  assert.equal(injected.life.character.bank, bankBefore - 1_000_000);
  life = injected.life;

  const div = advance(life, { type: 'business-finance', mode: 'dividend', amount: 500_000 });
  assert.ok(div.life, div.error);
  assert.equal(div.life.character.bank, bankBefore - 1_000_000 + Math.round(500_000 * 0.85));
  life = div.life;

  // Age up generates an annual report & updates valuation
  const aged = advance(life, { type: 'age' });
  assert.ok(aged.life, aged.error);
  const after = activeCompany(aged.life)!;
  assert.equal(after.history.length, 1);
  assert.equal(after.history[0]!.year, aged.life.year);
  assert.ok(after.history[0]!.revenue > 0);
  assert.ok(after.totalRevenue > 0);

  // Codec round-trip after annual report
  const decoded = decodeLife(JSON.stringify(aged.life));
  assert.equal(activeCompany(decoded)?.history.length, 1);
});

test('company IPO and acquisition exit update ownership, stage, cash, and past ventures', () => {
  let life = adultFounderLife(503);
  const capital = startupCostQuote(life, 'tech-startup') * 4;
  life = advance(life, { type: 'found-business', businessType: 'tech-startup', name: 'Stratos Cloud', capital }).life!;

  // Initially ineligible for IPO
  assert.ok(ipoIssue(life, activeCompany(life)!));

  // Qualify company for IPO
  const company = activeCompany(life)!;
  company.foundedYear = life.year - 4;
  company.employees = 25;
  company.reputation = 75;
  company.valuation = 150_000_000;
  company.history.push({
    year: life.year,
    revenue: 80_000_000,
    payroll: 25_000_000,
    operatingCost: 15_000_000,
    marketingCost: 5_000_000,
    tax: 7_000_000,
    netProfit: 28_000_000,
    cashAfter: company.cash,
    valuation: 150_000_000,
    employees: 25,
    morale: 80,
    reputation: 75,
    demand: 72,
    regime: 'expansion',
  });
  assert.equal(ipoIssue(life, company), null);

  const bankBeforeIpo = life.character.bank;
  const ipo = advance(life, { type: 'business-ipo' });
  assert.ok(ipo.life, ipo.error);
  const pubCompany = activeCompany(ipo.life)!;
  assert.equal(pubCompany.public, true);
  assert.equal(pubCompany.stage, 'public');
  assert.equal(pubCompany.ownershipPercent, 75);
  assert.ok(ipo.life.character.bank > bankBeforeIpo);

  // Codec passes post-IPO
  decodeLife(JSON.stringify(ipo.life));

  // Sell company
  const bankBeforeSell = ipo.life.character.bank;
  const sold = advance(ipo.life, { type: 'business-exit', mode: 'sell' });
  assert.ok(sold.life, sold.error);
  assert.equal(activeCompany(sold.life), undefined);
  assert.equal(closedCompanies(sold.life).length, 1);
  assert.equal(closedCompanies(sold.life)[0]!.closed?.reason, 'sold');
  assert.ok(sold.life.character.bank > bankBeforeSell);
  decodeLife(JSON.stringify(sold.life));
});

test('generational legacy transfers active company to adult heir in same country as Gen 2 CEO', () => {
  let parent = adultFounderLife(604);
  parent.character.age = 55;
  parent.year = 2081;
  parent.world = newWorld(604, 2081, true, 'id');

  const capital = startupCostQuote(parent, 'consulting-agency') * 2;
  parent = advance(parent, { type: 'found-business', businessType: 'consulting-agency', name: 'Santoso Group', capital }).life!;

  // Add adult child in Jakarta
  const app = generateNpcAppearanceV2(parent.seed, 'npc-heir-1', { age: 27, gender: 'man' });
  const child: SocialPerson = {
    id: 'npc-heir-1',
    name: 'Bima Santoso',
    lastName: 'Santoso',
    gender: 'man',
    age: 27,
    appearance: app,
    genetics: founderGenetics(app),
    role: 'Child',
    occupation: 'Manager',
    city: 'Jakarta',
    health: 90,
    alive: true,
    friend: true,
    bond: { affection: 88, trust: 85, respect: 84, compatibility: 80, resentment: 0, familiarity: 92 },
  };
  parent.social.people.push(child);
  parent.social.parents['npc-heir-1'] = ['self'];
  parent.social.children['npc-heir-1'] = {
    year: 2054,
    adopted: true,
    wellbeing: 85,
    learning: 82,
    confidence: 80,
    supportEnded: true,
    atHome: false,
  };
  syncNpcs(parent);
  parent.social.profiles['npc-heir-1']!.born = 2054;
  parent.social.profiles['npc-heir-1']!.met = 2054;

  parent = advance(parent, { type: 'set-will', mode: 'sole-heir', heirId: 'npc-heir-1' }).life!;
  parent.character.causeOfDeath = 'Old age';

  const heir = createDescendantLife(parent, 'npc-heir-1', 705);
  const inherited = activeCompany(heir);
  assert.ok(inherited, 'Heir should inherit the active company');
  assert.equal(inherited.name, 'Santoso Group');
  assert.equal(inherited.inheritedFrom, 'Nadia Santoso');
  assert.equal(careerCard(heir).title, 'CEO · Santoso Group');

  // Round-trip codec & Age Up as Gen 2 CEO
  const decoded = decodeLife(JSON.stringify(heir));
  assert.equal(activeCompany(decoded)?.name, 'Santoso Group');
  const aged = advance(decoded, { type: 'age' });
  assert.ok(aged.life, aged.error);
  assert.equal(activeCompany(aged.life)?.history.length, 1);
});
