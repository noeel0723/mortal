import { annualOffenseLimit, custodialRange, justicePolicy, offenseFor } from '../data/crimes.ts';
import { countryOf, isCity, isCountryId } from '../data/geography.ts';
import { counselTiers, pleas, policeResponses } from '../engine/crimeTypes.ts';
import type { Incident, LegalCase, LegalVerdict } from '../engine/crimeTypes.ts';
import { historicalCountry } from '../engine/internationalWorld.ts';
import { emptyJustice, incidentId, legalCaseId, legalTrack, sentenceFor, verdictTitles } from '../engine/justice.ts';
import { sentenceId } from '../engine/prison.ts';
import type { Contact, Life } from '../engine/types.ts';

const object = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
type Receipt = { amount: number; year: number };

function validTerms(legalCase: LegalCase, incident: Incident) {
  const terms = legalCase.terms;
  const policy = justicePolicy(incident.country);
  const track = legalTrack(incident.age, policy);
  const hasRestitution = incident.completed && !!offenseFor(incident.offense)?.restitution;
  if (!object(terms) || !object(terms.fees) || legalCase.track !== track || terms.adulthood !== policy.adulthood ||
    terms.responsibility !== policy.responsibility || terms.diversion !== policy.juvenileDiversion ||
    (track === 'adult' ? !integer(terms.fine, 1) : terms.fine !== 0) ||
    (hasRestitution ? !integer(terms.restitution, 1) : terms.restitution !== 0)) return false;
  const { fees } = terms;
  if (track === 'child') return Object.keys(fees).length === 0;
  if (track === 'juvenile') return Object.keys(fees).length === 1 && fees.appointed === 0;
  return Object.keys(fees).length === counselTiers.length && fees.self === 0 &&
    (policy.freeAdultCounsel ? fees.appointed === 0 : integer(fees.appointed, 1)) &&
    integer(fees.standard, 1) && integer(fees.experienced, fees.standard);
}

function validStage(life: Life, legalCase: LegalCase, incident: Incident, receipts: Map<string, Receipt>) {
  const { stage, track, police, counsel, plea, result } = legalCase;
  if (!['encounter', 'charged', 'court', 'closed'].includes(stage) ||
    (police !== undefined && !policeResponses.includes(police)) ||
    (track === 'child' && police === 'representation') ||
    (plea !== undefined && (!pleas.includes(plea) || !counsel || track === 'child'))) return false;
  if (counsel !== undefined) {
    if (!object(counsel) || !counselTiers.includes(counsel.tier) || !integer(counsel.fee, 0) || legalCase.terms.fees[counsel.tier] !== counsel.fee ||
      counsel.year !== incident.year) return false;
    if (counsel.fee > 0) receipts.set(`${legalCase.id}:representation`, { amount: counsel.fee, year: counsel.year });
  }
  if (stage !== 'closed') {
    if (result !== undefined || legalCase.support !== undefined || life.character.causeOfDeath || life.travel?.active ||
      incident.year !== life.year || incident.city !== life.character.city) return false;
    if (stage === 'encounter') return police === undefined && counsel === undefined && plea === undefined;
    if (track === 'child' || police === undefined) return false;
    return stage === 'charged' ? plea === undefined : plea !== undefined;
  }
  if (!object(result) || !result || typeof result.verdict !== 'string' ||
    !Object.hasOwn(verdictTitles, result.verdict)) return false;
  const verdict: LegalVerdict = result.verdict;
  if (verdict === 'ended') {
    return !!life.character.causeOfDeath && result.year === life.year && result.year >= incident.year &&
      (police !== undefined || !counsel && !plea);
  }
  if (police === undefined || result.year !== incident.year) return false;
  if (verdict === 'warning' || verdict === 'diversion') {
    return !counsel && !plea && (verdict !== 'diversion' || track !== 'adult' && (track !== 'child' || legalCase.terms.restitution > 0));
  }
  if (verdict === 'dismissed') return plea !== undefined || counsel === undefined;
  if (plea === undefined) return false;
  return verdict === 'convicted' ? track === 'adult' : verdict === 'juvenile-finding' ? track === 'juvenile' : track !== 'child';
}

function validObligations(life: Life, legalCase: LegalCase, incident: Incident, contacts: Map<string, Contact>, receipts: Map<string, Receipt>) {
  const { result, support, terms, track } = legalCase;
  if (!result) return true;
  if (!Array.isArray(result.obligations) || (support !== undefined && !Array.isArray(support))) return false;
  const discharge = result.verdict === 'convicted' && result.sentence === 'discharge';
  const { custody } = result;
  const offense = offenseFor(incident.offense)!;
  if (custody !== undefined && (!object(custody) || track !== 'adult' || result.verdict !== 'convicted' ||
    !custodialRange(offense) || custody.id !== sentenceId(legalCase.id) || !integer(custody.years, 2, 25) ||
    !integer(custody.paroleAfter, 1, custody.years - 1))) return false;
  if (discharge && (terms.restitution !== 0 || offenseFor(incident.offense)?.severity !== 1)) {
    return false;
  }
  const owesRestitution = terms.restitution > 0 && (result.verdict === 'diversion' || result.verdict === 'juvenile-finding' ||
    result.verdict === 'convicted' && !discharge);
  const owesFine = result.verdict === 'convicted' && !discharge;
  if (result.sentence !== sentenceFor(track, result.verdict, owesRestitution, discharge, !!custody) ||
    result.obligations.length !== Number(owesRestitution) + Number(owesFine)) return false;
  const supportYears = new Map<number, NonNullable<LegalCase['support']>[number]>();
  let previousSupportYear = result.year - 1;
  for (const entry of support ?? []) {
    const parent = object(entry) && contacts.get(entry.caregiver);
    if (!parent || !life.social.parents.self?.includes(parent.id) || track === 'adult' || !owesRestitution ||
      !integer(entry.year, previousSupportYear + 1, life.year) || !integer(entry.amount, 0, terms.restitution) ||
      entry.obligation !== `${legalCase.id}-restitution`) return false;
    const born = life.social.profiles[parent.id]?.born;
    if (born === undefined) return false;
    const move = life.international?.moves.find(({ year }) => year === entry.year);
    const countries = [historicalCountry(life, entry.year), ...(move ? [countryOf(move.origin)] : [])];
    if (!countries.some((country) => entry.year - life.character.birthYear < justicePolicy(country).adulthood &&
      entry.year - born >= justicePolicy(country).adulthood)) return false;
    if (entry.amount > 0) supportYears.set(entry.year, entry);
    previousSupportYear = entry.year;
  }
  const kinds = new Set<string>();
  for (const obligation of result.obligations) {
    if (!object(obligation) || (obligation.kind !== 'fine' && obligation.kind !== 'restitution') ||
      (obligation.kind === 'fine' ? !owesFine : !owesRestitution) || kinds.has(obligation.kind) ||
      obligation.id !== `${legalCase.id}-${obligation.kind}` || obligation.amount !== terms[obligation.kind] ||
      !Array.isArray(obligation.payments)) return false;
    kinds.add(obligation.kind);
    let remaining = obligation.amount;
    let lastYear = result.year;
    for (const [index, payment] of obligation.payments.entries()) {
      if (!object(payment) || !integer(payment.amount, 1, remaining) || !integer(payment.year, lastYear, life.year)) return false;
      if (payment.caregiver !== undefined) {
        const request = supportYears.get(payment.year);
        if (!request || request.caregiver !== payment.caregiver || request.obligation !== obligation.id || request.amount !== payment.amount) return false;
        supportYears.delete(payment.year);
      } else {
        receipts.set(`${legalCase.id}:${obligation.id}:${index + 1}`, { amount: payment.amount, year: payment.year });
      }
      remaining -= payment.amount;
      lastYear = payment.year;
    }
  }
  return supportYears.size === 0;
}

export function validateJustice(life: Life, knownContacts: readonly Contact[]) {
  const state = life.justice === undefined ? emptyJustice() : life.justice;
  if (!object(state) || !Array.isArray(state.incidents) || !Array.isArray(state.cases)) return false;
  const incidents = new Map<string, Incident>();
  const attempts = new Map<number, number>();
  let year = life.character.birthYear;
  for (const incident of state.incidents) {
    const offense = object(incident) && offenseFor(incident.offense);
    if (!offense || !integer(incident.year, year, life.year) || incident.age !== incident.year - life.character.birthYear ||
      incident.age < offense.minAge || !isCity(incident.city) || !isCountryId(incident.country) ||
      countryOf(incident.city) !== incident.country || typeof incident.completed !== 'boolean' ||
      !['failed', 'unreported', 'police'].includes(incident.outcome) ||
      (incident.outcome !== 'police' && incident.completed !== (incident.outcome === 'unreported'))) return false;
    if (custodialRange(offense) && incident.age < justicePolicy(incident.country).adulthood) return false;
    const move = life.international?.moves.find((entry) => entry.year === incident.year);
    if (historicalCountry(life, incident.year) !== incident.country && (!move || countryOf(move.origin) !== incident.country)) return false;
    const sequence = (attempts.get(incident.year) ?? 0) + 1;
    if (sequence > annualOffenseLimit || incident.id !== incidentId(incident.year, sequence)) return false;
    attempts.set(incident.year, sequence);
    incidents.set(incident.id, incident);
    year = incident.year;
  }
  const receipts = new Map<string, Receipt>();
  const contacts = new Map(knownContacts.map((contact) => [contact.id, contact]));
  const policeIncidents = [...incidents.values()].filter(({ outcome }) => outcome === 'police');
  if (state.cases.length !== policeIncidents.length) return false;
  for (const [index, legalCase] of state.cases.entries()) {
    const incident = policeIncidents[index]!;
    if (!object(legalCase) || legalCase.incident !== incident.id || legalCase.id !== legalCaseId(incident.id) ||
      (index < state.cases.length - 1 && legalCase.stage !== 'closed') || !validTerms(legalCase, incident) ||
      !validStage(life, legalCase, incident, receipts) || !validObligations(life, legalCase, incident, contacts, receipts)) return false;
    if (legalCase.stage !== 'closed' && incident.id !== state.incidents.at(-1)?.id) return false;
  }
  for (const transaction of life.transactions) {
    const { category, detail } = transaction;
    if (category !== 'legal' && detail?.kind !== 'legal') continue;
    if (category !== 'legal' || detail?.kind !== 'legal' || transaction.incomeSources !== undefined) return false;
    const key = detail.purpose === 'representation' ? `${detail.caseId}:representation` :
      detail.obligation === `${detail.caseId}-${detail.purpose}` && integer(detail.payment, 1) ?
        `${detail.caseId}:${detail.obligation}:${detail.payment}` : '';
    const receipt = receipts.get(key);
    if (!receipt || transaction.year !== receipt.year || transaction.amount !== -receipt.amount) return false;
    receipts.delete(key);
  }
  if (receipts.size) return false;
  life.justice = state;
  return true;
}
