import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import { jobById } from '../src/data/jobs.ts';
import { eventPopup } from '../src/eventView.ts';
import { quoteLoan, savingsRate } from '../src/engine/banking.ts';
import { createLife } from '../src/engine/create.ts';
import { incomeTax, livingBudget } from '../src/engine/finance.ts';
import { postTransaction, record } from '../src/engine/journal.ts';
import { ensureNpc, makeNpc, npcProfile } from '../src/engine/npcs.ts';
import { employeePensionContribution } from '../src/engine/pension.ts';
import { currentAssetValue } from '../src/engine/property.ts';
import { relationshipState } from '../src/engine/relationships.ts';
import { conversationStory } from '../src/engine/relationshipStories.ts';
import { educationAt, findContact } from '../src/engine/school.ts';
import { contextualOutcome, socialOutcomes } from '../src/engine/socialContext.ts';
import { conversationContext, conversationReactionsFor, socialNarratives } from '../src/engine/socialNarratives.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { estate } from '../src/engine/wealth.ts';
import { newWorld } from '../src/engine/world.ts';
import { currentFinanceSummary, financeSummaryRows } from '../src/wealthView.ts';

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

test('each social outcome cycles through ten distinct embedded reactions without changing its score', () => {
  const fixtures = new Map<string, Life>();
  const occasion = { key: 'hobby:fixture' };
  for (let seed = 1; seed <= 25 && fixtures.size < 6; seed++) {
    for (const strength of [0, 25, 50, 75, 100]) {
      const life = createLife(seed);
      const person = life.family[0]!;
      Object.assign(person.bond, { affection: strength, trust: strength, respect: strength, compatibility: strength,
        familiarity: strength, resentment: strength ? 0 : 34 });
      Object.assign(life.character.attributes, { stress: 40, health: 80, charisma: 0 });
      person.health = 80;
      ensureNpc(life, person).traits.empathy = 50;
      fixtures.set(contextualOutcome(life, person, occasion).title, life);
    }
  }
  for (const [index, { title, weight }] of socialOutcomes.entries()) {
    const life = fixtures.get(title);
    assert.ok(life, title);
    const person = life.family[0]!;
    const previous = new Set<string>();
    const current = () => contextualOutcome(life, person, occasion);
    const random = life.random;
    for (let i = 0; i < 10; i++) {
      const outcome = current();
      assert.equal(outcome.title, title);
      assert.equal(outcome.weight, weight);
      assert.deepEqual(outcome, current());
      assert.ok(socialNarratives[index]!.some((line) => line === outcome.note));
      assert.ok(!previous.has(outcome.note), outcome.note);
      previous.add(outcome.note);
      record(life, 'community', `I spent time with ${person.name}. ${outcome.note} It was over.`);
    }
    assert.ok(!life.journal.at(-1)!.text.includes(current().note));
    assert.equal(life.random, random);
  }
});

test('context distinguishes family roles, school, friendship and a young child’s vocabulary', () => {
  const life = createLife(2);
  const parent = life.family[0]!;
  const grandparent = life.social.people.find(({ role }) => role === 'Grandparent')!;
  const aunt = makeNpc(life, 'fixture-aunt', 31, 'Acquaintance', 'Ada Reed');
  life.social.parents[aunt.id] = [...life.social.parents[parent.id]!];
  const peer = { ...makeNpc(life, 'fixture-friend', 8, 'Acquaintance', 'Jo Reed'), friend: true };
  assert.equal(conversationContext(life, parent), 'parent-child');
  assert.equal(conversationContext(life, grandparent), 'grandparent');
  assert.equal(conversationContext(life, aunt), 'extended-family');
  assert.equal(conversationContext(life, peer), 'friend');
  assert.equal(conversationContext(life, { ...peer, role: 'Classmate', stage: 'primary' }), 'classmate');
  assert.equal(conversationContext(life, { ...peer, role: 'Professor', stage: 'undergraduate' }), 'educator');
  assert.match(conversationReactionsFor(life, parent, 4, 70, 0)[0]!, /giggle/);
  life.character.age = 15;
  assert.notDeepEqual(conversationReactionsFor(life, parent, 4, 70, 0), conversationReactionsFor(life, grandparent, 4, 70, 0));
  const stories = Array.from({ length: 6 }, () => {
    const story = conversationStory(life, grandparent);
    record(life, 'family', `${story} We caught up.`);
    return story;
  });
  assert.ok(stories.some((story) => /old family photo|neighborhood was like|recipe/.test(story)));
});

test('a conversation shares saved narrative text across Journal, result and memories and preserves mechanics', () => {
  const life = createLife(3);
  life.character.age = 7;
  life.character.education = educationAt(7);
  life.year += 7;
  life.world = newWorld(life.seed, life.year, true);
  life.notices = [];
  const person = life.family[0]!;
  person.health = 100;
  Object.assign(person.bond, { affection: 95, trust: 95, respect: 95, familiarity: 95, compatibility: 95, resentment: 0 });
  Object.assign(life.character.attributes, { stress: 0, health: 100, charisma: 100 });
  ensureNpc(life, person).traits.empathy = 95;
  const outcome = contextualOutcome(life, person, { key: 'conversation' });
  assert.ok(outcome.weight >= .75);
  const action = { type: 'talk', person: person.id } as const;
  const next = act(life, action);
  assert.deepEqual(next, act(life, action));
  const story = next.journal.at(-1)!.text;
  assert.equal(eventPopup(next)?.text, story);
  const after = findContact(next, person.id)!;
  assert.equal(after.bond.trust, Math.min(100, person.bond.trust + Math.round(2 * outcome.weight)));
  assert.equal(next.random, life.random);
  assert.ok(npcProfile(next, after).memories.some(({ text }) => text === story));
  assert.ok(relationshipState(next, person.id)?.memories.some(({ text, activity }) => text === story && activity === 'conversation'));
  assert.deepEqual(importPortableLife(exportPortableLife(next)).journal, next.journal);

  person.health = 20;
  const declined = act(life, action);
  assert.match(declined.journal.at(-1)!.text, /checked in.*needed to rest/);
  assert.deepEqual(findContact(declined, person.id)?.bond, person.bond);
  assert.equal(relationshipState(declined, person.id)?.memories.some(({ activity }) => activity === 'conversation') ?? false, false);
});

test('newborn finance excludes family wealth, income and adult bills', () => {
  const life = createLife(4);
  const before = structuredClone(life);
  const value = currentFinanceSummary(life);
  assert.equal(value.annualIncome, 0);
  assert.equal(value.monthlyOutflow, 0);
  assert.equal(value.assets, life.character.bank);
  assert.equal(value.total, life.character.bank);
  assert.deepEqual(life, before);
});

test('current finances project eligible income and obligations and value each holding and liability once', () => {
  let life = createLife(4);
  life.character.age = 26;
  life.year += 26;
  const salary = jobById.get('cashier')!.salary[1];
  life.career.applications.push({ id: 'fixture-job', jobId: 'cashier', employerId: 'harbour-hall', salary, year: life.year, result: 'offered' });
  life = act(life, { type: 'accept-job', vacancy: 'fixture-job' });
  postTransaction(life, 'One-time test funds', 200000, 'other');
  life = act(act(life, { type: 'buy-asset', id: 'cedar-starter' }), { type: 'buy-asset', id: 'toyota-yaris' });
  const house = life.property.owned.find(({ id }) => id === 'cedar-starter')!;
  const grossHouse = currentAssetValue(life, house);
  life.social.household = { spouse: 'fixture', living: 'separate', contribution: 'independent', savings: { player: 2200, partner: 13000 } };
  life.social.jointTitles = [{ asset: house.ownershipId, partner: 'fixture', basis: grossHouse, contribution: Math.round(grossHouse / 4) }];
  life.wealth.savings = 10000;
  life.wealth.portfolio['veyra-index'] = { units: 3, basis: 4200, realized: 0 };
  const loan = quoteLoan(life, 5000, 3);
  life.wealth.loans.push({ ...loan, id: 'fixture-loan', balance: loan.principal, status: 'active',
    interestDue: 0, overduePrincipal: 0, missed: 0, missedLifetime: 0, interestPaid: 0, principalPaid: 0, history: [] });
  life.finance.arrears.housing = 400000;
  const before = structuredClone(life);
  const value = currentFinanceSummary(life);
  const expected = estate(life);
  assert.deepEqual(value, { ...expected, assets: expected.liquid + expected.property + expected.vehicles,
    annualIncome: salary + Math.round(life.wealth.savings * savingsRate(life) / 10000),
    monthlyOutflow: Math.round((Object.values(livingBudget(life)).reduce((total, amount) => total + amount, 0) +
      loan.installment + incomeTax(salary) + employeePensionContribution(salary)) / 12) });
  assert.equal(value.savings, 12200);
  assert.ok(value.property < grossHouse && value.vehicles > 0 && value.portfolio > 0);
  assert.equal(value.total, value.assets - value.liabilities);
  assert.equal(value.liabilities, life.finance.arrears.housing + loan.principal);
  assert.ok(value.total < 0);
  assert.deepEqual(financeSummaryRows(life).map(({ label }) => label),
    ['Name', 'Bank Balance', 'Savings', 'Investment Portfolio', 'Annual Income', 'Monthly Outflow', 'Assets', 'Liabilities', 'Net Worth']);
  assert.deepEqual(life, before);
});
