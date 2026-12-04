import { recordNotice } from './eventNotices.ts';
import { venueFor } from '../data/localVenues.ts';
import { roomForChild } from './familyLife.ts';
import { familyPlanningWillingness } from './household.ts';
import { activeRomances } from './love.ts';
import { npcRandom } from './npcs.ts';
import { healthExpense } from './pricing.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { commitMedicalPayment, medicalEntry, medicalPayment } from './medicalFinance.ts';
import { birthControlActive, hasVasectomy, recordVasectomy } from './reproductiveHealth.ts';
import { inPersonIssue } from './relationships.ts';
import { findContact } from './school.ts';
import type { Life } from './types.ts';
import type { Emoji } from '../theme/tokens.ts';

export const fertilityServices = {
  'donate-sperm': { title: 'Donate Sperm', detail: 'Help an anonymous recipient through the clinic', icon: 'specimen', fee: -350 },
  ivf: { title: 'IVF', detail: 'Try for a pregnancy with your partner', icon: 'microscope', fee: 12000 },
  surrogate: { title: 'Surrogate', detail: 'Arrange a pregnancy through a clinic', icon: 'pregnancy', fee: 28000 },
  vasectomy: { title: 'Vasectomy', detail: 'Choose permanent contraception', icon: 'surgery', fee: 2200 },
} as const satisfies Record<string, { title: string; detail: string; icon: Emoji; fee: number }>;

export type FertilityService = keyof typeof fertilityServices;
export type FertilityAction = { type: 'fertility'; service: FertilityService };

function ivfPartner(life: Life) {
  return activeRomances(life).map(({ person }) => findContact(life, person))
    .find((person) => person?.alive && person.gender === 'man' && person.age >= 18 && !inPersonIssue(life, person) &&
      familyPlanningWillingness(life, person) >= 52);
}

function fertilityIssue(life: Life, service: FertilityService) {
  const { character } = life;
  if (character.causeOfDeath || life.pending) return 'Resolve the current life event first.';
  const age = policyForCity(character.city).legal.electiveCare;
  if (character.age < age) return `Available from age ${age}.`;
  if (service === 'donate-sperm' || service === 'vasectomy') {
    if (character.gender !== 'man') return 'This service is unavailable for your character’s anatomy.';
    if (hasVasectomy(life)) return 'You already have a vasectomy on record.';
    if (service === 'donate-sperm' && life.usedActions.includes('sperm-donation')) return 'You already donated this year.';
  }
  if (service === 'ivf' && character.gender !== 'woman') return 'IVF is available to a player who can carry the pregnancy.';
  if (service === 'ivf' || service === 'surrogate') {
    if (character.gender === 'woman' && character.age > 45) return 'This clinic uses your own reproductive material and accepts patients through age 45.';
    if (service === 'surrogate' && character.gender === 'man' && hasVasectomy(life)) {
      return 'This clinic’s surrogacy program needs your own reproductive material.';
    }
    if (life.social.pregnancies?.some(({ method, mother }) => method || mother === 'self')) return 'You already have a pregnancy or clinic placement in progress.';
    if (!roomForChild(life)) return 'Your household is full.';
    if (life.usedActions.includes('assisted-fertility')) return 'Another assisted fertility appointment is available next year.';
    if (service === 'ivf' && birthControlActive(life)) return 'Your birth control plan is still active this year.';
    if (service === 'ivf' && !ivfPartner(life)) return 'IVF requires a consenting adult sperm-producing partner you can meet in person.';
  }
  return character.attributes.health < 50 ? 'The clinic recommends waiting until your health is more stable.' : null;
}

export function fertilityQuote(life: Life, service: FertilityService) {
  const gross = healthExpense(life.world, life.character.city, Math.abs(fertilityServices[service].fee));
  const payment = service === 'donate-sperm' ? undefined : medicalPayment(life, gross,
    { service: service === 'ivf' ? 'fertility' : 'cosmetic', insured: service === 'ivf' });
  const fee = payment?.patient ?? gross;
  const issue = fertilityIssue(life, service) ??
    (service !== 'donate-sperm' && life.character.bank < fee ? 'Your balance does not cover this appointment.' : null);
  return { fee, issue, payment };
}

export function applyFertility(life: Life, { service }: FertilityAction) {
  if (!Object.hasOwn(fertilityServices, service)) return 'Choose an available fertility service.';
  const { fee, issue, payment } = fertilityQuote(life, service);
  if (issue) return issue;
  const dueYear = life.year + 1;
  const clinic = venueFor(life.character.city, 'clinic').name;
  const { title } = fertilityServices[service];
  if (payment) medicalEntry(life, { patient: 'self', event: 'procedure', detail: title, expense: commitMedicalPayment(life, payment) });
  if (service === 'donate-sperm') {
    life.usedActions.push('sperm-donation');
    recordNotice(life, 'health', title, `${clinic} accepted my donation and recorded it anonymously.`, { bank: fee }, 'medical');
  } else if (service === 'vasectomy') {
    recordVasectomy(life);
    recordNotice(life, 'health', title, `${clinic} completed the procedure. In Mortal, it prevents future natural conception through me.`, { bank: -fee }, 'medical');
  } else {
    life.usedActions.push('assisted-fertility');
    if (service === 'surrogate') {
      (life.social.pregnancies ??= []).push({ method: 'surrogate', mother: 'clinic', dueYear });
      recordNotice(life, 'family', 'Surrogacy Arranged', `${clinic} arranged a surrogacy placement. I’m expecting to welcome my child next year.`, { bank: -fee }, 'medical');
    } else {
      const partner = ivfPartner(life)!;
      const success = npcRandom(life, `ivf:${partner.id}`, life.year).next() < .65;
      if (success) (life.social.pregnancies ??= []).push({ method: 'ivf', mother: 'self', father: partner.id, dueYear });
      recordNotice(life, success ? 'family' : 'health', success ? 'Pregnancy' : 'IVF Update', success
        ? `${clinic} confirmed a pregnancy after IVF with ${partner.name}. The birth is expected next year.`
        : `This IVF cycle did not result in a pregnancy. ${clinic} can review another appointment next year.`, { bank: -fee }, 'medical');
    }
  }
  return null;
}
