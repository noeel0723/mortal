import { annualOffenseLimit, custodialRange, justicePolicy, legalInstitution, offenseFor } from '../data/crimes.ts';
import { prisonPolicy } from '../data/prisonPolicies.ts';
import { countryOf, isCity } from '../data/geography.ts';
import { money } from '../i18n/en.ts';
import { counselTiers, pleas, policeResponses } from './crimeTypes.ts';
import type { Incident, JusticeAction, JusticeState, LegalCase, LegalObligation, LegalSentence, LegalTrack, LegalVerdict } from './crimeTypes.ts';
import { record } from './journal.ts';
import { caregiverAvailable } from './legalStatus.ts';
import { ensureNpc, npcRandom, npcProfile } from './npcs.ts';
import { localExpense } from './pricing.ts';
import { findContact } from './school.ts';
import { admitToPrison, sentenceId } from './prison.ts';
import { activePrison } from './prisonState.ts';
import { noteNewConviction } from './livingLaw.ts';
import type { CustodialTerms } from './prisonTypes.ts';
import type { Life } from './types.ts';

export const emptyJustice = (): JusticeState => ({ incidents: [], cases: [] });
export const activeCase = (life: Life) => life.justice?.cases.find(({ stage }) => stage !== 'closed');
export const activeCaseIssue = (life: Life) => activeCase(life) ? 'Resolve your active case in Justice first.' : undefined;
export const incidentFor = (life: Life, id: string) => life.justice?.incidents.find((incident) => incident.id === id);
export const legalCaseId = (incident: string) => `case-${incident}`;
export const incidentId = (year: number, sequence: number) => `incident-${year}-${sequence}`;
export const attemptsThisYear = (life: Life) => life.justice?.incidents.filter(({ year }) => year === life.year).length ?? 0;
export const nextAttempt = (life: Life) => incidentId(life.year, attemptsThisYear(life) + 1);
export const legalTrack = (age: number, { adulthood, responsibility }: Pick<LegalCase['terms'], 'adulthood' | 'responsibility'>): LegalTrack =>
  age >= adulthood ? 'adult' : age >= responsibility ? 'juvenile' : 'child';
export const obligationRemaining = ({ amount, payments }: LegalObligation) => amount - payments.reduce((total, entry) => total + entry.amount, 0);
export const legalObligations = (life: Life) => (life.justice?.cases ?? []).flatMap((legalCase) =>
  (legalCase.result?.obligations ?? []).map((obligation) => ({ legalCase, obligation, remaining: obligationRemaining(obligation) })));

export const verdictTitles: Record<LegalVerdict, string> = {
  warning: 'Warning', dismissed: 'Dismissed', acquitted: 'Acquitted', convicted: 'Convicted',
  diversion: 'Juvenile diversion', 'juvenile-finding': 'Juvenile finding', ended: 'Proceedings ended',
};
export const sentenceTitles: Record<LegalSentence, string> = {
  warning: 'Formal warning', discharge: 'Discharge', financial: 'Financial penalty', juvenile: 'Juvenile disposition',
  custodial: 'Custodial sentence', none: 'None',
};
export const stageTitles = { encounter: 'Police Encounter', charged: 'Charged', court: 'Awaiting Court', closed: 'Closed' } as const;
export const counselTitles = { self: 'Self Representation', appointed: 'Appointed Lawyer',
  standard: 'Standard Private Lawyer', experienced: 'Experienced Private Lawyer' } as const;

export function offenseIssue(life: Life, id: unknown) {
  const offense = offenseFor(id);
  if (!offense) return 'Choose an available offense.';
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (activePrison(life)) return 'Unavailable during incarceration.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (!isCity(life.character.city) || life.travel?.active) return 'Crime activities are only available in your home city between trips.';
  const minimum = custodialRange(offense) ? Math.max(offense.minAge, justicePolicy(countryOf(life.character.city)).adulthood) : offense.minAge;
  if (life.character.age < minimum) return `Available from age ${minimum}.`;
  return activeCaseIssue(life) ?? (attemptsThisYear(life) >= annualOffenseLimit ? 'You have used this year’s offense attempts.' : undefined);
}

export function incidentStory(incident: Incident) {
  const title = offenseFor(incident.offense)!.title.toLowerCase();
  if (incident.outcome === 'police') return incident.completed ?
    `The police contacted me after a ${title} incident.` : `The police questioned me about an attempted ${title} offense.`;
  if (incident.outcome === 'failed') return `My ${title} attempt did not go through.`;
  return `${offenseFor(incident.offense)!.incident} No formal proceedings followed.`;
}

function replaceCase(life: Life, next: LegalCase) {
  // Changes replace the case and any updated nested records so earlier Life snapshots remain intact.
  const state = life.justice!;
  life.justice = { ...state, cases: state.cases.map((legalCase) => legalCase.id === next.id ? next : legalCase) };
}

function startIncident(life: Life, action: Extract<JusticeAction, { type: 'commit-offense' }>) {
  const issue = offenseIssue(life, action.offense);
  if (issue) return issue;
  if (action.confirmed !== true || action.attempt !== nextAttempt(life)) return 'Review and confirm the current offense.';
  const id = action.attempt;
  const offense = offenseFor(action.offense)!;
  const { city, age } = life.character;
  const country = countryOf(city);
  const random = npcRandom(life, `justice:incident:${id}`, life.year);
  const completed = random.integer(1, 100) > 32;
  const contacted = random.integer(1, 100) <= 35 + offense.severity * 7;
  const incident: Incident = { id, offense: offense.id, year: life.year, age, city, country, completed,
    outcome: contacted ? 'police' : completed ? 'unreported' : 'failed' };
  const state = life.justice ?? emptyJustice();
  life.justice = { ...state, incidents: [...state.incidents, incident] };
  if (contacted) {
    const policy = justicePolicy(country);
    const track = legalTrack(age, policy);
    const price = (base: number) => Math.max(1, Math.min(Math.round(base * 1.8), localExpense(life.world, city, base)));
    const fees: LegalCase['terms']['fees'] = track === 'child' ? {} : track === 'juvenile' ? { appointed: 0 } :
      { self: 0, appointed: policy.freeAdultCounsel ? 0 : price(650), standard: price(2400), experienced: price(4900) };
    const terms = { adulthood: policy.adulthood, responsibility: policy.responsibility, diversion: policy.juvenileDiversion,
      fine: track === 'adult' ? price(random.integer(offense.fine[0], offense.fine[1]) * policy.fineFactor) : 0,
      restitution: completed && offense.restitution ?
        price(random.integer(offense.restitution[0], offense.restitution[1]) * policy.restitutionFactor) : 0, fees };
    life.justice = { ...life.justice, cases: [...state.cases, { id: legalCaseId(id), incident: id, track, stage: 'encounter', terms }] };
  }
  record(life, 'community', incidentStory(incident), { stress: contacted ? 4 : 1, ...(completed ? {} : { happiness: -1 }) });
}

export function sentenceFor(track: LegalTrack, verdict: LegalVerdict, restitution: boolean, discharged = false, custodial = false): LegalSentence {
  if (verdict === 'warning') return 'warning';
  if (verdict === 'convicted') return custodial ? 'custodial' : discharged ? 'discharge' : 'financial';
  if (verdict === 'juvenile-finding' || verdict === 'diversion') return track === 'child' && !restitution ? 'warning' : 'juvenile';
  return 'none';
}

function resolveCase(life: Life, legalCase: LegalCase, verdict: LegalVerdict, story: string, discharged = false, custody?: CustodialTerms) {
  const restitution = legalCase.terms.restitution > 0 && (verdict === 'diversion' || verdict === 'juvenile-finding' ||
    verdict === 'convicted' && !discharged);
  const sentence = sentenceFor(legalCase.track, verdict, restitution, discharged, !!custody);
  const obligations: LegalObligation[] = [];
  if (sentence === 'financial' || sentence === 'custodial') obligations.push({ id: `${legalCase.id}-fine`, kind: 'fine', amount: legalCase.terms.fine, payments: [] });
  if (restitution) obligations.push({ id: `${legalCase.id}-restitution`, kind: 'restitution', amount: legalCase.terms.restitution, payments: [] });
  replaceCase(life, { ...legalCase, stage: 'closed', result: { verdict, sentence, year: life.year, obligations, ...(custody && { custody }) } });
  const costs = obligations.map(({ kind, amount }) => kind === 'fine' ? `a ${money(amount)} fine` : `${money(amount)} in restitution`);
  record(life, 'community', `${story}${costs.length ? ` I owe ${costs.join(' and ')}.` : ''}`,
    verdict === 'ended' ? {} : { stress: verdict === 'convicted' || verdict === 'juvenile-finding' ? 4 : -3 });
  if (verdict === 'convicted') noteNewConviction(life, legalCase);
}

function respondPolice(life: Life, legalCase: LegalCase, incident: Incident, response: typeof policeResponses[number]) {
  if (legalCase.stage !== 'encounter' || !policeResponses.includes(response)) return 'This police encounter is no longer awaiting a response.';
  if (legalCase.track === 'child' && response === 'representation') return 'This matter is handled through a caregiver review.';
  const offense = offenseFor(incident.offense)!;
  const next = { ...legalCase, police: response };
  const roll = npcRandom(life, `justice:police:${incident.id}`, incident.year).integer(1, 100);
  const dismissal = incident.completed ? 8 : 22;
  const warned = !custodialRange(offense) && roll <= dismissal + (offense.response === 'warning-first' ? 29 : 17) + (response === 'cooperate' ? 8 : 0);
  const caregivers = legalCaregivers(life);
  const guardian = legalCase.track !== 'adult' && caregivers.length > 0 ?
    ` ${caregivers[0]!.name} was contacted as my caregiver.` : '';
  if (roll <= dismissal) {
    resolveCase(life, next, 'dismissed', `The police review ended without a formal charge.${guardian}`);
  } else if (legalCase.track === 'child' || warned) {
    const diversion = legalCase.track !== 'adult' && legalCase.terms.restitution > 0 && !warned;
    resolveCase(life, next, diversion ? 'diversion' : 'warning', diversion ?
      `The matter went through an informal caregiver review.${guardian}` : `The police issued a warning and closed the matter.${guardian}`);
  } else if (legalCase.track === 'juvenile' && roll <= Math.min(90, dismissal + legalCase.terms.diversion)) {
    resolveCase(life, next, 'diversion', `The case was referred to juvenile diversion.${guardian}`);
  } else {
    replaceCase(life, { ...next, stage: 'charged' });
    const request = response === 'representation' ? ' I asked about legal counsel before answering the charge.' : '';
    record(life, 'community', `A formal ${offense.title.toLowerCase()} charge was filed in ${incident.city}.${request}${guardian}`, { stress: 3 });
  }
}

function attendCourt(life: Life, legalCase: LegalCase, incident: Incident) {
  if (legalCase.stage !== 'court' || !legalCase.counsel || !legalCase.plea) return 'This case is not awaiting a hearing.';
  const { tier } = legalCase.counsel;
  const roll = npcRandom(life, `justice:court:${incident.id}`, incident.year).integer(1, 100);
  const court = legalInstitution(incident.city, 'court');
  const offense = offenseFor(incident.offense)!;
  const review = tier === 'self' ? 0 : tier === 'experienced' ? 8 : tier === 'standard' ? 5 : 4;
  const dismissal = 10 + review + (incident.completed ? 0 : 11);
  const acquittal = dismissal + (incident.completed ? 10 : 30) + (legalCase.plea === 'contest' ? 9 : 0);
  if (roll <= dismissal) resolveCase(life, legalCase, 'dismissed', `At ${court}, the charge was dismissed after review.`);
  else if (roll <= acquittal) resolveCase(life, legalCase, 'acquitted', `I attended ${court} and was acquitted of the ${offense.title.toLowerCase()} charge.`);
  else if (legalCase.track === 'juvenile') {
    resolveCase(life, legalCase, 'juvenile-finding', `At ${court}, the hearing ended with a juvenile finding and a formal caution.`);
  } else {
    const prior = life.justice!.cases.filter(({ result }) => result?.verdict === 'convicted').length;
    const range = custodialRange(offense);
    if (range && (incident.completed || offense.severity === 5 || roll > 80)) {
      const policy = prisonPolicy(incident.country);
      const severity = npcRandom(life, `justice:sentence:${legalCase.id}`, incident.year).integer(range[0], range[1]);
      const years = Math.max(2, Math.round(severity * policy.durationFactor) - (incident.completed ? 0 : 1));
      const custody = { id: sentenceId(legalCase.id), years, paroleAfter: Math.min(years - 1, Math.ceil(years * policy.paroleFraction)) };
      resolveCase(life, legalCase, 'convicted', `At ${court}, I was convicted and sentenced to ${years} years in prison.`, false, custody);
      admitToPrison(life, legalCase.id, incident, custody);
      return;
    }
    const discharged = offense.severity === 1 && legalCase.terms.restitution === 0 &&
      roll <= 72 - Math.min(12, prior * 6) + (legalCase.plea === 'accept' ? 5 : 0);
    resolveCase(life, legalCase, 'convicted', discharged ?
      `At ${court}, I was convicted and given a discharge without a financial penalty.` :
      `The hearing at ${court} ended with a conviction for ${offense.title.toLowerCase()}.`, discharged);
  }
}

export function legalCaregivers(life: Life) {
  return (life.social.parents.self ?? []).flatMap((id) => {
    const parent = findContact(life, id);
    return caregiverAvailable(life, parent) && parent.city === life.character.city &&
      parent.age >= justicePolicy(countryOf(parent.city)).adulthood ? [parent] : [];
  });
}

export function legalSupportIssue(life: Life, legalCase: LegalCase, obligation: LegalObligation) {
  if (legalCase.track === 'adult' || obligation.kind !== 'restitution' ||
    life.character.age >= justicePolicy(countryOf(life.character.city)).adulthood) return 'Caregiver help is available for juvenile restitution.';
  if (legalCase.support?.some(({ year }) => year === life.year)) return 'You already asked for help with this case this year.';
  if (life.character.bank >= obligationRemaining(obligation)) return 'Your balance can cover this restitution.';
  if (!legalCaregivers(life).length) return 'No local caregiver is available.';
}

function addPayment(life: Life, legalCase: LegalCase, obligation: LegalObligation, amount: number, caregiver?: string) {
  const next = { ...obligation, payments: [...obligation.payments, { year: life.year, amount, ...(caregiver ? { caregiver } : {}) }] };
  const result = legalCase.result!;
  replaceCase(life, { ...legalCase, result: { ...result, obligations: result.obligations.map((entry) => entry === obligation ? next : entry) } });
}

function payObligation(life: Life, legalCase: LegalCase, action: Extract<JusticeAction, { type: 'pay-legal-obligation' | 'ask-legal-support' }>) {
  const obligation = legalCase.result?.obligations.find(({ id }) => id === action.obligation);
  if (!obligation || obligationRemaining(obligation) === 0) return 'This obligation has no outstanding balance.';
  const remaining = obligationRemaining(obligation);
  if (action.type === 'pay-legal-obligation') {
    const { amount, expectedPayments } = action;
    if (expectedPayments !== obligation.payments.length) return 'The balance changed. Review the obligation before paying.';
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > remaining || amount > life.character.bank) {
      return 'Choose a payment within your outstanding balance and available funds.';
    }
    addPayment(life, legalCase, obligation, amount);
    record(life, 'finance', `I paid ${money(amount)} ${amount < remaining ? 'toward' : 'to clear'} my legal ${obligation.kind}.`,
      { bank: -amount }, 'legal', undefined, { kind: 'legal', caseId: legalCase.id, purpose: obligation.kind,
        obligation: obligation.id, payment: expectedPayments + 1 });
    return;
  }
  const issue = legalSupportIssue(life, legalCase, obligation);
  if (issue) return issue;
  const parent = legalCaregivers(life).find(({ id }) => id === action.caregiver);
  if (!parent) return 'Choose an available caregiver.';
  const profile = npcProfile(life, parent);
  const reserve = Math.max(0, Math.ceil((profile.expenses + profile.commitments - profile.income) / 4));
  const offered = Math.min(remaining - life.character.bank, Math.max(0, profile.savings - reserve));
  const willingness = .45 * profile.traits.empathy + .25 * parent.bond.trust + .20 * parent.bond.affection -
    .15 * profile.traits.materialism;
  const roll = npcRandom(life, `justice:support:${legalCase.id}:${parent.id}`, life.year).integer(1, 100);
  const amount = roll <= willingness ? offered : 0;
  const updated = { ...legalCase, support: [...(legalCase.support ?? []),
    { year: life.year, caregiver: parent.id, obligation: obligation.id, amount }] };
  if (amount === 0) {
    replaceCase(life, updated);
    record(life, 'family', offered <= 0 ? `${parent.name} couldn’t afford to help pay my restitution.` :
      `${parent.name} decided to leave the restitution payment to me.`);
    return;
  }
  ensureNpc(life, parent).savings -= amount;
  addPayment(life, updated, obligation, amount, parent.id);
  record(life, 'family', `${parent.name} agreed to pay ${money(amount)} toward my restitution from their savings.`);
}

export function performJusticeAction(life: Life, action: JusticeAction): string | undefined {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (action.type === 'commit-offense') return startIncident(life, action);
  const legalCase = life.justice?.cases.find(({ id }) => id === action.caseId);
  const incident = legalCase && incidentFor(life, legalCase.incident);
  if (!legalCase || !incident) return 'This legal case is unavailable.';
  if (action.type === 'pay-legal-obligation' || action.type === 'ask-legal-support') return payObligation(life, legalCase, action);
  if (legalCase !== activeCase(life) || life.character.city !== incident.city || life.travel?.active) return 'This case is not active in your current location.';
  switch (action.type) {
    case 'respond-police': return respondPolice(life, legalCase, incident, action.response);
    case 'select-legal-representation': {
      const fee = counselTiers.includes(action.tier) ? legalCase.terms.fees[action.tier] : undefined;
      if (legalCase.stage !== 'charged' || legalCase.counsel || fee === undefined || fee !== action.fee) {
        return 'This representation option is no longer available.';
      }
      if (fee > life.character.bank) return 'Your balance does not cover this legal fee.';
      replaceCase(life, { ...legalCase, counsel: { tier: action.tier, year: life.year, fee } });
      const story = action.tier === 'self' ? 'I chose to represent myself in court.' : action.tier === 'appointed' ?
        `I arranged appointed counsel through ${legalInstitution(incident.city, 'aid')}.` :
        `I hired a ${action.tier} private lawyer for my hearing.`;
      if (fee) record(life, 'finance', story, { bank: -fee }, 'legal', undefined,
        { kind: 'legal', caseId: legalCase.id, purpose: 'representation' });
      else record(life, 'community', story);
      return;
    }
    case 'respond-charge': {
      if (legalCase.stage !== 'charged' || !pleas.includes(action.plea)) return 'This charge is no longer awaiting a response.';
      if (!legalCase.counsel && (legalCase.track === 'juvenile' || legalCase.police === 'representation')) {
        return 'Choose your legal representation before responding.';
      }
      const counsel = legalCase.counsel ?? { tier: 'self' as const, year: life.year, fee: 0 };
      replaceCase(life, { ...legalCase, stage: 'court', counsel, plea: action.plea });
      record(life, 'community', `I chose to ${action.plea} the charge. The case was set for a hearing in ${incident.city}.`);
      return;
    }
    case 'attend-court': return attendCourt(life, legalCase, incident);
  }
}

export function closeJusticeOnDeath(life: Life) {
  const legalCase = activeCase(life);
  if (legalCase) resolveCase(life, legalCase, 'ended', 'My pending legal proceedings ended with my death.');
}
