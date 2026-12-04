import { localClinicianName } from '../data/doctors.ts';
import { countryOf } from '../data/geography.ts';
import { venueFor } from '../data/localVenues.ts';
import type { StyleCare } from './personalStyle.ts';
import { appearanceOptions } from './appearance.ts';
import { clinicalDefinition } from '../data/medicalCatalog.ts';
import type { Appearance, AppearanceChoices } from './appearance.ts';
import { inpatient } from './advancedMedical.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { canStartIllness, startIllness } from './health.ts';
import { caseId, playerPatient } from './healthTypes.ts';
import { clamp, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { healthExpense } from './pricing.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { medicalEntry } from './medicalFinance.ts';
import type { City, Life } from './types.ts';
import type { Emoji } from '../theme/tokens.ts';

type Area = 'expression' | 'eyes' | 'contour' | 'nose' | 'abdomen' | 'chest' | 'gender-affirming' | 'enlargement';
type Procedure = { id: string; title: string; detail: string; icon: Emoji; cost: number; area: Area; health: number;
  recovery: 0 | 1; interval: number; complexity: number; feature?: 'eyes' | 'nose' };
export const procedures = [
  { id: 'botox', title: 'Botox', detail: 'Temporary changes to expression lines', icon: 'syringe', cost: 1900,
    area: 'expression', health: 55, recovery: 0, interval: 1, complexity: 0 },
  { id: 'eyelid', title: 'Eyelid Surgery', detail: 'Choose an eye-shape adjustment', icon: 'eye', cost: 4500,
    area: 'eyes', feature: 'eyes', health: 62, recovery: 1, interval: 3, complexity: 2 },
  { id: 'face-lift', title: 'Face Lift', detail: 'Adjust facial contours', icon: 'clown', cost: 7800,
    area: 'contour', health: 70, recovery: 1, interval: 4, complexity: 3 },
  { id: 'gender-affirming', title: 'Gender Reassignment', detail: 'Consult about gender-affirming surgery', icon: 'pride', cost: 10500,
    area: 'gender-affirming', health: 72, recovery: 1, interval: 4, complexity: 3 },
  { id: 'liposuction', title: 'Liposuction', detail: 'Adjust body contours', icon: 'lightning', cost: 5400,
    area: 'abdomen', health: 65, recovery: 1, interval: 2, complexity: 2 },
  { id: 'nose', title: 'Nose Job', detail: 'Choose a nose-shape adjustment', icon: 'nose', cost: 5700,
    area: 'nose', feature: 'nose', health: 64, recovery: 1, interval: 3, complexity: 2 },
  { id: 'enlargement', title: 'Penis Enlargement Surgery', detail: 'Discuss a change in size with a specialist', icon: 'eggplant', cost: 7600,
    area: 'enlargement', health: 70, recovery: 1, interval: 3, complexity: 3 },
  { id: 'tummy-tuck', title: 'Tummy Tuck', detail: 'Adjust abdominal contours', icon: 'pregnancy', cost: 6200,
    area: 'abdomen', health: 70, recovery: 1, interval: 3, complexity: 3 },
  { id: 'chest-augmentation', title: 'Chest Augmentation', detail: 'Add volume to the chest', icon: 'blouse', cost: 6900,
    area: 'chest', health: 67, recovery: 1, interval: 3, complexity: 2 },
  { id: 'chest-contouring', title: 'Chest Contouring', detail: 'Define the chest profile', icon: 'shirt', cost: 6900,
    area: 'chest', health: 70, recovery: 1, interval: 3, complexity: 3 },
] as const satisfies readonly Procedure[];
export type ProcedureId = typeof procedures[number]['id'];

export const surgeons = [
  { id: 'local', name: 'Dr. Avery Brooks', quality: 'Standard', multiplier: 1, base: 66, focus: ['expression', 'abdomen'] },
  { id: 'experienced', name: 'Dr. Maya Patel', quality: 'Experienced', multiplier: 1.55, base: 72, focus: ['eyes', 'nose'] },
  { id: 'specialist', name: 'Dr. Aoi Takahashi', quality: 'Specialist', multiplier: 2.3, base: 76, focus: ['contour', 'chest', 'gender-affirming', 'enlargement'] },
] as const satisfies readonly { id: string; name: string; quality: string; multiplier: number; base: number; focus: readonly Area[] }[];
export type SurgeonId = typeof surgeons[number]['id'];
export function surgeonName(city: City, id: SurgeonId) {
  const index = surgeons.findIndex((entry) => entry.id === id);
  return countryOf(city) === 'veyra' ? surgeons[index]!.name : localClinicianName(city, index + 3);
}
export type CosmeticTarget = AppearanceChoices['eyes' | 'nose'];
export type Consultation = { procedure: ProcedureId; surgeon: SurgeonId; city: City; year: number; fee: number; target?: CosmeticTarget };
export const cosmeticOutcomes = ['satisfactory', 'neutral', 'disappointing', 'complication'] as const;
export type CosmeticRecord = Consultation & {
  outcome: typeof cosmeticOutcomes[number]; ready: number; stage: 'recovering' | 'complete' | 'interrupted';
  followUp?: number; medicalCase?: string; change?: number;
};
export type PersonalCareState = { baseline: number; styled?: number; assessed?: Consultation; records?: CosmeticRecord[];
  temporary?: { until: number; change: number }; style?: StyleCare };

export function personalCareState(life: Life) {
  return life.personalCare ??= { baseline: life.character.attributes.looks };
}

export const findProcedure = (id?: string): (Procedure & { id: ProcedureId }) | undefined =>
  procedures.find((procedure) => procedure.id === id);
export const surgeryFee = (life: Life, procedure: Procedure, surgeon: typeof surgeons[number]) =>
  healthExpense(life.world, life.character.city, Math.round(procedure.cost * surgeon.multiplier));
export const currentRecovery = (life: Life) => life.personalCare?.records?.findLast((entry) => entry.stage === 'recovering');
export const completedEnlargement = (life: Life) => life.personalCare?.records?.some(({ procedure, stage, outcome }) =>
  procedure === 'enlargement' && stage === 'complete' && outcome === 'satisfactory') ?? false;

export function cosmeticRecoveryIssue(life: Life, effort: number) {
  const healing = currentRecovery(life);
  return healing && effort >= 8 && life.year < healing.ready ? 'Choose gentle activity while recovering from a cosmetic procedure.' : null;
}

export function procedureTarget(life: Life, procedure: Procedure) {
  return procedure.feature ? appearanceOptions[procedure.feature].values.filter((value) => value !== life.character.appearance[procedure.feature!]) : [];
}

export function validCosmeticTarget(procedure: Procedure, target: unknown): target is CosmeticTarget | undefined {
  return procedure.feature ? appearanceOptions[procedure.feature].values.some((item) => item === target) : target === undefined;
}

export function cosmeticPreview(appearance: Appearance, procedure: Procedure, target?: CosmeticTarget): Appearance {
  if (procedure.feature === 'eyes' && appearanceOptions.eyes.values.some((item) => item === target)) {
    return { ...appearance, eyes: target as Appearance['eyes'] };
  }
  if (procedure.feature === 'nose' && appearanceOptions.nose.values.some((item) => item === target)) {
    return { ...appearance, nose: target as Appearance['nose'] };
  }
  return appearance;
}

function blocked(life: Life) {
  return life.character.causeOfDeath ? 'This life has already ended.' : life.pending ? 'Resolve the current life event first.' : null;
}

export function surgeryIssue(life: Life, procedure?: Procedure) {
  const { age, attributes } = life.character;
  const currentIssue = blocked(life);
  if (currentIssue) return currentIssue;
  const eligibleAge = policyForCity(life.character.city).legal.electiveCare;
  if (age < eligibleAge) return `Available from age ${eligibleAge}.`;
  if (procedure?.id === 'enlargement' && life.character.gender !== 'man') return 'This procedure is unavailable for your character’s anatomy.';
  if (procedure?.id === 'enlargement' && completedEnlargement(life)) return 'This procedure already has a completed result on file.';
  if (life.personalCare?.style?.bodyArt?.year === life.year) return 'Let your body art settle before scheduling elective care.';
  if (currentRecovery(life)) return 'Complete recovery and follow-up for your existing procedure first.';
  if (life.social.pregnancies?.some(({ mother }) => mother === playerPatient)) return 'Elective procedures are deferred during pregnancy.';
  if (life.illnesses.some((item) => item.patient === playerPatient &&
    (item.urgent || inpatient(item) || item.level === 'severe' && item.status !== 'managed' && item.status !== 'remission'))) {
    return 'Resolve the current medical concern before booking elective care.';
  }
  if (life.illnesses.some((item) => {
    if (item.patient !== playerPatient || item.status === 'managed' || item.status === 'remission') return false;
    const clinical = clinicalDefinition(item.illness);
    return ['flu', 'bronchitis', 'pneumonia'].includes(item.illness) ||
      item.level === 'moderate' && (!!procedure?.complexity && clinical?.kind === 'injury' ||
        procedure?.area === 'eyes' && clinical?.function === 'vision');
  })) return 'The surgeon recommends reviewing the active symptoms before booking.';
  if (attributes.health < (procedure?.health ?? 55)) return 'The surgeon recommends waiting until your health is more stable.';
  const history = life.personalCare?.records ?? [];
  if (history.some((item) => item.year === life.year)) return 'Another elective procedure can be considered after Age Up.';
  if (procedure && history.some((item) => {
    const previous = findProcedure(item.procedure);
    return previous?.area === procedure.area &&
      life.year < Math.max((item.followUp ?? item.ready) + 1, item.year + Math.max(procedure.interval, previous.interval));
  })) return 'This treatment area needs more time before a repeat procedure.';
  if (!canStartIllness(life, 'cosmetic-complication')) return 'The clinic recommends reviewing your existing medical cases first.';
  return null;
}

export function cosmeticQuote(life: Life, procedure: Procedure, surgeon: typeof surgeons[number]) {
  const focused = surgeon.focus.some((area) => area === procedure.area);
  const complexity = procedure.complexity;
  const satisfactory = Math.min(90, surgeon.base + (focused ? 16 : 0) - complexity * 3);
  const complication = Math.max(3, 4 + complexity * 2 + (life.character.attributes.health < 70 ? 2 : 0) -
    (focused ? 3 : 0) - (surgeon.id === 'local' ? 0 : 2));
  const fee = surgeryFee(life, procedure, surgeon);
  return { fee, satisfactory, complication, focused, issue: surgeryIssue(life, procedure) };
}

export function consultSurgery(life: Life, id: ProcedureId, surgeonId: SurgeonId, target?: CosmeticTarget) {
  const procedure = findProcedure(id);
  const surgeon = surgeons.find((item) => item.id === surgeonId);
  if (!procedure || !surgeon) return 'Choose a procedure and a surgeon.';
  const quote = cosmeticQuote(life, procedure, surgeon);
  if (quote.issue) return quote.issue;
  if (!validCosmeticTarget(procedure, target) || procedure.feature && !procedureTarget(life, procedure).some((item) => item === target)) {
    return 'Choose a different shape for your consultation.';
  }
  personalCareState(life).assessed = { procedure: id, surgeon: surgeonId, year: life.year, city: life.character.city,
    fee: quote.fee, ...(target ? { target } : {}) };
  return null;
}

export function cancelConsultation(life: Life) {
  const issue = blocked(life);
  if (issue) return issue;
  if (!life.personalCare?.assessed) return 'There is no consultation to clear.';
  delete life.personalCare.assessed;
  return null;
}

export function bookingIssue(life: Life, id: ProcedureId, surgeonId: SurgeonId) {
  const procedure = findProcedure(id);
  const surgeon = surgeons.find((item) => item.id === surgeonId);
  if (!procedure || !surgeon) return 'Choose a procedure and a surgeon.';
  const issue = surgeryIssue(life, procedure);
  if (issue) return issue;
  const assessment = life.personalCare?.assessed;
  if (!assessment || assessment.year !== life.year || assessment.city !== life.character.city ||
    assessment.procedure !== id || assessment.surgeon !== surgeonId || assessment.fee !== surgeryFee(life, procedure, surgeon)) {
    return 'Complete a current consultation and review the quote before booking.';
  }
  return life.character.bank < assessment.fee ? 'Your balance does not cover this procedure.' : null;
}

export function performSurgery(life: Life, id: ProcedureId, surgeonId: SurgeonId) {
  const issue = bookingIssue(life, id, surgeonId);
  if (issue) return issue;
  const care = personalCareState(life);
  const assessment = care.assessed!;
  const procedure = findProcedure(id)!;
  const surgeon = surgeons.find((item) => item.id === surgeonId)!;
  const quote = cosmeticQuote(life, procedure, surgeon);
  const random = npcRandom(life, `cosmetic:${id}`, life.year);
  const roll = random.integer(0, 99);
  const outcome = roll < quote.complication ? 'complication' :
    roll < quote.complication + quote.satisfactory ? 'satisfactory' : roll < 96 ? 'neutral' : 'disappointing';
  let medicalCase: string | undefined;
  let urgent = false;
  if (outcome === 'complication') {
    const condition = startIllness(life, 'cosmetic-complication', undefined, 'My elective procedure needed medical follow-up.', false);
    if (!condition) return 'The clinic recommends reviewing your existing medical cases first.';
    urgent = random.next() < .22 && procedure.complexity >= 2;
    if (urgent) {
      condition.level = 'severe';
      condition.urgent = true;
    }
    medicalCase = caseId(condition);
  }
  const ready = life.year + (medicalCase ? 1 : procedure.recovery);
  care.records = [...(care.records ?? []), { ...assessment, outcome, ready, stage: 'recovering', ...(medicalCase ? { medicalCase } : {}) }];
  delete care.assessed;
  const story = urgent ? 'The complication needs urgent care. Visit the Emergency Room in Doctors.' :
    outcome === 'complication' ? 'The procedure led to a complication. Visit Doctors for the new case before cosmetic follow-up.' :
    outcome === 'satisfactory' ? 'The procedure went as planned. The surgeon will review the result once recovery is complete.' :
      outcome === 'neutral' ? 'The initial change was subtle. The surgeon scheduled a review.' :
        'The initial result fell short of what I hoped for. The surgeon scheduled a review.';
  medicalEntry(life, { patient: playerPatient, event: 'procedure', detail: procedure.title,
    expense: { gross: assessment.fee, public: 0, insurer: 0, patient: assessment.fee } });
  recordNotice(life, 'health', outcome === 'complication' ? 'Surgery Complication' : 'Cosmetic Recovery',
    `${surgeonName(assessment.city, surgeon.id)} completed my ${procedure.title.toLowerCase()} at ${venueFor(assessment.city, 'hospital').name}. ${story}`,
    { bank: -assessment.fee }, 'personal');
  return null;
}

export function followUpIssue(life: Life) {
  const issue = blocked(life);
  if (issue) return issue;
  const healing = currentRecovery(life);
  if (!healing) return 'There is no procedure awaiting follow-up.';
  if (healing.medicalCase && life.illnesses.some((item) => caseId(item) === healing.medicalCase)) {
    return 'Resolve the complication through Doctors before this follow-up.';
  }
  return life.year < healing.ready ? `Follow-up is available in ${healing.ready} after recovery.` : null;
}

export function finishSurgery(life: Life) {
  const issue = followUpIssue(life);
  if (issue) return issue;
  const care = personalCareState(life);
  const healing = currentRecovery(life)!;
  const procedure = findProcedure(healing.procedure)!;
  const appearance = life.character.appearance;
  const before = life.character.attributes.looks;
  const remaining = Math.max(0, 6 - (care.records ?? []).reduce((sum, item) =>
    sum + (item.procedure !== 'botox' ? Math.max(0, item.change ?? 0) : 0), 0));
  const satisfactory = healing.outcome === 'satisfactory';
  const privateProcedure = procedure.id === 'enlargement' || procedure.id === 'gender-affirming';
  const delta = privateProcedure ? 0 : procedure.id === 'botox' ? Number(satisfactory) :
    satisfactory ? Math.min(remaining, procedure.feature ? 2 : 1) : healing.outcome === 'disappointing' ? -1 : 0;
  if (satisfactory) life.character.appearance = cosmeticPreview(appearance, procedure, healing.target);
  const result = satisfactory && procedure.feature ? `The chosen ${procedure.feature === 'eyes' ? 'eye shape' : 'nose shape'} is now visible in my portrait.` :
    satisfactory && procedure.id === 'enlargement' ? 'At follow-up, the surgeon confirmed that the intended change in size had healed.' :
    satisfactory && procedure.id === 'gender-affirming' ? 'The surgeon confirmed that I had healed and we reviewed the result together.' :
    satisfactory && procedure.id === 'botox' ? 'I was pleased with the subtle temporary change. It will fade after Age Up.' :
      satisfactory ? 'I was pleased with the result. This change is outside the detail shown in my pixel portrait.' :
        healing.outcome === 'complication' ? 'My complication was resolved. I kept the appearance I had before the procedure.' :
          healing.outcome === 'disappointing' ? 'The result did not meet my expectations. My portrait stayed as it was.' :
            'The result was subtle and my portrait stayed as it was.';
  const notice = recordNotice(life, 'health', 'Cosmetic Follow-up', result,
    procedure.id === 'gender-affirming' && satisfactory ? { happiness: 4 } : { looks: delta });
  const change = life.character.attributes.looks - before;
  if (procedure.id === 'botox' && change > 0) care.temporary = { until: life.year + 1, change };
  care.records = care.records!.map((item) => item === healing ? { ...item, stage: 'complete', followUp: life.year, change } : item);
  if (!privateProcedure) notice.meter = resultMeter('Looks', before, life.character.attributes.looks);
  return null;
}

export function advanceAppearance(life: Life) {
  const care = personalCareState(life);
  delete care.assessed;
  if (care.temporary && care.temporary.until <= life.year) {
    record(life, 'life', 'The temporary cosmetic effect faded.', { looks: -care.temporary.change });
    delete care.temporary;
  }
  if (life.character.age < 8 || life.year % 3 !== 0) return;
  const { looks } = life.character.attributes;
  const style = care.styled === life.year - 1;
  const healthyRoutine = !!life.lifestyle && life.lifestyle.sleep >= 62 && life.lifestyle.recovery >= 58;
  const permanent = (care.records ?? []).reduce((sum, item) => sum + (item.procedure === 'botox' ? 0 : item.change ?? 0), 0);
  const target = clamp(care.baseline + permanent + (healthyRoutine ? 4 : 0) + (style ? 1 : 0));
  const roll = npcRandom(life, 'natural-appearance-change', life.year).integer(0, 5);
  const direction = looks < target - 1 ? 1 : looks > target + 1 ? -1 : roll === 0 ? -1 : roll === 5 ? 1 : 0;
  if (direction && (roll >= 3 || Math.abs(looks - target) <= 1)) life.character.attributes.looks = clamp(looks + direction);
}

export function closeAppearanceOnDeath(life: Life) {
  const care = life.personalCare;
  if (!care) return;
  delete care.assessed;
  if (care.temporary && care.temporary.until <= life.year) {
    life.character.attributes.looks = clamp(life.character.attributes.looks - care.temporary.change);
  }
  delete care.temporary;
  const recovery = currentRecovery(life);
  if (recovery) care.records = care.records?.map((item) => item === recovery ? { ...item, stage: 'interrupted' } : item);
}
