import { assetById } from '../data/shops.ts';
import { countryOf, residenceLocation } from '../data/geography.ts';
import { recordNotice } from './eventNotices.ts';
import { contributions, custodyArrangements } from './householdTypes.ts';
import type { Household, HouseholdAction } from './householdTypes.ts';
import { postTransaction, record } from './journal.ts';
import { ensureNpc, npcProfile, npcRandom, remember } from './npcs.ts';
import { assetSaleQuote, ownedAssets } from './property.ts';
import { communicationEnded, meaningfulTime, openConcern, relationshipEpisode, relationshipSatisfaction, socialReturn, stateFor, successfulContact,
  takingSpace, trackConnection, visitFee } from './relationships.ts';
import { availability } from './socialContext.ts';
import { findContact } from './school.ts';
import { activeNpcCustody, caregiverAvailable, childPlacement } from './legalStatus.ts';
import type { City, Contact, Life } from './types.ts';

export const householdVacationFee = 2400;
const custodyVisitKey = (id: string) => `custody-visit:${id}`;

export function dependentChildren(life: Life, includeComingOfAge = false) {
  return life.social.people.filter((person) => person.alive && Object.hasOwn(life.social.children, person.id) &&
    (person.age < 18 || includeComingOfAge && person.age === 18 && !life.social.children[person.id]!.supportEnded));
}

export function householdMembers(life: Life): { person: Contact; role: 'Spouse' | 'Child' }[] {
  const members = life.social.people.filter((person) => {
    const child = life.social.children[person.id];
    return person.alive && person.city === life.character.city && !!child &&
      (person.age < 18 ? childStaysWithPlayer(life, person.id) : child.atHome === true);
  })
    .map((person) => ({ person, role: 'Child' as const }));
  const spouses = life.social.romances.filter(({ status }) => status === 'married')
    .map(({ person }) => findContact(life, person)).filter((person) => person?.alive && person.city === life.character.city &&
      life.social.household?.living !== 'separate' && !activeNpcCustody(life, person.id));
  return [...spouses.map((person) => ({ person: person!, role: 'Spouse' as const })), ...members];
}

export function spouseJoinsHouseholdMove(life: Life, id: string) {
  return life.social.relationships[id]?.move?.year === life.year && !takingSpace(life, id);
}

export function moveHousehold(life: Life, city: City) {
  const members = householdMembers(life);
  let moved = false;
  for (const { person } of members) {
    if (person.city === city) continue;
    if (person.city !== life.character.city) continue;
    const adult = life.social.children[person.id];
    if (adult) {
      if (person.age >= 18) adult.atHome = false;
      continue;
    }
    if (life.social.romances.some(({ person: id, status }) => id === person.id && status === 'married')) {
      if (!spouseJoinsHouseholdMove(life, person.id)) {
        householdFor(life, person).living = 'separate';
        continue;
      }
    }
    ensureNpc(life, person).movedFrom = person.city;
    Object.assign(person, residenceLocation(city));
    moved = true;
    const relationship = life.social.relationships[person.id];
    if (relationship) delete relationship.move;
  }
  return reconcileCustody(life, city) || moved;
}

export function reconcileCustody(life: Life, playerCity = life.character.city) {
  let moved = false;
  for (const child of dependentChildren(life)) {
    if (childPlacement(life, child.id)) continue;
    const existing = life.social.custody?.[child.id];
    const other = findContact(life, existing?.other ?? life.social.parents[child.id]?.find((id) => id !== 'self'));
    const household = life.social.household;
    const together = other?.alive && other.city === playerCity && household?.spouse === other.id && household.living === 'together';
    if (together || !other?.alive) {
      if (existing) delete life.social.custody![child.id];
    } else if (existing?.residence === 'shared' && other.city !== playerCity) {
      const residence = child.city === other.city ? 'other' : 'player';
      life.social.custody![child.id] = { ...existing, since: life.year, residence };
      recordNotice(life, 'family', 'Co-parenting Adjustment', `Living in different cities changed our shared arrangement. ${child.name} will live primarily ${residence === 'other' ? `with ${other.name}` : 'with me'}.`);
    } else if (!existing && (other.city !== playerCity || household?.spouse === other.id && household.living === 'separate')) {
      const residence = child.city !== life.character.city && child.city === other.city ? 'other' : 'player';
      (life.social.custody ??= {})[child.id] = { other: other.id, residence, since: life.year };
    }
    const city = other?.alive && life.social.custody?.[child.id]?.residence === 'other' ? other.city : playerCity;
    if (child.city === city) continue;
    if (countryOf(child.city) !== countryOf(city)) continue;
    ensureNpc(life, child).movedFrom = child.city;
    Object.assign(child, residenceLocation(city));
    moved = true;
  }
  return moved;
}

export function householdFor(life: Life, spouse: Contact): Household {
  return life.social.household ??= { spouse: spouse.id, living: spouse.city === life.character.city ? 'together' : 'separate',
    contribution: 'independent', savings: { player: 0, partner: 0 } };
}

export const playerJointSavings = (life: Life) => life.social?.household?.savings.player ?? 0;
export const jointTitle = (life: Life, asset: string) => life.social?.jointTitles?.find((item) => item.asset === asset);
export const partnerAssetShare = (life: Life, asset: string, money: number) => {
  const title = jointTitle(life, asset);
  return title ? Math.round(money * title.contribution / title.basis) : 0;
};

export function settleJointAsset(life: Life, asset: string, proceeds: number) {
  const title = jointTitle(life, asset);
  if (!title) return 0;
  const amount = partnerAssetShare(life, asset, proceeds);
  const person = findContact(life, title.partner);
  if (person) ensureNpc(life, person).savings += amount;
  life.social.jointTitles = life.social.jointTitles!.filter((item) => item.asset !== asset);
  return person ? amount : 0;
}

export function settleHousehold(life: Life, spouse: Contact, death = false) {
  const household = life.social.household;
  if (household?.spouse === spouse.id) {
    postTransaction(life, 'Return of my contributions to joint savings', household.savings.player, 'relationships');
    ensureNpc(life, spouse).savings += household.savings.partner;
    delete life.social.household;
  }
  for (const child of dependentChildren(life)) {
    if (!life.social.parents[child.id]?.includes(spouse.id)) continue;
    const custody = life.social.custody ??= {};
    if (!death) custody[child.id] ??= { other: spouse.id, residence: 'player', since: life.year };
  }
  reconcileCustody(life);
  if (!death) {
    const sharedChildren = dependentChildren(life).some(({ id }) => life.social.parents[id]?.includes(spouse.id));
    record(life, 'family', `We returned each person’s joint savings contributions and kept separate assets and debts. Joint titles will be split when sold.${
      sharedChildren ? ' We reviewed where our dependent children would live and how to share their costs.' : ''}`);
  }
}

export function hasSharedEssentials(life: Life, id: string) {
  const agreement = life.social.household;
  const spouse = findContact(life, id);
  return !!agreement && agreement.spouse === id && agreement.living === 'together' && agreement.contribution !== 'independent' &&
    !!spouse?.alive && !activeNpcCustody(life, spouse.id) && spouse.city === life.character.city;
}

export function householdFinancialContext(life: Life) {
  const agreement = life.social.household;
  const spouse = findContact(life, agreement?.spouse);
  const cohabitingSpouse = agreement?.living === 'together' && spouse?.alive && spouse.city === life.character.city &&
    !activeNpcCustody(life, spouse.id) ? spouse.id : undefined;
  const contribution = agreement && cohabitingSpouse && agreement.contribution !== 'independent' ?
    { spouse: cohabitingSpouse, arrangement: agreement.contribution } : undefined;
  const children = dependentChildren(life).map(({ id, name, age, city }) => {
    const custody = life.social.custody?.[id];
    const other = findContact(life, custody?.other);
    const placement = childPlacement(life, id);
    const guardian = findContact(life, placement);
    return { id, name, age, parents: [...(life.social.parents[id] ?? [])],
      atHome: city === life.character.city && !placement && custody?.residence !== 'other',
      custody: custody && other?.alive ? { other: other.id, residence: custody.residence } : undefined,
      placement, placementPayee: placement === 'family-services' ? placement : caregiverAvailable(life, guardian) ? guardian.id : undefined,
      localGuardian: caregiverAvailable(life, guardian) && guardian.city === city ? guardian.id : undefined };
  });
  return { children, contribution, cohabitingSpouse };
}

export type HouseholdFinancialContext = ReturnType<typeof householdFinancialContext>;
export type NpcPeriodIncome = { gross: number; availableSavings: number; commitments: number; custodyPensionAfterTax?: number };

export function householdContribution(life: Life, housing: number, food: number, netChildcare: number,
  income = life.career.current?.salary ?? life.wealth.pension.lastBenefit,
  npcIncome?: ReadonlyMap<string, NpcPeriodIncome>, context = householdFinancialContext(life)) {
  const agreement = context.contribution;
  if (!agreement) return;
  const spouse = findContact(life, agreement.spouse);
  if (!spouse) return;
  const profile = npcProfile(life, spouse);
  const period = npcIncome?.get(spouse.id);
  const spouseIncome = period?.gross ?? profile.income;
  const fraction = agreement.arrangement === 'proportional' ? spouseIncome / Math.max(1, spouseIncome + income) :
    agreement.arrangement === 'primary' ? (spouseIncome > income ? .8 : .2) : .5;
  const total = housing + food + (agreement.arrangement === 'essentials' ? 0 : netChildcare);
  const expected = Math.round(total * fraction);
  const disposableSavings = Math.max(0, Math.min(profile.savings, period?.availableSavings ?? profile.savings) -
    (period?.commitments ?? profile.commitments));
  const unemployed = spouseIncome <= 0;
  const capacity = unemployed ? Math.floor(disposableSavings * .5) : disposableSavings;
  return { spouse, expected, amount: Math.min(capacity, expected) };
}

export function householdCosts(life: Life, housing: number, food: number, netChildcare: number,
  actualIncome?: number, npcIncome?: ReadonlyMap<string, NpcPeriodIncome>, context?: HouseholdFinancialContext) {
  const contribution = householdContribution(life, housing, food, netChildcare, actualIncome, npcIncome, context);
  if (!contribution) return { paid: 0, expected: 0, spouse: undefined };
  const { spouse, expected, amount } = contribution;
  const profile = ensureNpc(life, spouse);
  const paid = amount > 0 ? postTransaction(life, `${spouse.name} contributed to shared household bills`, amount, 'relationships') : 0;
  profile.savings -= paid;
  const period = npcIncome?.get(spouse.id);
  if (period) period.availableSavings -= paid;
  if (expected > 0 && paid === 0) {
    record(life, 'finance', `${spouse.name} could not contribute to shared household bills this year.`);
  } else if (expected > 0 && paid < expected) {
    record(life, 'finance', `${spouse.name} could only cover part of their agreed share of household bills this year.`);
  }
  return { paid, expected, spouse };
}

export const childStaysWithPlayer = (life: Life, id: string) => !childPlacement(life, id) && life.social.custody?.[id]?.residence !== 'other';

export function coveredChildCommitments(life: Life, id: string, context = householdFinancialContext(life)) {
  return context.children.filter(({ parents, custody, atHome }) => parents.includes(id) &&
    (context.cohabitingSpouse === id || custody?.other === id && atHome)).length * 2000;
}

export function childSupportDue(life: Life, income: number, id: string) {
  const custody = life.social.custody?.[id];
  return custody?.residence === 'other' && findContact(life, custody.other)?.alive ?
    Math.min(3600, Math.round(income * .09)) : 0;
}

export function settleIncomingChildSupport(life: Life, npcIncome?: ReadonlyMap<string, NpcPeriodIncome>,
  context = householdFinancialContext(life)) {
  let received = 0;
  for (const child of context.children) {
    for (const id of child.parents) {
      const period = npcIncome?.get(id);
      if (!period || period.custodyPensionAfterTax === undefined) continue;
      const payer = life.social.profiles[id]!;
      const support = Math.min(payer.savings, period.availableSavings, 3600, Math.round(period.custodyPensionAfterTax * .09));
      if (support <= 0) continue;
      let paid = 0;
      if (child.placementPayee === 'family-services') paid = support;
      else if (child.localGuardian && child.localGuardian !== id) {
        const payee = life.social.profiles[child.localGuardian]!;
        paid = Math.min(support, Number.MAX_SAFE_INTEGER - payee.savings);
        payee.savings += paid;
      } else if (child.atHome) {
        const person = findContact(life, id)!;
        paid = postTransaction(life, `Child support for ${child.name} from ${person.name}`, support, 'relationships');
        received += paid;
      }
      payer.savings -= paid;
      period.availableSavings -= paid;
    }
    const custody = child.custody;
    const other = findContact(life, custody?.other);
    const period = other && npcIncome?.get(other.id);
    if (!child.atHome || !custody || !other || (npcIncome ? !period || period.custodyPensionAfterTax !== undefined :
      !other.alive || activeNpcCustody(life, other.id))) continue;
    const profile = ensureNpc(life, other);
    const factor = custody.residence === 'shared' ? .045 : .09;
    const spare = Math.max(0, Math.min(profile.savings, period?.availableSavings ?? profile.savings) -
      Math.floor((period?.commitments ?? profile.commitments) * .5));
    const support = Math.min(spare, 3600, Math.round((period?.gross ?? profile.income) * factor));
    if (support <= 0) continue;
    const paid = postTransaction(life, `Child support for ${child.name} from ${other.name}`, support, 'relationships');
    profile.savings -= paid;
    if (period) period.availableSavings -= paid;
    received += paid;
  }
  return received;
}

export function settleOutgoingChildSupport(life: Life, actualIncome?: number, context = householdFinancialContext(life),
  npcIncome?: ReadonlyMap<string, NpcPeriodIncome>) {
  let totalDue = 0;
  let totalPaid = 0;
  for (const child of context.children) {
    const recipient = child.placement ? child.placementPayee : child.custody?.residence === 'other' ? child.custody.other : undefined;
    if (!recipient) continue;
    const npc = npcIncome?.get(recipient);
    if (!child.placement && (npcIncome ? !npc || npc.custodyPensionAfterTax !== undefined : activeNpcCustody(life, recipient))) continue;
    const profile = recipient !== 'family-services' ? life.social.profiles[recipient] : undefined;
    const prisonWork = actualIncome === undefined && child.placement ?
      life.transactions.filter(({ year, category }) => year === life.year && category === 'prison-work').reduce((sum, item) => sum + item.amount, 0) : 0;
    const income = actualIncome ?? (life.career.current?.salary ?? life.wealth.pension.lastBenefit + prisonWork);
    const due = Math.min(3600, Math.round(income * .09), profile ? Number.MAX_SAFE_INTEGER - profile.savings : Infinity);
    if (!due) continue;
    const paid = -postTransaction(life, `Child support for ${child.name}`, -due, 'relationships');
    if (profile) profile.savings += paid;
    totalDue += due;
    totalPaid += paid;
    if (due > paid) life.finance.supportArrears = (life.finance.supportArrears ?? 0) + (due - paid);
  }
  return { due: totalDue, paid: totalPaid };
}

export function settleChildSupport(life: Life, actualIncome?: number) {
  settleIncomingChildSupport(life);
  return settleOutgoingChildSupport(life, actualIncome);
}

export function familyPlanningWillingness(life: Life, person: Contact) {
  const profile = npcProfile(life, person);
  const dependents = dependentChildren(life).length;
  return relationshipSatisfaction(life, person) * .49 + profile.traits.empathy * .15 + Math.min(15, profile.savings / 1700) +
    Math.min(10, life.character.bank / 2500) + (profile.datingGoal === 'marriage' ? 8 : profile.datingGoal === 'casual' ? -10 : 0) -
    dependents * 7 - Math.max(0, profile.traits.ambition - 60) * .18 - (person.city !== life.character.city ? 18 : 0) -
    (life.social.household?.living === 'separate' ? 14 : 0) - (Math.min(person.health, life.character.attributes.health) < 55 ? 20 : 0);
}

export function householdIssue(life: Life, person: Contact, action: HouseholdAction) {
  if (life.pending || life.character.causeOfDeath || !person.alive) return 'This household decision is unavailable.';
  if (life.character.age < 18 || person.age < 18) return 'Available to adults.';
  if (communicationEnded(life, person.id)) return 'Respect their request for no contact.';
  if (takingSpace(life, person.id)) return 'They’ve asked for time apart.';
  if (action.action === 'custody' || action.action === 'custody-visit') {
    const child = findContact(life, action.child);
    const custody = child && life.social.custody?.[child.id];
    if (!child?.alive || child.age >= 18 || custody?.other !== person.id || !caregiverAvailable(life, person)) {
      return 'Choose an available co-parent and a valid arrangement.';
    }
    if (action.action === 'custody-visit') {
      if (person.city === life.character.city || custody.residence === 'shared') return 'Available when the parents live in different cities.';
      if (life.usedActions.includes(custodyVisitKey(child.id)) || life.social.relationships[child.id]?.visit?.year === life.year) {
        return 'A family visit is already arranged this year.';
      }
      if (custody.residence === 'other' && life.character.bank < visitFee(life, child)) return 'Your balance does not cover the visit.';
      if (custody.residence === 'player' && npcProfile(life, person).savings < visitFee(life, child)) return 'The other parent cannot afford the trip right now.';
      return null;
    }
    if (!custodyArrangements.includes(action.residence)) return 'Choose a valid co-parenting arrangement.';
    const home = action.residence === 'other' ? person.city : life.character.city;
    if (childPlacement(life, child.id) && countryOf(child.city) !== countryOf(home)) {
      return 'This temporary placement requires a caregiver in the child’s current country.';
    }
    return action.residence === 'shared' && person.city !== life.character.city ? 'Shared care requires both parents to live in the same city.' : null;
  }
  if (!life.social.romances.some(({ status, person: id }) => status === 'married' && id === person.id)) return 'Available with your spouse.';
  const household = life.social.household;
  if (action.action === 'together' && life.character.city !== person.city) return 'Discuss relocation before sharing a home in another city.';
  if (action.action === 'contributions' && !contributions.includes(action.arrangement)) return 'Choose a contribution arrangement.';
  if (action.action === 'deposit' || action.action === 'withdraw') {
    if (!Number.isSafeInteger(action.amount) || action.amount < 100) return 'Choose a valid amount.';
    if (action.action === 'deposit' && life.character.bank < action.amount) return 'Your balance does not cover this deposit.';
    if (action.action === 'withdraw' && playerJointSavings(life) < action.amount) return 'This exceeds your contributions to joint savings.';
  }
  if (action.action === 'vacation' && (life.character.bank < householdVacationFee || Math.min(life.character.attributes.health, person.health) < 40)) {
    return 'A vacation requires $24 and enough health to travel.';
  }
  if (action.action === 'share-asset') {
    const asset = ownedAssets(life).find(({ ownershipId }) => ownershipId === action.asset);
    if (!asset || jointTitle(life, action.asset) || asset.rental?.offered) return 'Choose an individually owned asset that isn’t rented out.';
    if ((life.social.jointTitles?.length ?? 0) >= 12) return 'There are too many joint titles.';
    const price = Math.ceil(assetSaleQuote(life, asset).proceeds / 2);
    if (!price || npcProfile(life, person).savings < price) return 'Your spouse cannot cover their share of this asset.';
  }
  if (action.action === 'planning' && household?.familyPlan?.year === life.year) return 'You already discussed your plans this year.';
  return null;
}

export function applyHousehold(life: Life, action: HouseholdAction) {
  const person = findContact(life, action.person);
  if (!person) return 'This person is unavailable.';
  const issue = householdIssue(life, person, action);
  if (issue) return issue;
  const timeTogether = action.action === 'vacation' || action.action === 'anniversary';
  const occasion = { key: timeTogether ? 'family-time' : `household:${action.action}`, location: timeTogether ? 'local' : 'remote',
    demanding: timeTogether } as const;
  const unavailable = timeTogether || action.action === 'custody-visit' ? availability(life, person, occasion) : null;
  const returns = socialReturn(life, person.id, occasion.key);
  if (timeTogether || action.action === 'custody-visit') trackConnection(life, person.id, occasion.key);
  if (unavailable) {
    recordNotice(life, 'family', 'Maybe Another Time', `I reached out to ${person.name}. ${unavailable.reason}`);
    return null;
  }
  const profile = ensureNpc(life, person);
  const random = npcRandom(life, `household:${person.id}:${action.action}`, life.year);
  const agreement = relationshipSatisfaction(life, person) * .69 + profile.traits.empathy * .25 + (profile.traits.loyalty - 50) * .1;
  const accepted = action.action === 'separate' || action.action === 'withdraw' || action.action === 'planning' || random.next() * 100 < agreement;
  if (!accepted) {
    recordNotice(life, 'family', 'Different Priorities', `${person.name} heard me out and wanted more time before changing our plans.`);
    return null;
  }
  if (action.action === 'custody-visit') {
    const child = findContact(life, action.child)!;
    life.usedActions.push(custodyVisitKey(child.id));
    const playerTravels = !childStaysWithPlayer(life, child.id);
    const cost = visitFee(life, child);
    if (playerTravels) {
      postTransaction(life, `Travel to visit ${child.name}`, -cost, 'relationships');
      stateFor(life, child.id).visit = { year: life.year, city: child.city };
      const benefit = socialReturn(life, child.id, 'connection:visit');
      trackConnection(life, child.id, 'connection:visit');
      if (benefit >= .6) meaningfulTime(life, child, 'support', 3);
      else successfulContact(life, child);
    } else profile.savings -= cost;
    const story = playerTravels ? `${person.name} and I made time for me to visit ${child.name} in ${child.city}.` :
      `${person.name} paid their own travel costs and came to see ${child.name} in ${child.city}.`;
    remember(life, child, story);
    recordNotice(life, 'family', 'A Visit With Family', story);
    return null;
  }
  if (action.action === 'custody') {
    const child = findContact(life, action.child)!;
    life.social.custody![child.id] = { other: person.id, residence: action.residence, since: life.year };
    if (life.livingLaw?.childPlacement[child.id]) {
      const remaining = { ...life.livingLaw.childPlacement };
      delete remaining[child.id];
      life.livingLaw.childPlacement = remaining;
    }
    reconcileCustody(life);
    recordNotice(life, 'family', 'Co-parenting Agreement', `${person.name} and I agreed that ${child.name} would ${action.residence === 'shared' ? 'share time between our homes' : action.residence === 'player' ? 'live primarily with me' : 'live primarily with them'}.`);
    return null;
  }
  const household = householdFor(life, person);
  let story: string;
  if (action.action === 'contributions') {
    household.contribution = action.arrangement;
    story = `I agreed with ${person.name} to use the ${action.arrangement} household contribution arrangement.`;
  } else if (action.action === 'together' || action.action === 'separate') {
    household.living = action.action;
    story = `${person.name} and I would ${action.action === 'together' ? 'share a home' : 'keep separate homes'} for now.`;
    reconcileCustody(life);
    if (action.action === 'separate') relationshipEpisode(life, person.id, 'separation', -6, story);
  } else if (action.action === 'deposit') {
    const partner = Math.min(Math.max(0, profile.savings - profile.commitments), action.amount);
    household.savings.player += -postTransaction(life, 'My contribution to joint savings', -action.amount, 'relationships');
    household.savings.partner += partner;
    profile.savings -= partner;
    story = partner === action.amount
      ? `${person.name} and I deposited equal shares into joint savings and recorded our separate contributions.`
      : `${person.name} and I deposited what we could and recorded our separate contributions.`;
  } else if (action.action === 'withdraw') {
    household.savings.player -= postTransaction(life, 'Withdrawal of my joint savings contributions', action.amount, 'relationships');
    story = `I withdrew part of my contributions to joint savings and told ${person.name}.`;
  } else if (action.action === 'share-asset') {
    const asset = ownedAssets(life).find(({ ownershipId }) => ownershipId === action.asset)!;
    const basis = assetSaleQuote(life, asset).proceeds;
    const contribution = postTransaction(life, `${person.name} purchased a share of ${assetById.get(asset.id)!.name}`, Math.ceil(basis / 2), 'relationships');
    if (!contribution) return 'The share could not be recorded.';
    profile.savings -= contribution;
    life.social.jointTitles = [...(life.social.jointTitles ?? []), { asset: asset.ownershipId, partner: person.id, basis, contribution }];
    story = `We recorded ${person.name}’s cash contribution and added them to the title.`;
  } else if (action.action === 'planning') {
    const ready = familyPlanningWillingness(life, person) >= 52;
    household.familyPlan = { year: life.year, answer: ready ? 'ready' : 'wait' };
    story = ready ? `${person.name} felt ready to plan for a child if we both wanted that.` : `${person.name} wanted to wait. We talked through health, money, and our other commitments.`;
  } else if (action.action === 'responsibilities') {
    household.duties = profile.commitments > 3000 ? 'player' : (life.career.current?.hours ?? 0) > 42 ? 'partner' : 'shared';
    story = `${person.name} and I made a plan for chores, appointments, and childcare around our schedules.`;
  } else if (action.action === 'vacation') {
    postTransaction(life, 'Family vacation', -householdVacationFee, 'leisure');
    story = `I took a short family vacation with ${person.name}. We made time away from our routines.`;
  } else if (action.action === 'anniversary') story = `${person.name} and I celebrated our anniversary and remembered what had brought us together.`;
  else {
    if (profile.traits.ambition >= 72 && (life.career.current?.hours ?? 0) >= 45) openConcern(life, person.id, 'workload', 32);
    story = `${person.name} told me what they want from their career and how we could make room for both of our plans.`;
  }
  if (timeTogether && returns >= .6) meaningfulTime(life, person, 'time', 4);
  else if (timeTogether) successfulContact(life, person);
  if (action.action === 'vacation' && returns >= .6) relationshipEpisode(life, person.id, 'support', 12, story);
  remember(life, person, story);
  recordNotice(life, 'family', 'Household Plans', story);
  return null;
}
