import { worldForCity } from './internationalWorld.ts';
import { doctorName, doctors } from '../data/doctors.ts';
import { venueFor } from '../data/localVenues.ts';
import { clinicalDefinition } from '../data/medicalCatalog.ts';
import { clinicalState, inpatient } from './advancedMedical.ts';
import { recordContactDeath } from './death.ts';
import { findContact } from './school.ts';
import { clamp, record } from './journal.ts';
import { recordNotice } from './eventNotices.ts';
import { familyMedicalOffer, payFamilyMedical } from './familyMedicalSupport.ts';
import type { FamilyMedicalSupport } from './familyMedicalSupport.ts';
import { archiveMedicalCase } from './medicalRecords.ts';
import { beginMedicalYear, finishMedicalYear, progressClinicalCase, renewMedicalCoverage } from './medicalProgress.ts';
import { commitMedicalPayment, medicalEntry, medicalPayment, medicalVisitCity } from './medicalFinance.ts';
import type { MedicalPayment } from './medicalFinance.ts';
import { activeCaseLimit, caseHistoryLimit, caseId, eyeCase, illnesses, medicalVisitLimit,
  mostSevereIllness, patientCaseLimit, playerPatient, visibleCase } from './healthTypes.ts';
import type { HealthVisit, IllnessCase, IllnessId, IllnessLevel, PatientService, Treatment } from './healthTypes.ts';
import type { Contact, Life } from './types.ts';
import { conditioning } from './lifestyleState.ts';
import { allContacts, ensureNpc, isFamily, npcProfile, npcRandom, npcTiers } from './npcs.ts';
import { healthExpense } from './pricing.ts';
import { activeFor, canMeetRecreationally, takingSpace } from './relationships.ts';
import { hasMetPlayer } from './introductions.ts';
import { pickStory } from './stories.ts';
import { hasKnownInfection, isReproductiveService, reproductiveQuote, visitReproductiveCare } from './reproductiveHealth.ts';

const effects: Record<IllnessLevel, { health: number; cost: number }> = {
  mild: { health: 2, cost: 250 }, moderate: { health: 4, cost: 750 }, severe: { health: 9, cost: 1600 },
};
const emergencyCost = 3600;
const annualLossLimit = 12;
export const donations = {
  'donate-blood': { reward: 0, title: 'Blood Donation', text: 'I donated blood at the clinic.' },
  'donate-plasma': { reward: 400, title: 'Plasma Donation', text: 'I donated plasma at the clinic.' },
} as const;

type VisitQuote = { fee: number; covered?: number; payment?: MedicalPayment; chance?: number; issue: string | null; support?: FamilyMedicalSupport };
type CaseVisit = Extract<HealthVisit, { patient: string }>;

export const activeIllness = (life: Life, patient = playerPatient) =>
  mostSevereIllness(life.illnesses.filter(({ status }) => status !== 'remission'), patient);

export function canAccompany(life: Life, person: Contact) {
  return person.alive && hasMetPlayer(life, person.id) &&
    (isFamily(life, person.id) || ('friend' in person && person.friend) || activeFor(life, person.id));
}

export function accompanimentIssue(life: Life, patient: Contact, urgent: boolean, support = false) {
  if (!support && life.character.age < 18) return 'Arrange another person’s care from age 18.';
  if (!canMeetRecreationally(life, patient)) return 'Be in the same city or arrange a visit to accompany this patient.';
  if (!urgent && (patient.bond.resentment >= 65 || takingSpace(life, patient.id) ||
    !isFamily(life, patient.id) && patient.bond.trust < 38)) return 'They prefer to arrange their own care.';
  return null;
}

export function caseVisibleToPlayer(life: Life, condition: IllnessCase, person?: Contact) {
  return visibleCase(condition) && (condition.patient === playerPatient || (!!person && canAccompany(life, person)));
}

export function matchesService(condition: IllnessCase, service: PatientService) {
  if (inpatient(condition) || condition.status === 'remission') return false;
  if (service === 'emergency') return condition.urgent === true;
  if (service === 'optometrist') return !condition.urgent && eyeCase(condition);
  if (service === 'monitor') return condition.patient === playerPatient && condition.level !== 'severe' && !condition.urgent &&
    !clinicalDefinition(condition.illness) && condition.illness !== 'vision-limitation' && illnesses[condition.illness].recovery >= .83;
  const clinical = clinicalDefinition(condition.illness);
  return !eyeCase(condition) && !condition.urgent &&
    (!clinical || (clinical.kind !== 'mental' && condition.diagnosis !== 'diagnosed' && condition.clinical?.referred === undefined));
}

function selectedCase(life: Life, visit: CaseVisit, npc?: Contact) {
  const matches = life.illnesses.filter((item) => item.patient === visit.patient && matchesService(item, visit.service) &&
    caseVisibleToPlayer(life, item, npc));
  if (visit.caseId) return matches.find((item) => caseId(item) === visit.caseId);
  return matches.length === 1 ? matches[0] : undefined;
}

function performance(life: Life, condition: IllnessCase, provider: typeof doctors[number], npc?: Contact) {
  const routine = illnesses[condition.illness].recovery >= .83 && condition.level !== 'severe';
  const expertise = routine ? { community: 22, experienced: 9, specialist: -4 } : { community: -8, experienced: 0, specialist: 3 };
  const age = npc?.age ?? life.character.age;
  const health = npc?.health ?? life.character.attributes.health;
  const unsuccessful = condition.history?.filter(({ kind, outcome }) => kind === 'doctor' && (outcome === 'unchanged' || outcome === 'follow-up')).length ?? 0;
  return Math.max(20, Math.min(95, provider.chance + expertise[provider.id] - (condition.level === 'severe' ? 15 : 0) +
    (health - 65) * .10 - Math.max(0, age - 65) * .12 + Math.min(8, unsuccessful * 4)));
}

function localFee(life: Life, patient: Contact | undefined, base: number) {
  const city = medicalVisitCity(life, patient);
  return healthExpense(worldForCity(life, city), city, base);
}

function strongestGrief(life: Life) {
  return Object.values(life.social.relationships).reduce<typeof life.social.relationships[string] | undefined>(
    (highest, state) => (state.grief?.intensity ?? 0) > (highest?.grief?.intensity ?? 0) ? state : highest, undefined);
}

function donationIssue(life: Life) {
  if (life.character.age < 18) return 'Available from age 18.';
  if (life.medical?.donations?.at(-1)?.year === life.year || life.usedActions.some((key) => key === 'paid-plasma' || key === 'donation')) {
    return 'Wait until next year to donate again.';
  }
  const recentSeriousIllness = life.medical?.resolved?.some(({ year, case: item }) => year === life.year &&
    item.patient === playerPatient && item.history?.some((visit) => visit.outcome === 'stabilized' || visit.outcome === 'complication'));
  if (life.character.attributes.health < 65 || recentSeriousIllness || life.illnesses.some((item) =>
    item.patient === playerPatient && !eyeCase(item) &&
      (item.status !== 'remission' && (item.status !== 'managed' || item.level === 'severe' || inpatient(item)))) || hasKnownInfection(life, playerPatient) ||
    life.social.pregnancies?.some(({ mother }) => mother === playerPatient)) return 'The clinic is deferring donation while you have a relevant health concern.';
  return null;
}

export function healthcareQuote(life: Life, visit: HealthVisit): VisitQuote {
  if (isReproductiveService(visit.service)) return reproductiveQuote(life, visit.service);
  const { character } = life;
  const blocked = character.causeOfDeath ? 'This life has already ended.' : life.pending ? 'Resolve the pending decision first.' : null;
  if ('patient' in visit) {
    const { patient, service } = visit;
    const self = patient === playerPatient;
    const npc = self ? undefined : findContact(life, patient);
    if (!self && (!npc?.alive || !canAccompany(life, npc))) return { fee: 0, issue: blocked ?? 'You can accompany living family members and friends.' };
    const condition = selectedCase(life, visit, npc);
    if (!condition) return { fee: 0, issue: blocked ?? 'Choose an available medical case for this service.' };

    const provider = visit.service === 'doctor' ? doctors.find(({ id }) => id === visit.provider) : undefined;
    if (service === 'doctor' && !provider) return { fee: 0, issue: 'This doctor is unavailable.' };
    const eyeBase = condition.diagnosis === 'diagnosed' && condition.illness === 'vision-limitation' ? 850 : 500;
    const price = provider ? Math.round(effects[condition.level].cost * provider.price) : service === 'emergency' ? emergencyCost :
      service === 'monitor' ? 0 : eyeBase;
    const minorPublicCare = (npc?.age ?? character.age) < 18 && (!provider || provider.id === 'community');
    const local = localFee(life, npc, price);
    const payment = medicalPayment(life, local, {
      service: service === 'optometrist' ? 'optometry' : service === 'emergency' ? 'emergency' : 'consultation',
      city: medicalVisitCity(life, npc), noCharge: minorPublicCare, publicCare: service === 'emergency', insured: self, patient: npc,
    });
    const waiting = condition.recheck !== undefined && condition.recheck > life.year;
    const issue = blocked ?? (npc ? accompanimentIssue(life, npc, !!condition.urgent) : null) ??
      (service !== 'emergency' && waiting ? 'The next review is available after Age Up.' : null) ??
      (service === 'doctor' && condition.history?.some(({ year, kind, outcome }) =>
        year === life.year && kind === 'doctor' && outcome !== 'assessment') ? 'Treatment is already recorded for this year.' : null) ??
      (service === 'monitor' && condition.history?.some(({ kind, year }) => kind === 'monitor' && year === life.year) ?
        'You already monitored these symptoms this year. See a doctor if they continue.' : null) ??
      (service === 'optometrist' && condition.status === 'managed' ? 'The current prescription is up to date.' : null);
    return { fee: payment.patient, covered: payment.public, payment, chance: provider ? performance(life, condition, provider, npc) : undefined,
      ...familyMedicalOffer(life, payment.patient, self, issue, 'Your balance does not cover this visit.') };
  }

  if (visit.service === 'psychiatrist') {
    const payment = medicalPayment(life, localFee(life, undefined, 400),
      { city: medicalVisitCity(life), service: 'mental', noCharge: character.age < 18 });
    const fee = payment.patient;
    const support = life.medical?.counseling;
    const issue = blocked ?? (character.age < 13 ? 'Available from age 13.' : null) ??
      (support?.last === life.year || life.usedActions.includes('psychiatry') ? 'Allow time before your next session. Check back next year.' : null);
    return { fee, payment, ...familyMedicalOffer(life, fee, true, issue, 'Your balance does not cover this visit.') };
  }
  return { fee: 0, issue: blocked ?? donationIssue(life) };
}

function storeTreatment(condition: IllnessCase, treatment: Treatment) {
  condition.history = [...(condition.history ?? []), treatment].slice(-caseHistoryLimit);
}

function careResult(life: Life, condition: IllnessCase, service: PatientService, chance: number, provider?: string): [Treatment['outcome'], string] {
  const definition = illnesses[condition.illness];
  if (service === 'emergency') {
    const known = condition.diagnosis === 'diagnosed';
    condition.diagnosis = 'diagnosed';
    condition.level = condition.level === 'severe' && definition.max === 'severe' ? 'moderate' : condition.level;
    condition.status = 'stabilized';
    delete condition.urgent;
    delete condition.recheck;
    const followUp = clinicalDefinition(condition.illness)?.hospital ?
      'The hospital can review admission and treatment next.' : 'A doctor can review the condition now.';
    return ['stabilized', `${known ? '' : `The clinic identified ${definition.name.toLowerCase()}. `}The urgent symptoms stabilized. ${followUp}`];
  }
  const advanced = clinicalDefinition(condition.illness);
  if (advanced && service === 'doctor') {
    clinicalState(condition).referred = life.year;
    condition.diagnosis = 'under-review';
    condition.status = 'follow-up';
    return ['assessment', 'The doctor assessed the symptoms and made an appropriate referral. A specialist can complete the assessment.'];
  }
  if (service === 'optometrist') {
    if (condition.illness === 'eye-strain') {
      condition.diagnosis = 'diagnosed';
      return ['recovery', 'The exam found temporary eye strain. The discomfort eased later that year.'];
    }
    if (condition.diagnosis !== 'diagnosed') {
      condition.diagnosis = 'diagnosed';
      condition.status = 'follow-up';
      return ['assessment', 'The exam found a persistent vision limitation. Prescription glasses are available at a follow-up visit.'];
    }
    if (condition.status === 'managed') return ['managed', 'The follow-up found the current prescription is still suitable.'];
    condition.status = 'managed';
    return ['managed', condition.patient === playerPatient ?
      'I received a prescription. I can manage my prescribed frames through the optometrist.' :
      'The optometrist supplied prescription glasses to manage their vision limitation.'];
  }

  const random = npcRandom(life, `medical-care:${caseId(condition)}:${condition.history?.length ?? 0}:${provider ?? service}`, life.year);
  const roll = random.next() * 100;
  if (service === 'monitor') {
    if (roll < definition.recovery * 92) return ['recovery', 'The symptoms cleared later that year.'];
    condition.status = 'follow-up';
    return ['follow-up', 'The symptoms had not cleared. A doctor can assess them.'];
  }

  if (!condition.diagnosis && condition.level === 'severe' && roll > chance + 12) {
    condition.diagnosis = 'under-review';
    condition.status = 'follow-up';
    condition.recheck = life.year + 1;
    return ['assessment', 'The exam narrowed down the cause. A follow-up is available next year.'];
  }
  const earlier = condition.diagnosis === 'diagnosed';
  condition.diagnosis = 'diagnosed';
  const finding = earlier ? '' : `The doctor identified ${definition.name.toLowerCase()}. `;
  const report = (outcome: Treatment['outcome'], ...stories: string[]): [Treatment['outcome'], string] =>
    [outcome, finding + pickStory(life, `medical-result:${caseId(condition)}:${outcome}`, stories, {})];
  if (roll < chance) {
    if (condition.level !== 'severe' && (definition.recovery >= .72 || condition.status === 'stabilized' || roll < chance * .64)) {
      return report('recovery', 'The symptoms cleared later that year.', 'The treatment worked and the symptoms resolved with time.',
        'The patient recovered after the visit.');
    }
    const improved = condition.level === 'severe';
    if (improved) condition.level = 'moderate';
    condition.status = 'follow-up';
    if (improved) delete condition.recheck;
    else condition.recheck = life.year + 1;
    return report('partial', 'The symptoms improved. The clinic recommends another review.',
      'The patient felt some relief, but the clinic advised a follow-up.', 'Treatment helped some of the symptoms. Another review is needed.');
  }

  condition.status = 'follow-up';
  condition.recheck = life.year + 1;
  if (condition.level === 'severe' && roll >= 98 && condition.illness === 'pneumonia') {
    condition.urgent = true;
    return ['complication', `${finding}Symptoms worsened unexpectedly. The clinic referred the patient for emergency care.`];
  }
  if (roll < chance + 12) return report('follow-up', 'The clinic will review the response after Age Up.',
    'The response is still uncertain. The clinic requested a review next year.');
  return report('unchanged', 'The symptoms remained unchanged. The clinic will review them next year.',
    'There was no noticeable relief after treatment. A follow-up is available next year.');
}

function runCaseVisit(life: Life, condition: IllnessCase, visit: { service: PatientService; fee: number; payment?: MedicalPayment;
  chance?: number; provider?: typeof doctors[number]; npc?: Contact; payer: Treatment['payer'];
  family?: Exclude<FamilyMedicalSupport, { refusal: string }> }) {
  const { service, fee, payment, chance = 90, provider, npc, payer } = visit;
  const covered = (payment?.public ?? 0) + (payment?.insurer ?? 0);
  const family = visit.family?.amount ?? 0;
  const paymentStory = visit.family ? payFamilyMedical(life, visit.family) : '';
  const alreadyDiagnosed = condition.diagnosis === 'diagnosed';
  const [outcome, result] = careResult(life, condition, service, chance, provider?.id);
  storeTreatment(condition, { year: life.year, kind: service, outcome, paid: fee, covered, payer });
  if (outcome === 'recovery') archiveMedicalCase(life, condition);
  const relief = outcome === 'recovery' && condition.illness !== 'eye-strain' ? 1 : 0;
  if (npc) npc.health = clamp(npc.health + relief);
  if (payer === 'patient' && npc) ensureNpc(life, npc).savings -= fee;
  if (!alreadyDiagnosed && condition.diagnosis === 'diagnosed') {
    medicalEntry(life, { patient: condition.patient, event: 'diagnosis', detail: `The examination identified ${illnesses[condition.illness].name.toLowerCase()}.` }, condition);
  }
  medicalEntry(life, { patient: condition.patient, event: outcome === 'recovery' ? 'recovery' :
    outcome === 'complication' ? 'complication' : service === 'monitor' ? 'monitoring' : 'treatment', detail: result,
    ...(payment && payment.gross ? { expense: commitMedicalPayment(life, { ...payment, patient: fee,
      ...(family ? { family } : {}) }) } : {}) }, condition, payer === 'player');
  if (payer === 'patient' && !caseVisibleToPlayer(life, condition, npc)) return;
  const city = medicalVisitCity(life, npc);
  const facility = service === 'monitor' ? undefined : venueFor(city, service === 'emergency' ? 'hospital' : 'clinic');
  const destination = facility && (provider ? `${doctorName(provider, city)} at ${facility.name}` :
    service === 'emergency' ? `the emergency room at ${facility.name}` : `the optometrist at ${facility.name}`);
  const title = service === 'doctor' ? 'Doctor Visit' : service === 'emergency' ? 'Emergency Room Visit' :
    service === 'monitor' ? 'Monitoring Symptoms' : 'Eye Care Visit';
  const text = !destination ? pickStory(life, 'monitoring-symptoms', [
    'I kept an eye on my symptoms to see how they changed.', 'I gave my symptoms time and checked whether they eased.',
  ]) : payer === 'patient' ? `${npc?.name} told me about their visit to ${destination}.` :
    npc ? `I accompanied ${npc.name} to ${destination}.` : `I went to ${destination}.`;
  if (payer === 'patient' && npc && outcome !== 'complication' && service !== 'emergency') {
    record(life, 'health', `${text} ${result}`);
    return;
  }
  const notice = recordNotice(life, 'health', title, `${text} ${result}${covered ? ' Health coverage reduced the bill.' : ''}${paymentStory}`,
    { health: npc ? 0 : relief, bank: payer === 'player' ? -fee : 0 }, 'medical');
  if (payer === 'player' && fee === 0 && family) {
    const label = family.parent.role === 'Mother' || family.parent.role === 'Father' ? family.parent.role : family.parent.name;
    notice.context = { coveredBy: `Paid by ${label}` };
  }
  if (!npc && (service === 'emergency' || condition.urgent ||
    service === 'optometrist' && condition.illness === 'vision-limitation' && outcome === 'assessment')) {
    notice.details = { kind: 'medical-care', caseId: caseId(condition) };
  }
}

export function visitHealthcare(life: Life, visit: HealthVisit) {
  const { fee, payment, chance, issue, support } = healthcareQuote(life, visit);
  if (issue) return issue;
  if (support && 'refusal' in support) return support.refusal;
  if (isReproductiveService(visit.service)) {
    visitReproductiveCare(life, visit.service, fee, payment);
  } else if ('patient' in visit) {
    const npc = visit.patient === playerPatient ? undefined : findContact(life, visit.patient);
    const condition = selectedCase(life, visit, npc)!;
    const provider = visit.service === 'doctor' ? doctors.find(({ id }) => id === visit.provider) : undefined;
    runCaseVisit(life, condition, { service: visit.service, fee: support ? 0 : fee, payment, chance, provider, npc, payer: 'player', family: support });
  } else if (visit.service === 'psychiatrist') {
    const grief = strongestGrief(life);
    const { stress, happiness } = life.character.attributes;
    const loss = (grief?.grief?.intensity ?? 0) >= 12 ? grief?.grief : undefined;
    const preventive = !loss && stress < 20 && happiness > 45 && life.medical?.counseling?.followUp !== life.year;
    if (grief && loss) grief.grief = { ...loss, intensity: loss.intensity - 7 };
    life.medical ??= {};
    life.medical.counseling = { last: life.year,
      ...(stress >= 35 || happiness <= 40 || (loss?.intensity ?? 0) >= 20 ? { followUp: life.year + 1 } : {}) };
    const text = (preventive ? pickStory(life, 'counseling:preventive', [
      'I checked in with a psychiatrist and talked about ways to cope if things became difficult.',
      'I used a psychiatry session to review my wellbeing and the support I could turn to.',
    ]) : loss ? pickStory(life, 'counseling:grief', [
      'I talked about a loss during a psychiatry session.', 'I had space to talk about someone I missed and how grief had affected my day.',
    ], {}) : happiness <= 45 ? pickStory(life, 'counseling:mood', [
      'I talked about how I had been feeling and made a plan for support.', 'I discussed my low mood and what support I could turn to.',
    ], {}) : pickStory(life, 'counseling:stress', [
      'I talked through some of my stress during a psychiatry session.', 'The psychiatrist helped me talk through the pressures that had been building up.',
    ], {})) + (life.medical.counseling.followUp ? ' We agreed to check in again next year.' : '') + (support ? payFamilyMedical(life, support) : '');
    const paid = support ? 0 : fee;
    medicalEntry(life, { patient: playerPatient, event: 'treatment', detail: text,
      ...(payment ? { expense: commitMedicalPayment(life, { ...payment, patient: paid, ...(support && { family: support.amount }) }) } : {}) });
    recordNotice(life, 'health', 'Psychiatry Session', text,
      { stress: -Math.min(stress, preventive ? 2 : 8), happiness: happiness <= 45 ? 2 : 0, bank: -paid }, 'medical');
  } else {
    const service = visit.service;
    if (service !== 'donate-blood' && service !== 'donate-plasma') return 'This service is unavailable.';
    const { title, text } = donations[service];
    const reward = donationReward(life, service);
    life.medical ??= {};
    life.medical.donations = [...(life.medical.donations ?? []), { year: life.year, service, reward }].slice(-medicalVisitLimit);
    recordNotice(life, 'health', title, reward ? `${text} I received compensation for the donation.` : text, { happiness: 1, bank: reward }, 'medical');
  }
  return null;
}

export function donationReward(life: Life, service: keyof typeof donations) {
  return donationIssue(life) ? 0 : Math.min(Number.MAX_SAFE_INTEGER - life.character.bank, localFee(life, undefined, donations[service].reward));
}

export function canStartIllness(life: Life, illness: IllnessId, patient = playerPatient) {
  const current = life.illnesses.filter((item) => item.patient === patient);
  return life.illnesses.length < activeCaseLimit && current.length < patientCaseLimit && !current.some((item) => item.illness === illness);
}

export function startIllness(life: Life, illness: IllnessId, npc?: Contact, source?: string, announce = true) {
  const patient = npc?.id ?? playerPatient;
  if (!canStartIllness(life, illness, patient) || (npc && !npc.alive) || (!npc && life.character.causeOfDeath)) return;
  const { onset: level, symptoms } = illnesses[illness];
  const clinical = clinicalDefinition(illness);
  const health = npc?.health ?? life.character.attributes.health;
  const disclosed = npc && canAccompany(life, npc) && (isFamily(life, npc.id) || npc.bond.trust >= 50);
  life.medical ??= {};
  const serial = (life.medical.nextCase ?? 0) + 1;
  life.medical.nextCase = serial;
  const condition: IllnessCase = { patient, illness, level, started: life.year, status: 'active', id: `medical-${serial}`,
    ...(illness === 'pneumonia' && health < 63 || illness === 'major-trauma' ? { urgent: true } : {}),
    ...(clinical ? { clinical: { progress: 0 } } : {}), ...(disclosed ? { disclosed: true } : {}) };
  life.illnesses.push(condition);
  const loss = Math.min(clinical ? clinical.kind === 'injury' && level === 'severe' ? 3 : 0 :
    illness === 'vision-limitation' ? 0 : effects[level].health, Math.max(0, health - 1));
  medicalEntry(life, { patient, event: 'symptoms', detail: symptoms }, condition);
  if (npc) npc.health -= loss;
  if (announce && (!npc || disclosed)) {
    const text = npc ? `${npc.name} told me about their symptoms: ${symptoms.toLowerCase()}.` :
      `${source ? source + ' ' : ''}I noticed ${symptoms.toLowerCase()}.`;
    const title = condition.urgent || condition.level === 'severe' ? 'Serious Symptoms' :
      clinical?.kind === 'injury' ? 'Injury' : npc ? `${npc.name} Is Ill` : 'I Fell Ill';
    const stamina = illness === 'vision-limitation' ? 0 : level === 'mild' ? -1 : level === 'moderate' ? -3 : -6;
    const impact = npc ? {} : { health: -loss, energy: stamina, stress: level === 'severe' ? 3 : 0 };
    if (condition.urgent || level === 'severe') {
      const notice = recordNotice(life, 'health', title, condition.urgent ? `${text} These symptoms need urgent care.` : text, impact);
      if (!npc) notice.details = { kind: 'medical-care', caseId: caseId(condition) };
    } else record(life, 'health', text, impact);
  }
  return condition;
}

function independentCare(life: Life, condition: IllnessCase, npc: Contact, tier: number, roll: number) {
  if (condition.status === 'managed' || life.illnesses.some((item) => item.patient === npc.id && inpatient(item))) return false;
  const urgent = condition.urgent === true;
  const profile = npcProfile(life, npc);
  const chance = (condition.level === 'severe' ? .78 : condition.level === 'moderate' ? .44 : .22) +
    (profile.traits.discipline - 50) * .004 + (tier === 1 ? .11 : tier === 3 ? -.16 : 0);
  if (!urgent && (roll >= chance || (condition.recheck ?? 0) > life.year ||
    condition.history?.some(({ year, kind, outcome }) => year === life.year && kind === 'doctor' && outcome !== 'assessment'))) return false;
  const service = urgent ? 'emergency' : eyeCase(condition) ? 'optometrist' : 'doctor';
  const provider = service === 'doctor' ? doctors[0] : undefined;
  const price = localFee(life, npc, service === 'emergency' ? emergencyCost : service === 'doctor' ? effects[condition.level].cost :
    condition.diagnosis === 'diagnosed' ? 850 : 500);
  const payment = medicalPayment(life, price, { city: npc.city, insured: false, patient: npc, noCharge: npc.age < 18, publicCare: urgent,
    cash: profile.savings, service: urgent ? 'emergency' : service === 'optometrist' ? 'optometry' : 'consultation' });
  const fee = payment.patient;
  if (profile.savings < fee) return false;
  runCaseVisit(life, condition, { service, fee, payment, chance: provider && performance(life, condition, provider, npc),
    provider, npc, payer: 'patient' });
  return true;
}

function annualOutcome(life: Life, condition: IllnessCase, outcome: Treatment['outcome']) {
  storeTreatment(condition, { year: life.year, kind: 'annual', outcome, paid: 0, covered: 0, payer: 'patient' });
}

function progressIllness(life: Life, condition: IllnessCase, npc: Contact | undefined, tier: number, lossBudget: Map<string, number>) {
  const health = npc?.health ?? life.character.attributes.health;
  if (!health || condition.started >= life.year) return;
  const definition = illnesses[condition.illness];
  const age = npc?.age ?? life.character.age;
  const random = npcRandom(life, `medical-progress:${caseId(condition)}`, life.year);
  if (npc && independentCare(life, condition, npc, tier, random.next())) return;
  if (condition.illness === 'vision-limitation') return;
  const recovery = definition.recovery + (condition.status === 'stabilized' ? .22 : 0) -
    (condition.level === 'severe' ? (age >= 60 ? .12 : .05) + Math.max(0, 55 - health) / 450 : 0);
  if (!condition.urgent && (random.next() < recovery || (condition.level !== 'severe' && life.year - condition.started >= 2))) {
    annualOutcome(life, condition, 'recovery');
    archiveMedicalCase(life, condition);
    if (npc) npc.health = clamp(npc.health + 1);
    const name = condition.diagnosis === 'diagnosed' ? definition.name.toLowerCase() : 'the symptoms';
    medicalEntry(life, { patient: condition.patient, event: 'recovery', detail: `Recovered from ${name}.` }, condition);
    if (caseVisibleToPlayer(life, condition, npc)) {
      record(life, 'health', npc ? `${npc.name} recovered from ${name}.` : `I recovered from ${name}.`, npc ? undefined : { health: 1 });
    }
    return;
  }
  const worsening = definition.max === 'severe' && condition.level === 'moderate' &&
    random.next() < (age >= 60 || health < 55 ? .36 : .15);
  if (worsening) {
    condition.level = 'severe';
    if (health < 58 || random.next() < .30) condition.urgent = true;
  }
  const annual = lossBudget.get(condition.patient) ?? 0;
  const loss = Math.min(annualLossLimit - annual, condition.level === 'mild' ? 1 : effects[condition.level].health,
    condition.level === 'severe' ? health : health - 1);
  lossBudget.set(condition.patient, annual + loss);
  if (npc) npc.health = clamp(health - loss);
  const known = condition.diagnosis === 'diagnosed';
  const name = known ? definition.name.toLowerCase() : 'symptoms';
  const text = `${npc ? `${npc.name}’s` : 'My'} ${name} ${worsening ? 'worsened' : 'persisted'}.` +
    (condition.urgent ? ' Emergency care is needed.' : '');
  if (!npc) {
    if (worsening) recordNotice(life, 'health', 'Symptoms Worsened', text,
      { health: -loss, energy: -4, stress: 2 }).details = { kind: 'medical-care', caseId: caseId(condition) };
    else record(life, 'health', text, { health: -loss });
  } else if (worsening && npc.health > 0 && caseVisibleToPlayer(life, condition, npc)) {
    recordNotice(life, 'health', 'Symptoms Worsened', text);
  }
  if (condition.level === 'severe' && health - loss === 0) {
    annualOutcome(life, condition, 'death');
    medicalEntry(life, { patient: condition.patient, event: 'death', detail: 'An observed complication was fatal.' }, condition);
    archiveMedicalCase(life, condition);
    if (npc) recordContactDeath(life, npc, known && caseVisibleToPlayer(life, condition, npc) ? definition.name : 'Illness complications', 'health');
    else return definition.name;
  } else {
    condition.status = 'follow-up';
    if (worsening) medicalEntry(life, { patient: condition.patient, event: 'complication', detail: 'Symptoms worsened.' }, condition);
    annualOutcome(life, condition, worsening ? 'complication' : 'follow-up');
    if (worsening && condition.illness === 'flu' && health < 44 && random.next() < .24) startIllness(life, 'pneumonia', npc);
  }
}

function conditionRisk(life: Life, illness: IllnessId) {
  if (!life.lifestyle) return 0;
  const state = life.lifestyle;
  if (illness === 'migraine' || illness === 'eye-strain') return (63 - state.sleep) * .0006 + state.strain * .00032;
  if (illness === 'stomach-bug') return (60 - state.nutrition) * .00046;
  if (illness === 'vision-limitation') return 0;
  return (58 - conditioning(state)) * .00032 + (58 - state.recovery) * .00032 +
    (60 - state.nutrition) * .00022 + (60 - state.sleep) * .00026;
}

function chooseIllness(age: number, health: number, random: ReturnType<typeof npcRandom>): IllnessId {
  const roll = random.next();
  if (age >= 12 && roll < .075 + (age >= 55 ? .035 : 0)) return 'vision-limitation';
  if ((age >= 55 || health < 52) && roll < .21) return 'pneumonia';
  if (roll < .46) return random.pick(['flu', 'bronchitis', 'migraine']);
  return random.pick(['cold', 'stomach-bug', 'eye-strain']);
}

export function advanceIllnesses(life: Life, allowOnset = true) {
  if (life.medical?.lastProgressed === life.year) return;
  life.medical ??= {};
  life.medical.lastProgressed = life.year;
  if (allowOnset && life.character.attributes.health > 0) {
    beginMedicalYear(life);
    renewMedicalCoverage(life);
  }
  const contacts = allContacts(life);
  const people = new Map(contacts.map((person) => [person.id, person]));
  const tiers = life.illnesses.some(({ patient }) => patient !== playerPatient) ?
    new Map(npcTiers(life, contacts).map(({ person, tier }) => [person.id, tier])) : new Map<string, number>();
  const lossBudget = new Map<string, number>();
  const prior = new Set(life.illnesses.map((item) => `${item.patient}:${item.illness}`));
  let cause: string | undefined;
  for (const condition of [...life.illnesses].sort((a, b) => effects[b.level].health - effects[a.level].health)) {
    const npc = people.get(condition.patient);
    if (condition.patient !== playerPatient && !npc?.alive) continue;
    const definition = clinicalDefinition(condition.illness);
    if (definition) {
      if ((npc?.health ?? life.character.attributes.health) > 0 &&
        progressClinicalCase(life, condition, definition, npc, tiers.get(condition.patient) ?? 3, lossBudget, allowOnset)) {
        medicalEntry(life, { patient: condition.patient, event: 'death', detail: 'An observed complication was fatal.' }, condition);
        if (npc) recordContactDeath(life, npc, condition.diagnosis === 'diagnosed' &&
          caseVisibleToPlayer(life, condition, npc) ? definition.name : 'Illness complications', 'health');
        else cause = definition.name;
      }
      continue;
    }
    const result = progressIllness(life, condition, npc, tiers.get(condition.patient) ?? 3, lossBudget);
    cause ??= result;
  }
  if (!allowOnset || cause) return cause;
  const random = npcRandom(life, 'annual-medical-onset', life.year);
  const { age, attributes } = life.character;
  const illness = chooseIllness(age, attributes.health, random);
  if (age >= 3 && attributes.health > 0 && !prior.has(`${playerPatient}:${illness}`) &&
    random.next() < Math.min(.26, Math.max(.045, .095 + (100 - attributes.health) * .0012 + (age >= 60 ? .055 : 0) +
      conditionRisk(life, illness))) *
      (illness === 'flu' && life.medical?.advanced?.prevention?.['respiratory-vaccine'] === life.year - 1 ? .53 : 1)) {
    startIllness(life, illness);
  }
  if (age >= 3 && random.next() < .13) {
    const living = contacts.filter((person) => person.alive && person.health > 0 &&
      !life.illnesses.some((condition) => condition.patient === person.id && (condition.urgent || inpatient(condition))));
    const close = living.filter((person) => canAccompany(life, person));
    const candidates = close.length && random.next() < .8 ? close : living;
    if (candidates.length) {
      const npc = candidates[random.integer(0, candidates.length - 1)]!;
      const onset = chooseIllness(npc.age, npc.health, random);
      if (!prior.has(`${npc.id}:${onset}`)) startIllness(life, onset, npc);
    }
  }
  finishMedicalYear(life, contacts, attributes.health > 0);
  return cause;
}
