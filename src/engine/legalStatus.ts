import { offenseFor } from '../data/crimes.ts';
import type { CountryId } from '../data/geography.ts';
import type { Job } from '../data/jobs.ts';
import type { Program } from '../data/academics.ts';
import type { NpcLegalCase, LivingLawState } from './livingLawTypes.ts';
import { activePrison, supervisionUntil } from './prisonState.ts';
import { inpatient } from './advancedMedical.ts';
import type { Contact, Life } from './types.ts';

export const emptyLivingLaw = (): LivingLawState => ({ npcCases: [], victims: [], npcLosses: [], civil: [], contact: [],
  parole: [], relief: [], childPlacement: {} });
export const activeNpcCustody = (life: Life, id: string) =>
  life.livingLaw?.npcCases.findLast((entry) => entry.person === id && entry.custody && !entry.custody.exit);
export const knownNpcCase = (life: Life, id: string) =>
  life.livingLaw?.npcCases.findLast((entry) => entry.person === id && entry.known !== undefined);
export const knownNpcCustody = (life: Life, id: string) => {
  const entry = activeNpcCustody(life, id);
  return entry?.known !== undefined ? entry : undefined;
};
export const childPlacement = (life: Life, id: string) => activePrison(life)?.childCare[id] ?? life.livingLaw?.childPlacement[id];
export function caregiverAvailable(life: Life, person: Contact | undefined): person is Contact {
  return !!person?.alive && person.age >= 18 && !activeNpcCustody(life, person.id) &&
    !life.illnesses.some((condition) => condition.patient === person.id && inpatient(condition));
}
export function legalCaregivers(life: Life, child = 'self') {
  const placement = child === 'self' ? life.livingLaw?.minorCare : childPlacement(life, child);
  return placement === 'family-services' ? [] : placement ? [placement] : life.social.parents[child] ?? [];
}
export const civilRemaining = (entry: { result?: { award: number }; payments: { amount: number }[] }) =>
  (entry.result?.award ?? 0) - entry.payments.reduce((sum, payment) => sum + payment.amount, 0);

export function activeSupervision(life: Life, year = life.year) {
  return (life.prison?.records ?? []).filter((record) => record.exit?.reason === 'parole' && record.exit.year <= year &&
    (supervisionUntil(life, record) ?? 0) > year && !life.livingLaw?.parole.find((item) => item.sentence === record.sentence)?.completed);
}

export function supervisedNightlifeIssue(life: Life) {
  if (activeSupervision(life).some(({ sentence }) => life.livingLaw?.parole.find((item) =>
    item.sentence === sentence)?.reviews.some(({ privilegeUntil }) => (privilegeUntil ?? 0) > life.year))) {
    return 'Nightlife is restricted until the next annual review of your parole conditions.';
  }
}

const stricterReview = new Set<CountryId>(['au', 'us', 'gb', 'jp']);
export const legalReviewYears = (country: CountryId) => stricterReview.has(country) ? 4 : 3;
const financialOffenses = new Set(['fraud', 'burglary', 'robbery', 'shoplifting', 'petty-theft', 'pickpocketing']);

function playerConvictions(life: Life) {
  const incidents = new Map(life.justice?.incidents.map((incident) => [incident.id, incident]));
  const relief = new Set(life.livingLaw?.relief.filter(({ granted }) => granted).map(({ caseId }) => caseId));
  return (life.justice?.cases ?? []).flatMap((entry) => {
    if (entry.track !== 'adult' || entry.result?.verdict !== 'convicted' || relief.has(entry.id)) return [];
    const incident = incidents.get(entry.incident);
    const offense = offenseFor(incident?.offense);
    const custody = life.prison?.records.find(({ caseId }) => caseId === entry.id);
    const end = custody && supervisionUntil(life, custody);
    return offense ? [{ offense, year: Math.max(entry.result.year, end ?? custody?.exit?.year ?? entry.result.year) }] : [];
  });
}

function relevantConviction(life: Life, industry: string) {
  return playerConvictions(life).find(({ offense, year }) => {
    const years = life.year - year;
    if (industry === 'Finance') return years < 7 && financialOffenses.has(offense.id);
    if (industry === 'Legal' || industry === 'Administration') return years < 4 && offense.severity >= 4;
    return (industry === 'Healthcare' || industry === 'Education') && years < 3 &&
      (offense.id === 'assault' || offense.id === 'homicide' || offense.id === 'fraud');
  });
}

export function careerLegalIssue(life: Life, job: Job) {
  if (activePrison(life)) return 'Civilian employment is unavailable in custody.';
  const relevant = relevantConviction(life, job.industry);
  if (relevant && relevant.offense.severity >= 4 && (job.industry === 'Legal' || activeSupervision(life).length > 0)) {
    return 'This role requires clearance under its fictional background policy.';
  }
}
export const hiringRecordPenalty = (life: Life, job: Job) => {
  const relevant = relevantConviction(life, job.industry);
  return relevant ? relevant.offense.severity >= 4 ? 8 : 3 : 0;
};

export function reintegrationCredit(life: Life) {
  const last = life.prison?.records.findLast(({ exit }) => exit?.reason === 'completed' || exit?.reason === 'parole');
  if (!last?.exit || life.year - last.exit.year > 5) return 0;
  return Math.min(4, last.courses.length + Math.floor(last.rehabilitation / 35));
}

export function academicLegalIssue(life: Life, program: Program) {
  if (activePrison(life)) return 'Civilian enrollment is unavailable in custody.';
  if (program.id === 'law-school' && relevantConviction(life, 'Legal') ||
    program.id === 'medical-school' && activeSupervision(life).length > 0 && relevantConviction(life, 'Healthcare')) {
    return 'The supervised placements in this program require a background clearance.';
  }
}

export function internationalLegalIssue(life: Life, country: CountryId, scope: 'move' | 'visit' | 'citizenship' | 'review') {
  if (activePrison(life)) return 'International travel and legal status changes are unavailable in custody.';
  if (life.justice?.cases.some(({ stage }) => stage !== 'closed')) return 'Resolve the active criminal case first.';
  if (activeSupervision(life).length > 0) return 'International travel and relocation are restricted while parole supervision is active.';
  if (scope !== 'visit' && playerConvictions(life).some(({ offense, year }) => offense.severity >= 4 &&
    life.year - year < legalReviewYears(country))) return 'A recent serious conviction does not meet this destination’s fictional background requirement.';
}

export function npcLegalSummary(entry: NpcLegalCase) {
  if (entry.custody) return entry.custody.exit?.reason === 'death' ? 'Died in custody' :
    entry.custody.exit?.reason === 'unavailable' ? 'Custody record ended' :
    entry.custody.exit ? 'Released from custody' : 'In custody';
  if (entry.verdict) return entry.verdict[0]!.toUpperCase() + entry.verdict.slice(1).replaceAll('-', ' ');
  return entry.stage === 'charged' ? 'Charged · awaiting a decision' : 'Police inquiry';
}
