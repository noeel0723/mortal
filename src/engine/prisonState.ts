import type { Action, Life } from './types.ts';
import type { PrisonRecord } from './prisonTypes.ts';
import { caseId, playerPatient } from './healthTypes.ts';

export const activePrison = (life: Life) => life.prison?.records.find(({ exit }) => !exit);
export const prisonForCase = (life: Life, caseId: string) => life.prison?.records.find((entry) => entry.caseId === caseId);
export const custodyTerms = (life: Life, entry: PrisonRecord) =>
  life.justice?.cases.find(({ id }) => id === entry.caseId)?.result?.custody;
export const yearsServed = (entry: PrisonRecord) => (entry.exit?.year ?? entry.processed) - entry.admitted;
export const isCurrentInmate = (inmate: PrisonRecord['inmates'][number], year: number) => !inmate.deceased && inmate.release > year;
export const supervisionUntil = (life: Life, entry: PrisonRecord) =>
  entry.exit?.reason === 'parole' ? entry.admitted + (custodyTerms(life, entry)?.years ?? 0) : undefined;
export const prisonPetCare = (life: Life, pet: string) => activePrison(life)?.petCare[pet];
export const prisonChildCare = (life: Life, child: string) => activePrison(life)?.childCare[child];

export function incarcerationIssue(life: Life, action: Action) {
  if (!activePrison(life)) return;
  switch (action.type) {
    case 'age': case 'choose': case 'acknowledge-event': case 'respond-death': case 'respond-family': case 'respond-casual': case 'respond-medical':
    case 'pay-legal-obligation': case 'savings-transfer': case 'repay-loan': case 'trade-fund':
    case 'victim-report': case 'civil-file': case 'civil-settlement': case 'civil-counsel': case 'civil-hearing':
    case 'civil-payment': case 'npc-legal-contact': case 'record-relief':
    case 'prison-activity': case 'prison-inmate': case 'prison-job': case 'prison-course': case 'prison-contact': case 'prison-parole':
      return;
    case 'healthcare':
      if ('patient' in action.visit && action.visit.patient === playerPatient &&
        (action.visit.service !== 'doctor' || action.visit.provider === 'community')) return;
      if (action.visit.service === 'psychiatrist') return;
      break;
    case 'medical': {
      const visit = action.visit;
      if (visit.service === 'checkup' || visit.service === 'eye-exam' || visit.service === 'dental-exam' || visit.service === 'prenatal') return;
      if ('caseId' in visit && visit.service !== 'caregiving' &&
        life.illnesses.some((condition) => caseId(condition) === visit.caseId && condition.patient === playerPatient)) return;
      break;
    }
    case 'pet-vet':
      if (prisonPetCare(life, action.pet)) return;
      break;
  }
  return 'This activity is unavailable during incarceration. Open Prison for available options.';
}
