import { offenseFor } from '../data/crimes.ts';
import { performCivilAction } from './civilJustice.ts';
import type { LegalCase } from './crimeTypes.ts';
import { jobById } from '../data/jobs.ts';
import { endEmployment } from './career.ts';
import { clamp, record } from './journal.ts';
import { activeSupervision, careerLegalIssue } from './legalStatus.ts';
import type { LivingLawAction } from './livingLawTypes.ts';
import { contactIncarceratedNpc, livingLawState } from './npcJustice.ts';
import { allContacts, isFamily, npcProfile, npcRandom, remember } from './npcs.ts';
import { supervisionUntil } from './prisonState.ts';
import type { Life } from './types.ts';

export function settleSupervision(life: Life) {
  const law = livingLawState(life);
  for (const entry of life.prison?.records ?? []) {
    const ends = supervisionUntil(life, entry);
    if (ends === undefined || (!life.character.causeOfDeath && life.year < ends)) continue;
    const current = law.parole.find(({ sentence }) => sentence === entry.sentence);
    if (current?.completed) continue;
    const death = !!life.character.causeOfDeath && life.year <= ends;
    const completed = { year: death ? life.year : ends, reason: death ? 'death' as const : 'completed' as const };
    law.parole = [...law.parole.filter(({ sentence }) => sentence !== entry.sentence),
      { sentence: entry.sentence, reviews: current?.reviews ?? [], completed }];
    if (!death && life.year === ends && !life.character.causeOfDeath) {
      record(life, 'life', 'My parole supervision ended. I completed the remaining obligations of my sentence.');
    }
  }
}

export function noteNewConviction(life: Life, legalCase: LegalCase) {
  const law = livingLawState(life);
  const incident = life.justice?.incidents.find(({ id }) => id === legalCase.incident);
  const serious = (offenseFor(incident?.offense)?.severity ?? 0) >= 4;
  for (const entry of activeSupervision(life)) {
    const current = law.parole.find(({ sentence }) => sentence === entry.sentence);
    if (current?.reviews.some(({ caseId }) => caseId === legalCase.id)) continue;
    const privilegeUntil = serious ? Math.min(life.year + 1, supervisionUntil(life, entry)!) : undefined;
    law.parole = [...law.parole.filter(({ sentence }) => sentence !== entry.sentence), {
      sentence: entry.sentence, reviews: [...(current?.reviews ?? []), { caseId: legalCase.id, year: life.year,
        ...(privilegeUntil !== undefined && { privilegeUntil }) }],
    }];
    record(life, 'decision', privilegeUntil !== undefined ?
      `The parole panel restricted nightlife through the end of this year after my new conviction. My supervision still ends in ${supervisionUntil(life, entry)}.` :
      'The parole panel issued a formal warning after reviewing my new conviction.', { stress: serious ? 3 : 2 });
  }
  if (!serious) return;
  const job = life.career.current && jobById.get(life.career.current.jobId);
  if (job && careerLegalIssue(life, job) && life.justice?.cases.find(({ id }) => id === legalCase.id)?.result?.sentence !== 'custodial') {
    endEmployment(life, 'dismissed');
    record(life, 'career', 'My employment ended after I lost the background clearance required for the role.');
  }
  const relevant = allContacts(life).filter((person) => person.alive && person.bond.trust >= 45 &&
    (isFamily(life, person.id) || life.social.romances.some((relationship) => relationship.person === person.id && !relationship.ended)));
  for (const person of new Map(relevant.map((contact) => [contact.id, contact])).values()) {
    const empathy = npcProfile(life, person).traits.empathy;
    const roll = npcRandom(life, `justice:reaction:${legalCase.id}:${person.id}`, life.year).integer(0, 99);
    if (roll > 40 || relevant.findIndex(({ id }) => id === person.id) >= 2) continue;
    const support = empathy + person.bond.trust / 3 > 67;
    person.bond.trust = clamp(person.bond.trust + (support ? 1 : -3));
    person.bond.respect = clamp(person.bond.respect - (support ? 0 : 2));
    const text = support ? `${person.name} heard about the conviction and offered to help me get back on track.` :
      `${person.name} told me they were disappointed after hearing about the conviction.`;
    remember(life, person, text);
    record(life, 'family', text, { stress: support ? -2 : 2 });
  }
}

export function recordReliefIssue(life: Life, entry: LegalCase) {
  const result = entry.result;
  if (entry.track !== 'adult' || result?.verdict !== 'convicted') return 'Only adult convictions may be reviewed for disclosure relief.';
  if (life.livingLaw?.relief.some(({ caseId }) => caseId === entry.id)) return 'This conviction has already received a relief decision.';
  const incident = life.justice?.incidents.find(({ id }) => id === entry.incident);
  const severity = offenseFor(incident?.offense)?.severity ?? 5;
  if (severity > 3) return 'Serious convictions are outside this relief program.';
  const eligible = result.year + (severity === 3 ? 6 : 4);
  if (life.year < eligible) return `Eligible for review from ${eligible}.`;
  if (result.obligations.some((item) => item.payments.reduce((total, payment) => total + payment.amount, 0) < item.amount)) {
    return 'Settle the legal obligations on this conviction first.';
  }
  const cases = life.justice?.cases ?? [];
  if (activeSupervision(life).length || cases.slice(cases.findIndex(({ id }) => id === entry.id) + 1)
    .some((item) => item.result?.verdict === 'convicted')) {
    return 'The current supervision period or a more recent conviction makes this record ineligible.';
  }
}

export function performLivingLaw(life: Life, action: LivingLawAction) {
  if (action.type === 'npc-legal-contact') return contactIncarceratedNpc(life, action.id, action.method);
  if (action.type !== 'record-relief') return performCivilAction(life, action);
  const entry = life.justice?.cases.find(({ id }) => id === action.id);
  if (!entry) return 'This conviction is unavailable.';
  const issue = recordReliefIssue(life, entry);
  if (issue) return issue;
  const law = livingLawState(life);
  const random = npcRandom(life, `justice:disclosure:${entry.id}`, life.year);
  const granted = random.integer(1, 100) <= 68 + Math.min(14, life.year - entry.result!.year);
  law.relief = [...law.relief, { caseId: entry.id, year: life.year, granted }];
  record(life, 'decision', granted ? 'My disclosure relief was approved for selected background reviews. The conviction remains in my legal history.' :
    'My application for disclosure relief was declined. The conviction remains subject to ordinary review.');
}
