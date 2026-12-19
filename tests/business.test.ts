import assert from 'node:assert/strict';
import { test } from 'node:test';
import { careerCard } from '../src/careerView.ts';
import { decodeLife } from '../src/database/codec.ts';
import {
  activeCompany,
  businessMarketMetrics,
  ceoIncomeTax,
  ceoSalaryCap,
  ceoWeeklyHours,
  closedCompanies,
  enterpriseValue,
  exitOfferQuote,
  ipoIssue,
  isRemoteHq,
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
import { annualFinanceProjection, currentFinanceSummary } from '../src/wealthView.ts';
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
  life.character.bank = 5_000_000; // $50,000 in Mortal's compressed scale
  return life;
}

test('founding a company uses Mortal currency scale, updates estate/projections, and survives codec round-trip', () => {
  const minor = createLife(10);
  const blocked = advance(minor, { type: 'found-business', businessType: 'cafe', name: 'Kid Cafe', capital: 100_000 });
  assert.ok(blocked.error);

  const founder = adultFounderLife(301);
  const market = businessMarketMetrics(founder, 'tech-startup');
  assert.ok(market.demand >= 0 && market.demand <= 100);
  assert.ok(market.competition >= 0 && market.competition <= 100);
  assert.ok(market.margin >= 0 && market.margin <= 100);
  assert.ok(market.risk >= 0 && market.risk <= 100);
  assert.ok(['Hot Market', 'Strong Opportunity', 'Balanced', 'Competitive', 'Tough Market'].includes(market.opportunity));

  const cafeCost = startupCostQuote(founder, 'cafe');
  assert.ok(cafeCost >= 25_000 && cafeCost <= 250_000, `Cafe startup should fit Mortal scale, got ${cafeCost}`);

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
  assert.equal(ceoWeeklyHours(company), 32);

  // Finances projection includes CEO salary and Total Assets includes business equity
  const proj = annualFinanceProjection(founded.life);
  assert.equal(proj.ceoSalary, company.ceoSalary);
  assert.ok(proj.annualIncome >= company.ceoSalary);
  const summary = currentFinanceSummary(founded.life);
  assert.equal(summary.assets, summary.liquid + summary.property + summary.vehicles + (summary.business ?? 0));

  assert.equal(sfxForAction({ type: 'found-business', businessType: 'tech-startup', name: 'Nusantara Labs', capital }, founder, founded.life), 'positive');

  // Strict codec round-trip
  const decoded = decodeLife(JSON.stringify(founded.life));
  assert.equal(activeCompany(decoded)?.name, 'Nusantara Labs');

  // Tampered business state must be rejected by codec
  const tampered = JSON.parse(JSON.stringify(founded.life)) as Life;
  tampered.business!.companies[0]!.ownershipPercent = 150;
  assert.throws(() => decodeLife(JSON.stringify(tampered)), /business or company data/i);
});

test('CEO salary cap, personal income tax withholding, staffing, R&D, and HQ relocation work cleanly', () => {
  let life = adultFounderLife(402);
  const capital = startupCostQuote(life, 'cafe') * 3;
  life = advance(life, { type: 'found-business', businessType: 'cafe', name: 'Kopi Senja', capital }).life!;

  // CEO salary cap blocks abusive profit draining
  const cap = ceoSalaryCap(activeCompany(life)!);
  const overCap = advance(life, { type: 'business-ceo-salary', amount: cap + 10_000 });
  assert.ok(overCap.error);

  const validSalary = advance(life, { type: 'business-ceo-salary', amount: cap });
  assert.ok(validSalary.life, validSalary.error);
  life = validSalary.life;

  // Hire staff & adjust strategy
  const hired = advance(life, { type: 'business-staff', mode: 'hire', count: 5 });
  assert.ok(hired.life, hired.error);
  assert.equal(activeCompany(hired.life)!.employees, 7);
  life = hired.life;

  const strat = advance(life, { type: 'business-strategy', pricing: 'premium', marketing: 'regional' });
  assert.ok(strat.life, strat.error);
  life = strat.life;

  // R&D once per year
  const qualityBefore = activeCompany(life)!.quality;
  const rd = advance(life, { type: 'business-invest', kind: 'r-and-d' });
  assert.ok(rd.life, rd.error);
  assert.equal(activeCompany(rd.life)!.quality, Math.min(100, qualityBefore + 8));
  assert.ok(advance(rd.life, { type: 'business-invest', kind: 'r-and-d' }).error);
  life = rd.life;

  // Inject capital & pay dividend
  const bankBefore = life.character.bank;
  const injected = advance(life, { type: 'business-finance', mode: 'inject', amount: 50_000 });
  assert.ok(injected.life, injected.error);
  assert.equal(injected.life.character.bank, bankBefore - 50_000);
  life = injected.life;

  const div = advance(life, { type: 'business-finance', mode: 'dividend', amount: 20_000 });
  assert.ok(div.life, div.error);
  assert.equal(div.life.character.bank, bankBefore - 50_000 + Math.round(20_000 * 0.85));
  life = div.life;

  // Age up generates annual report AND withholds personal income tax on CEO salary
  const aged = advance(life, { type: 'age' });
  assert.ok(aged.life, aged.error);
  const after = activeCompany(aged.life)!;
  assert.equal(after.history.length, 1);
  assert.ok(after.history[0]!.revenue > 0);
  const ceoPayTx = aged.life.transactions.find((t) => t.category === 'business-income' && t.label.startsWith('CEO salary'));
  if (ceoPayTx && ceoIncomeTax(aged.life.character.city, ceoPayTx.amount) > 0) {
    const ceoTaxTx = aged.life.transactions.find((t) => t.category === 'tax' && t.label.startsWith('Income tax on CEO salary'));
    assert.ok(ceoTaxTx && ceoTaxTx.amount < 0, 'Personal income tax must be withheld on CEO salary');
  }

  // Relocate CEO to another city -> remote HQ detected -> relocate HQ back to current city
  aged.life.character.city = 'Bandung';
  aged.life.character.cityId = 'bandung';
  assert.equal(isRemoteHq(aged.life, activeCompany(aged.life)!), 'domestic-remote');
  activeCompany(aged.life)!.cash += 500_000;
  const relocated = advance(aged.life, { type: 'business-relocate' });
  assert.ok(relocated.life, relocated.error);
  assert.equal(activeCompany(relocated.life)!.city, 'Bandung');
  assert.equal(isRemoteHq(relocated.life, activeCompany(relocated.life)!), 'same-city');

  decodeLife(JSON.stringify(relocated.life));
});

test('enterprise value separation blocks cash-injection IPO exploit and prices buyout fairly', () => {
  let life = adultFounderLife(503);
  const capital = startupCostQuote(life, 'tech-startup') * 2;
  life = advance(life, { type: 'found-business', businessType: 'tech-startup', name: 'Stratos Cloud', capital }).life!;

  // Set up an aged, staffed, profitable company whose EV is still BELOW IPO threshold
  const company = activeCompany(life)!;
  company.foundedYear = life.year - 4;
  company.employees = 25;
  company.reputation = 75;
  company.cash = 100_000;
  company.valuation = 1_500_000; // EV = 1,400,000 (< 4,500,000)
  company.history.push({
    year: life.year,
    revenue: 3_000_000,
    payroll: 1_500_000,
    operatingCost: 600_000,
    marketingCost: 100_000,
    tax: 150_000,
    netProfit: 650_000,
    cashAfter: company.cash,
    valuation: company.valuation,
    employees: 25,
    morale: 80,
    reputation: 75,
    demand: 72,
    regime: 'expansion',
  });

  // Injecting $40,000 (4,000,000 cents) pushes total valuation above $45k,
  // but EV stays $14,000 — so IPO MUST still be blocked!
  const inflated = advance(life, { type: 'business-finance', mode: 'inject', amount: 4_000_000 });
  assert.ok(inflated.life, inflated.error);
  assert.equal(enterpriseValue(activeCompany(inflated.life)!), 1_400_000);
  assert.ok(ipoIssue(inflated.life, activeCompany(inflated.life)!), 'Cash injection must not bypass IPO EV requirement');

  // Cash reserve transfers 1:1 in exitOfferQuote (only EV gets market factor)
  const offerBefore = exitOfferQuote(life, activeCompany(life)!);
  const offerAfter = exitOfferQuote(inflated.life, activeCompany(inflated.life)!);
  assert.equal(offerAfter - offerBefore, 4_000_000);

  // Now raise operating EV above threshold -> IPO succeeds!
  activeCompany(inflated.life)!.valuation = activeCompany(inflated.life)!.cash + 6_000_000;
  assert.equal(ipoIssue(inflated.life, activeCompany(inflated.life)!), null);

  const bankBeforeIpo = inflated.life.character.bank;
  const ipo = advance(inflated.life, { type: 'business-ipo' });
  assert.ok(ipo.life, ipo.error);
  const pubCompany = activeCompany(ipo.life)!;
  assert.equal(pubCompany.public, true);
  assert.equal(pubCompany.stage, 'public');
  assert.equal(pubCompany.ownershipPercent, 75);
  assert.ok(ipo.life.character.bank > bankBeforeIpo);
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

  const decoded = decodeLife(JSON.stringify(heir));
  assert.equal(activeCompany(decoded)?.name, 'Santoso Group');
  const aged = advance(decoded, { type: 'age' });
  assert.ok(aged.life, aged.error);
  assert.equal(activeCompany(aged.life)?.history.length, 1);
});
