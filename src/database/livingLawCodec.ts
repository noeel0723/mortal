import { custodialRange, justicePolicy, offenseFor } from '../data/crimes.ts';
import { programById } from '../data/academics.ts';
import { countryOf, isCity, isCountryId } from '../data/geography.ts';
import { civilFee, civilId } from '../engine/civilJustice.ts';
import type { CivilCase, LegalLocation, LivingLawReceipt, NpcLegalCase, VictimIncident } from '../engine/livingLawTypes.ts';
import { victimKinds } from '../engine/livingLawTypes.ts';
import { historicalCountry } from '../engine/internationalWorld.ts';
import { emptyLivingLaw } from '../engine/legalStatus.ts';
import { visitMethods } from '../engine/prisonTypes.ts';
import { supervisionUntil } from '../engine/prisonState.ts';
import type { TransactionCategory } from '../engine/financeTypes.ts';
import type { Contact, Life } from '../engine/types.ts';

const object = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const label = (value: unknown) => typeof value === 'string' && value.length > 0;
const categories = ['victim-loss', 'victim-compensation', 'civil-legal'] as const;
type Receipt = { year: number; amount: number; category: TransactionCategory };
const receiptKey = (ref: string, purpose: LivingLawReceipt['purpose'], sequence = 1) => `${ref}:${purpose}:${sequence}`;

function location(life: Life, entry: LegalLocation, min = life.character.birthYear) {
  return object(entry) && integer(entry.year, min, life.year) && isCity(entry.city) && isCountryId(entry.country) && countryOf(entry.city) === entry.country;
}

function inHistoricalCountry(life: Life, entry: LegalLocation) {
  return historicalCountry(life, entry.year) === entry.country || !!life.international?.moves.some((move) =>
    move.year === entry.year && countryOf(move.origin) === entry.country);
}

function validNpcCase(life: Life, entry: NpcLegalCase, known: ReadonlyMap<string, Contact>) {
  if (!location(life, entry) || entry.id !== `npc-law-${entry.year}` || !label(entry.person) ||
    (!known.has(entry.person) && !life.social.profiles[entry.person])) return false;
  const offense = offenseFor(entry.offense);
  const thresholds = justicePolicy(entry.country);
  if (!offense || !integer(entry.age, Math.max(15, offense.minAge), 130) ||
    (custodialRange(offense) && entry.age < thresholds.adulthood) ||
    (entry.known !== undefined && !integer(entry.known, entry.year, life.year))) return false;
  if (entry.stage !== 'resolved') return (entry.stage === 'incident' || entry.stage === 'encounter' || entry.stage === 'charged') &&
    entry.verdict === undefined && entry.custody === undefined && entry.fine === undefined && entry.resolved === undefined &&
    (entry.stage !== 'charged' || entry.age >= thresholds.adulthood && entry.year < life.year);
  if (!integer(entry.resolved, entry.year, life.year) || !entry.verdict ||
    !['unsuccessful', 'no-proceedings', 'warning', 'diversion', 'dismissed', 'acquitted', 'convicted'].includes(entry.verdict)) return false;
  if (entry.verdict !== 'convicted') return entry.fine === undefined && entry.custody === undefined &&
    (entry.verdict !== 'diversion' || entry.age >= thresholds.responsibility && entry.age < thresholds.adulthood);
  if (entry.age < thresholds.adulthood || !entry.fine || !object(entry.fine) ||
    !integer(entry.fine.due, 1, 25000) || !integer(entry.fine.paid, 0, entry.fine.due)) return false;
  const custody = entry.custody;
  if (custody === undefined) return true;
  if (!object(custody) || !custodialRange(offense) || custody.admitted !== entry.resolved || !integer(custody.duration, 2, 25) ||
    !label(custody.facility) || !label(custody.previousOccupation)) return false;
  const study = custody.interruptedStudy;
  if (study !== undefined) {
    const program = object(study) && programById.get(study.program);
    if (!program || !integer(study.started, life.character.birthYear, custody.admitted) ||
      study.graduation !== study.started + program.duration || study.graduation <= custody.admitted ||
      (study.grades !== undefined && !integer(study.grades, 0, 100))) return false;
  }
  if (custody.petCare !== undefined && (!object(custody.petCare) || Object.entries(custody.petCare).some(([pet, carer]) =>
    !life.pets?.records.some(({ id }) => id === pet) || typeof carer !== 'string' ||
    carer !== 'boarding' && (!known.has(carer) && !life.social.profiles[carer])))) return false;
  const end = custody.admitted + custody.duration;
  if (custody.exit === undefined) return end > life.year && known.get(entry.person)?.alive === true;
  return object(custody.exit) && integer(custody.exit.year, custody.admitted + 1, Math.min(end, life.year)) &&
    (custody.exit.reason === 'completed' ? custody.exit.year === end : custody.exit.reason === 'death');
}

function validVictim(life: Life, entry: VictimIncident, npc: ReadonlyMap<string, NpcLegalCase>, receipts: Map<string, Receipt>) {
  if (!location(life, entry) || !inHistoricalCountry(life, entry) || entry.id !== `victim-${entry.year}` ||
    entry.age !== entry.year - life.character.birthYear || entry.age < 12 || !victimKinds.includes(entry.kind) ||
    !integer(entry.loss, 0, 4500) || !integer(entry.healthLoss, 0, 5) ||
    (entry.kind === 'assault' ? entry.age < 18 : entry.healthLoss !== 0)) return false;
  const monetary = entry.kind === 'fraud' || entry.kind === 'theft';
  if (monetary ? entry.loss < 1 : entry.loss !== 0) return false;
  if (entry.kind === 'vehicle' || entry.kind === 'property') {
    const asset = life.property.owned.find(({ ownershipId }) => ownershipId === entry.asset);
    if (!asset || asset.year > entry.year || !integer(entry.damage, 3, 6) || (entry.kind === 'vehicle' && asset.reliability === null)) return false;
  } else if (entry.asset !== undefined || entry.damage !== undefined) return false;
  if (entry.loss) receipts.set(receiptKey(entry.id, 'loss'), { year: entry.year, amount: -entry.loss, category: 'victim-loss' });
  const linked = entry.npcCase && npc.get(entry.npcCase);
  if (entry.npcCase !== undefined && (!linked || !monetary || linked.city !== entry.city || linked.year !== entry.year ||
    !['fraud', 'shoplifting', 'petty-theft', 'pickpocketing'].includes(linked.offense))) return false;
  const report = entry.report;
  if (report === undefined) return true;
  if (!object(report) || !integer(report.year, entry.year, life.year)) return false;
  if (report.status === 'declined' || report.status === 'pending') return report.resolved === undefined && report.offender === undefined && report.recovered === undefined;
  if (!integer(report.resolved, report.year + 1, life.year)) return false;
  if (report.status === 'identified') return !!linked && linked.verdict === 'convicted' && linked.person === report.offender &&
    linked.resolved! <= report.resolved && report.recovered === undefined;
  if (report.status !== 'closed' || report.offender !== undefined || !integer(report.recovered, 0, linked ? 0 : Math.floor(entry.loss * .4))) return false;
  if (report.recovered) receipts.set(receiptKey(entry.id, 'recovery'), { year: report.resolved, amount: report.recovered, category: 'victim-compensation' });
  return true;
}

function validCivil(life: Life, entry: CivilCase, receipts: Map<string, Receipt>) {
  if (!location(life, entry) || typeof entry.origin !== 'string' || !label(entry.person) || entry.id !== civilId(entry.origin) ||
    !integer(entry.amount, 1, 4600) || !integer(entry.proposal, 1, entry.amount) ||
    !integer(entry.strength, 1, 100) || !Array.isArray(entry.payments)) return false;
  const law = life.livingLaw!;
  if (entry.direction === 'claimant') {
    const source = law.victims.find(({ id }) => id === entry.origin);
    if (!source || source.report?.status !== 'identified' || source.report.offender !== entry.person ||
      source.city !== entry.city || source.report.resolved! > entry.year || source.loss - (source.report.recovered ?? 0) !== entry.amount) return false;
  } else {
    const source = law.npcLosses.find(({ id }) => id === entry.origin);
    if (entry.direction !== 'respondent' || !source || source.city !== entry.city || source.year !== entry.year ||
      source.person !== entry.person || source.loss !== entry.amount) return false;
  }
  const { response, result, counsel, stage } = entry;
  if (stage === 'settlement') return response === undefined && result === undefined && counsel === undefined && entry.payments.length === 0;
  if (!response || !object(response) || !integer(response.year, entry.year, life.year)) return false;
  if (counsel !== undefined) {
    if (!object(counsel) || response.choice !== 'decline' || counsel.fee !== civilFee ||
      !integer(counsel.year, response.year, result?.year ?? life.year)) return false;
    receipts.set(receiptKey(entry.id, 'fee'), { year: counsel.year, amount: -counsel.fee, category: 'civil-legal' });
  }
  if (stage === 'hearing') return response.choice === 'decline' && result === undefined && entry.payments.length === 0;
  if (stage !== 'closed' || !result || !object(result) || !integer(result.year, response.year, life.year)) return false;
  if (result.outcome === 'settled') {
    if (response.choice !== 'accept' || result.award !== entry.proposal || result.year !== response.year) return false;
  } else {
    if (response.choice !== 'decline' || !['dismissed', 'partial', 'upheld'].includes(result.outcome) ||
      result.award !== (result.outcome === 'dismissed' ? 0 : result.outcome === 'partial' ? Math.max(1, Math.floor(entry.amount * .55)) : entry.amount)) return false;
  }
  let remaining = result.award;
  let year = result.year;
  for (const [index, payment] of entry.payments.entries()) {
    if (!object(payment) || !integer(payment.year, year, life.year) || !integer(payment.amount, 1, remaining)) return false;
    remaining -= payment.amount;
    year = payment.year;
    receipts.set(receiptKey(entry.id, 'award', index + 1), { year, amount: entry.direction === 'claimant' ? payment.amount : -payment.amount, category: 'civil-legal' });
  }
  return true;
}

export function validateLivingLaw(life: Life, contacts: readonly Contact[]) {
  const state = life.livingLaw === undefined ? emptyLivingLaw() : life.livingLaw;
  if (!object(state) || !Array.isArray(state.npcCases) || !Array.isArray(state.victims) || !Array.isArray(state.npcLosses) ||
    !Array.isArray(state.civil) || !Array.isArray(state.contact) || !Array.isArray(state.parole) ||
    !Array.isArray(state.relief) || !object(state.childPlacement) ||
    (state.lastYear !== undefined && !integer(state.lastYear, life.character.birthYear, life.year))) return false;
  const known = new Map(contacts.map((person) => [person.id, person]));
  const receipts = new Map<string, Receipt>();
  const npc = new Map<string, NpcLegalCase>();
  const latest = new Map<string, NpcLegalCase>();
  let year = life.character.birthYear - 1;
  for (const entry of state.npcCases) {
    if (!validNpcCase(life, entry, known) || entry.year <= year) return false;
    const previous = latest.get(entry.person);
    if (previous && (previous.resolved === undefined || previous.resolved > entry.year ||
      (previous.custody && (!previous.custody.exit || previous.custody.exit.year > entry.year)))) return false;
    latest.set(entry.person, entry);
    npc.set(entry.id, entry);
    year = entry.year;
  }
  year = life.character.birthYear - 1;
  for (const entry of state.victims) {
    if (!validVictim(life, entry, npc, receipts) || entry.year <= year) return false;
    year = entry.year;
  }
  year = life.character.birthYear - 1;
  for (const source of state.npcLosses) {
    if (!location(life, source, year + 1) || !inHistoricalCountry(life, source) || source.id !== `npc-loss-${source.year}` ||
      !label(source.person) || (!known.has(source.person) && !life.social.profiles[source.person]) || !integer(source.loss, 300, 4600)) return false;
    year = source.year;
  }
  if (life.livingLaw !== undefined) {
    const origins = new Set<string>();
    let next = life.character.birthYear;
    for (const entry of state.civil) {
      if (!validCivil(life, entry, receipts) || origins.has(entry.origin) || entry.year < next) return false;
      origins.add(entry.origin);
      next = entry.result?.year ?? Infinity;
    }
    if (state.npcLosses.some(({ id }) => !origins.has(id))) return false;
  }
  const contactIds = new Set<string>();
  const contactCount = new Map<number, number>();
  for (const item of state.contact) {
    if (!object(item)) return false;
    const legalCase = npc.get(item.caseId);
    const custody = legalCase?.custody;
    const id = `${item.caseId}:${item.year}:${item.method}`;
    const count = (contactCount.get(item.year) ?? 0) + 1;
    if (!custody || legalCase?.known === undefined || !integer(item.year, Math.max(custody.admitted, legalCase.known), life.year) ||
      (custody.exit && item.year >= custody.exit.year) || !visitMethods.includes(item.method) || typeof item.accepted !== 'boolean' ||
      contactIds.has(id) || count > 3) return false;
    contactIds.add(id);
    contactCount.set(item.year, count);
  }
  const paroleIds = new Set<string>();
  for (const item of state.parole) {
    if (!object(item) || !Array.isArray(item.reviews) || paroleIds.has(item.sentence)) return false;
    const record = life.prison?.records.find(({ sentence }) => sentence === item.sentence);
    const end = record && supervisionUntil(life, record);
    if (!record?.exit || end === undefined) return false;
    if (item.completed !== undefined && (!object(item.completed) || !integer(item.completed.year, record.exit.year, Math.min(end, life.year)) ||
      (item.completed.reason === 'completed' ? item.completed.year !== end :
        !(item.completed.reason === 'death' && !!life.character.causeOfDeath && item.completed.year === life.year)))) return false;
    const reviews = new Set<string>();
    for (const review of item.reviews) {
      if (!object(review)) return false;
      const result = life.justice?.cases.find(({ id }) => id === review.caseId)?.result;
      if (reviews.has(review.caseId) || result?.verdict !== 'convicted' || result.year !== review.year ||
        !integer(review.year, record.exit.year, end - 1)) return false;
      reviews.add(review.caseId);
    }
    paroleIds.add(item.sentence);
  }
  const reliefIds = new Set<string>();
  for (const item of state.relief) {
    if (!object(item) || typeof item.granted !== 'boolean' || reliefIds.has(item.caseId)) return false;
    const legalCase = life.justice?.cases.find(({ id }) => id === item.caseId);
    const incident = life.justice?.incidents.find(({ id }) => id === legalCase?.incident);
    if (legalCase?.track !== 'adult' || legalCase.result?.verdict !== 'convicted' || (offenseFor(incident?.offense)?.severity ?? 5) > 3 ||
      !integer(item.year, legalCase.result.year + 4, life.year)) return false;
    reliefIds.add(item.caseId);
  }
  if (Object.entries(state.childPlacement).some(([id, guardian]) => !Object.hasOwn(life.social.children, id) ||
    typeof guardian !== 'string' || (!known.has(guardian) && !life.social.profiles[guardian])) ||
    (state.minorCare !== undefined && (life.character.age >= 18 || typeof state.minorCare !== 'string' ||
      state.minorCare !== 'family-services' && !known.has(state.minorCare)))) return false;
  for (const record of life.prison?.records ?? []) for (const inmate of record.inmates) {
    if (inmate.reintegrated !== undefined && (!integer(inmate.reintegrated, inmate.release, life.year) || inmate.deceased ||
      !life.social.people.some(({ id }) => id === inmate.person.id) || life.social.profiles[inmate.person.id]?.born !== inmate.born)) return false;
  }
  for (const item of life.transactions) {
    if (!categories.some((category) => category === item.category) && item.detail?.kind !== 'living-law') continue;
    const detail = item.detail;
    if (detail?.kind !== 'living-law' || !label(detail.ref) || !integer(detail.sequence, 1) || item.incomeSources !== undefined) return false;
    const key = receiptKey(detail.ref, detail.purpose, detail.sequence);
    const receipt = receipts.get(key);
    if (!receipt || receipt.category !== item.category || receipt.amount !== item.amount || receipt.year !== item.year) return false;
    receipts.delete(key);
  }
  if (receipts.size) return false;
  life.livingLaw = state;
  return true;
}
