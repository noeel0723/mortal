import { countryOf } from '../data/geography.ts';
import { money } from '../i18n/en.ts';
import { recordNotice } from './eventNotices.ts';
import { record } from './journal.ts';
import { worldForCity } from './internationalWorld.ts';
import { activeNpcCustody, civilRemaining } from './legalStatus.ts';
import type { CivilCase, LivingLawAction, NpcLegalCase, VictimIncident } from './livingLawTypes.ts';
import { victimKinds } from './livingLawTypes.ts';
import { allContacts, ensureNpc, isFamily, npcRandom } from './npcs.ts';
import { livingLawState } from './npcJustice.ts';
import { activePrison } from './prisonState.ts';
import { localExpense } from './pricing.ts';
import { currentAssetValue, isHouse, ownedAssets, upkeepQuote } from './property.ts';
import { findContact } from './school.ts';
import type { Life } from './types.ts';

export const victimTitles = { theft: 'Personal Theft', property: 'Property Damage', fraud: 'Financial Deception',
  harassment: 'Public Harassment', assault: 'Assault', vehicle: 'Vehicle Damage' } as const;
export const activeCivilCase = (life: Life) => life.livingLaw?.civil.find(({ stage }) => stage !== 'closed');
export const civilFee = 1200;
export const civilId = (origin: string) => `civil-${origin}`;
export const civilClaimAmount = (entry: VictimIncident) => entry.loss + (entry.damageEstimate ?? 0) - (entry.report?.recovered ?? 0);
export const civilCounselFee = (entry: CivilCase) => entry.feeQuote ?? civilFee;
export const propertyOffenses = ['vandalism', 'serious-property-damage'];
const cashOffenses = ['fraud', 'shoplifting', 'petty-theft', 'pickpocketing'];
const feeQuote = (life: Life, city: CivilCase['city'], amount: number) =>
  Math.max(1, Math.min(1800, Math.floor(amount / 4), localExpense(worldForCity(life, city), city, 750)));

function civilUnavailable(life: Life, entry: CivilCase): NonNullable<CivilCase['terminal']>['reason'] | undefined {
  if (life.character.causeOfDeath) return 'player-deceased';
  const person = findContact(life, entry.person);
  if (!person) return 'participant-unavailable';
  if (!person.alive) return 'participant-deceased';
}

export function closeUnavailableCivil(life: Life) {
  const law = livingLawState(life);
  for (const entry of law.civil) {
    const reason = civilUnavailable(life, entry);
    if (!reason || entry.terminal || entry.stage === 'closed' && civilRemaining(entry) === 0) continue;
    storeCivil(life, { ...entry, stage: 'closed', terminal: { year: life.year, reason },
      result: entry.result ?? { year: life.year, outcome: 'terminated', award: 0 } });
    if (!life.character.causeOfDeath) record(life, 'community', entry.result ?
      'Collection on the civil award ended because the other party was no longer available.' :
      'The civil dispute ended without a ruling because the other party was no longer available.');
  }
  if (life.character.causeOfDeath) law.victims = law.victims.map<VictimIncident>((entry) => entry.report?.status === 'pending' ?
    { ...entry, report: { ...entry.report, status: 'terminated', resolved: life.year } } : entry);
}

function storeCivil(life: Life, updated: CivilCase) {
  const state = livingLawState(life);
  state.civil = state.civil.map((entry) => entry.id === updated.id ? updated : entry);
}

function recordAward(life: Life, entry: CivilCase) {
  const remaining = civilRemaining(entry);
  const person = findContact(life, entry.person);
  if (entry.direction !== 'claimant' || remaining < 1 || entry.terminal || life.character.causeOfDeath || !person?.alive) return;
  const profile = ensureNpc(life, person);
  const amount = Math.min(remaining, profile.savings, Number.MAX_SAFE_INTEGER - life.character.bank);
  if (amount <= 0) return;
  profile.savings -= amount;
  storeCivil(life, { ...entry, payments: [...entry.payments, { year: life.year, amount }] });
  record(life, 'finance', `I received ${money(amount)} from ${person.name} toward the civil award.`, { bank: amount }, 'civil-legal',
    undefined, { kind: 'living-law', ref: entry.id, purpose: 'award', sequence: entry.payments.length + 1 });
}

export function advanceCivilFinance(life: Life) {
  closeUnavailableCivil(life);
  for (const entry of life.livingLaw?.civil ?? []) {
    if (entry.direction === 'claimant' && entry.result && !entry.terminal && civilRemaining(entry) > 0 &&
      entry.payments.at(-1)?.year !== life.year) recordAward(life, entry);
  }
}

function resolveReports(life: Life) {
  const law = livingLawState(life);
  law.victims = law.victims.map<VictimIncident>((entry) => {
    const report = entry.report;
    if (report?.status !== 'pending' || report.year >= life.year) return entry;
    const linked = law.npcCases.find(({ id }) => id === entry.npcCase);
    if (linked && linked.stage !== 'resolved' && life.year - report.year < 3) return entry;
    if (linked?.verdict === 'convicted' && findContact(life, linked.person)?.alive) {
      law.npcCases = law.npcCases.map((item) => item === linked && item.known === undefined ? { ...item, known: life.year } : item);
      record(life, 'community', `The inquiry into my ${victimTitles[entry.kind].toLowerCase()} identified a responsible party after the court’s decision.`);
      return { ...entry, report: { ...report, status: 'identified', resolved: life.year, offender: linked.person } };
    }
    const random = npcRandom(life, `justice:report:${entry.id}`, report.year);
    const recovered = !linked && entry.loss > 0 && random.integer(1, 100) <= 28 ?
      Math.min(Math.floor(entry.loss * .4), 2400, Number.MAX_SAFE_INTEGER - life.character.bank) : 0;
    record(life, 'community', recovered ? `The inquiry closed after authorities recovered ${money(recovered)} of my documented loss.` :
      `The police closed my ${victimTitles[entry.kind].toLowerCase()} report without identifying a responsible party.`,
      recovered ? { bank: recovered } : {}, 'victim-compensation', undefined,
      recovered ? { kind: 'living-law', ref: entry.id, purpose: 'recovery', sequence: 1 } : undefined);
    return { ...entry, report: { ...report, status: 'closed', resolved: life.year, recovered } };
  });
}

function victimEvent(life: Life, npcCase?: NpcLegalCase) {
  if (life.character.age < 12 || life.travel?.active || activePrison(life)) return;
  const law = livingLawState(life);
  if (life.year - (law.victims.at(-1)?.year ?? -Infinity) < 2) return;
  const random = npcRandom(life, 'justice:victim:annual', life.year);
  const city = life.character.city;
  const property = ownedAssets(life).filter((asset) => asset.city === city && asset.condition >= 6);
  const cash = life.character.bank;
  const localNpc = npcCase?.stage === 'encounter' && npcCase.city === city && !isFamily(life, npcCase.person) &&
    (cashOffenses.includes(npcCase.offense) && cash >= 400 || propertyOffenses.includes(npcCase.offense) && property.length > 0) &&
    random.next() < .36 ? npcCase : undefined;
  if (!localNpc && random.next() > .04) return;
  const kinds = victimKinds.filter((kind) => {
    if (kind === 'fraud' || kind === 'theft') return cash >= 400;
    if (kind === 'vehicle') return property.some((asset) => !isHouse(asset));
    if (kind === 'property') return property.length > 0;
    return kind !== 'assault' || life.character.age >= 18;
  });
  const linkedAsset = localNpc && propertyOffenses.includes(localNpc.offense) ? random.pick(property) : undefined;
  const linkedKind = localNpc && (linkedAsset ? isHouse(linkedAsset) ? 'property' : 'vehicle' :
    localNpc.offense === 'fraud' ? 'fraud' : 'theft');
  const kind = linkedKind || kinds[random.integer(0, kinds.length - 1)]!;
  const asset = linkedAsset ?? (kind === 'vehicle' ? property.find((item) => !isHouse(item)) : kind === 'property' ? property[0] : undefined);
  const damage = asset ? random.integer(3, 6) : 0;
  const damageEstimate = asset ? Math.max(1, Math.min(4600, Math.round(Math.min(
    upkeepQuote(life, asset, isHouse(asset) ? 'maintain' : 'repair'), currentAssetValue(life, asset) * .15) * damage / 10))) : 0;
  if (asset && damage) life.property.owned = life.property.owned.map((item) => item === asset ?
    { ...item, condition: item.condition - damage } : item);
  const loss = kind === 'theft' || kind === 'fraud' ? Math.min(cash, random.integer(350, 4500)) : 0;
  const healthLoss = kind === 'assault' ? Math.min(5, Math.max(0, life.character.attributes.health - 1)) : 0;
  const id = `victim-${life.year}`;
  const incident: VictimIncident = { id, year: life.year, city, country: countryOf(city), age: life.character.age, kind,
    loss, healthLoss, ...(asset && { asset: asset.ownershipId, damage, damageEstimate }), ...(localNpc && { npcCase: localNpc.id }) };
  law.victims = [...law.victims, incident];
  record(life, 'community', loss ? `I lost ${money(loss)} in an incident involving ${victimTitles[kind].toLowerCase()}.` :
    asset ? `I found damage to my ${kind === 'vehicle' ? 'vehicle' : 'property'} and recorded the condition.` :
      kind === 'assault' ? 'I was hurt in an incident in public and made a record of what happened.' :
        'I experienced harassment in public and made a record of the incident.',
  { bank: -loss, health: -healthLoss, stress: 4, happiness: -2 }, 'victim-loss', undefined,
  loss ? { kind: 'living-law', ref: id, purpose: 'loss', sequence: 1 } : undefined);
  recordNotice(life, 'decision', 'Victim Incident', 'I can decide whether to report the incident from the Justice directory.');
}

function civilEvent(life: Life) {
  if (life.character.age < 18 || life.travel?.active || activePrison(life) || activeCivilCase(life)) return;
  const law = livingLawState(life);
  const random = npcRandom(life, 'justice:civil:annual', life.year);
  if (random.next() >= .022 || law.npcLosses.at(-1)?.year === life.year) return;
  const people = allContacts(life).filter((candidate) => candidate.alive && candidate.city === life.character.city && candidate.age >= 18 &&
    !activeNpcCustody(life, candidate.id) && ('friend' in candidate && candidate.friend ||
      life.social.romances.some((relationship) => relationship.person === candidate.id && relationship.ended === null)));
  const person = people.length ? random.pick(people) : undefined;
  if (!person) return;
  const profile = ensureNpc(life, person);
  const loss = Math.min(profile.savings, random.integer(1300, 4600));
  if (loss < 300) return;
  profile.savings -= loss;
  const source = { id: `npc-loss-${life.year}`, person: person.id, year: life.year, city: person.city, country: countryOf(person.city), loss,
    responsibility: 'shared-property-accident' as const };
  law.npcLosses = [...law.npcLosses, source];
  law.civil = [...law.civil, { id: civilId(source.id), origin: source.id, direction: 'respondent', person: person.id, year: source.year,
    country: source.country, city: source.city, amount: loss, proposal: Math.round(loss * .65), strength: random.integer(42, 73),
    stage: 'settlement', payments: [], feeQuote: feeQuote(life, source.city, loss) }];
  recordNotice(life, 'decision', 'Civil Dispute', `I accidentally damaged belongings that ${person.name} and I were using together. They paid ${money(loss)} for repairs and filed a claim.`);
}

export function advanceVictimsAndCivil(life: Life, npcCase?: NpcLegalCase, allowNewIncidents = true) {
  resolveReports(life);
  if (!allowNewIncidents) return;
  victimEvent(life, npcCase);
  if (life.livingLaw?.victims.at(-1)?.year !== life.year) civilEvent(life);
}

export function civilClaimIssue(life: Life, victim: VictimIncident) {
  if (life.character.age < 18) return 'Civil claims open at age 18.';
  if (activeCivilCase(life)) return 'Finish the existing civil dispute first.';
  if (life.livingLaw?.civil.some(({ origin }) => origin === victim.id)) return 'This loss already has a civil case.';
  if (victim.report?.status !== 'identified' || !findContact(life, victim.report.offender)?.alive || civilClaimAmount(victim) <= 0) {
    return 'A claim requires a documented financial loss and a verified responsible party.';
  }
}

export function performCivilAction(life: Life, action: Extract<LivingLawAction, { type: 'victim-report' | `civil-${string}` }>) {
  const law = livingLawState(life);
  if (action.type === 'victim-report') {
    const incident = law.victims.find(({ id }) => id === action.id);
    if (!incident || incident.report || (action.choice !== 'report' && action.choice !== 'decline')) return 'This report decision is unavailable.';
    law.victims = law.victims.map<VictimIncident>((item) => item !== incident ? item : { ...item,
      report: { status: action.choice === 'report' ? 'pending' : 'declined', year: life.year } });
    record(life, 'community', action.choice === 'report' ? `I filed a report about the incident in ${incident.city}.` : 'I decided not to file a police report.');
    return;
  }
  if (action.type === 'civil-file') {
    const victim = law.victims.find(({ id }) => id === action.origin);
    if (!victim || action.confirmed !== true) return 'Confirm a documented civil claim.';
    const issue = civilClaimIssue(life, victim);
    if (issue) return issue;
    const person = findContact(life, victim.report?.offender)!;
    const amount = civilClaimAmount(victim);
    const random = npcRandom(life, `civil:claim:${victim.id}`, victim.year);
    law.civil = [...law.civil, { id: civilId(victim.id), origin: victim.id, direction: 'claimant', person: person.id,
      city: victim.city, country: victim.country, year: life.year, amount,
      proposal: Math.max(1, Math.min(amount, Math.round(amount * .6))), strength: random.integer(55, 85), stage: 'settlement', payments: [],
      feeQuote: feeQuote(life, victim.city, amount) }];
    record(life, 'community', `I filed a civil claim for my documented financial loss in ${victim.city}.`);
    return;
  }
  const entry = law.civil.find(({ id }) => id === action.id);
  if (!entry) return 'This civil dispute is unavailable.';
  if (entry.terminal || civilUnavailable(life, entry)) return 'The parties are no longer available for this dispute.';
  if (action.type === 'civil-payment') {
    const remaining = civilRemaining(entry);
    if (entry.direction !== 'respondent' || !entry.result || entry.payments.length !== action.expected ||
      !Number.isSafeInteger(action.amount) || action.amount < 1 || action.amount > Math.min(remaining, life.character.bank)) {
      return 'Review the remaining award and enter an affordable payment.';
    }
    const payee = findContact(life, entry.person);
    if (!payee?.alive) return 'The recipient’s financial record is unavailable.';
    const profile = ensureNpc(life, payee);
    if (action.amount > Number.MAX_SAFE_INTEGER - profile.savings) return 'The recipient cannot accept this amount.';
    profile.savings += action.amount;
    storeCivil(life, { ...entry, payments: [...entry.payments, { year: life.year, amount: action.amount }] });
    record(life, 'finance', `I paid ${money(action.amount)} toward a civil award.`, { bank: -action.amount }, 'civil-legal',
      undefined, { kind: 'living-law', ref: entry.id, purpose: 'award', sequence: entry.payments.length + 1 });
    return;
  }
  if (entry.stage === 'closed') return 'This dispute has already been resolved.';
  if (action.type === 'civil-counsel') {
    const fee = civilCounselFee(entry);
    if (entry.stage !== 'hearing' || entry.counsel || action.confirmed !== true || life.character.bank < fee) {
      return 'Counsel is unavailable or the quoted fee is unaffordable.';
    }
    storeCivil(life, { ...entry, counsel: { year: life.year, fee } });
    record(life, 'finance', 'I paid a representative for my civil hearing.', { bank: -fee }, 'civil-legal',
      undefined, { kind: 'living-law', ref: entry.id, purpose: 'fee', sequence: 1 });
    return;
  }
  if (action.type === 'civil-settlement') {
    if (entry.stage !== 'settlement' || action.confirmed !== true || (action.choice !== 'accept' && action.choice !== 'decline')) {
      return 'This settlement proposal is no longer available.';
    }
    const response = { year: life.year, choice: action.choice };
    if (action.choice === 'decline') {
      storeCivil(life, { ...entry, response, stage: 'hearing' });
      record(life, 'community', 'I declined the proposed settlement and the dispute moved to a civil hearing.');
      return;
    }
    const closed: CivilCase = { ...entry, response, stage: 'closed', result: { year: life.year, outcome: 'settled', award: entry.proposal } };
    storeCivil(life, closed);
    record(life, 'community', `We accepted a ${money(entry.proposal)} civil settlement.`);
    recordAward(life, closed);
    return;
  }
  if (entry.stage !== 'hearing') return 'This dispute is not awaiting a hearing.';
  const random = npcRandom(life, `civil:hearing:${entry.id}`, entry.year);
  const roll = random.integer(1, 100);
  const score = entry.strength + (entry.counsel ? entry.direction === 'claimant' ? 5 : -5 : 0);
  const outcome = roll > score + 18 ? 'dismissed' : roll > score - 13 ? 'partial' : 'upheld';
  const award = outcome === 'dismissed' ? 0 : outcome === 'partial' ? Math.max(1, Math.floor(entry.amount * .55)) : entry.amount;
  const closed: CivilCase = { ...entry, stage: 'closed', result: { year: life.year, outcome, award } };
  storeCivil(life, closed);
  record(life, 'community', award ? `The civil hearing resulted in an award of ${money(award)}.` : 'The court dismissed the civil claim.');
  recordAward(life, closed);
}
