import { venueEntertainment } from '../data/entertainment.ts';
import { clinicalDefinition } from '../data/medicalCatalog.ts';
import { visionCorrected } from './appearance.ts';
import { inpatient } from './advancedMedical.ts';
import { startIllness } from './health.ts';
import { caseId, eyeCase, illnessLevels, playerPatient } from './healthTypes.ts';
import { clamp, record } from './journal.ts';
import { medicalEntry } from './medicalFinance.ts';
import { archiveMedicalCase } from './medicalRecords.ts';
import { npcRandom } from './npcs.ts';
import { styleRecoveryIssue } from './personalStyle.ts';
import type { Action, Life } from './types.ts';

export function isHospitalized(life: Life) {
  return life.illnesses.some((item) => item.patient === playerPatient && inpatient(item));
}

export function hospitalizationIssue(life: Life, action: Action) {
  if (!isHospitalized(life)) return;
  switch (action.type) {
    case 'age': case 'choose': case 'acknowledge-event': case 'respond-death': case 'respond-family': case 'respond-casual': case 'respond-medical':
    case 'savings-transfer': case 'repay-loan': case 'trade-fund':
    case 'pay-legal-obligation': case 'victim-report': case 'civil-file': case 'civil-settlement': case 'civil-counsel':
    case 'civil-hearing': case 'civil-payment': case 'npc-legal-contact': case 'record-relief':
    case 'talk': case 'pin-interest': case 'resign': case 'retire':
    case 'pet-vet': case 'rename-pet': case 'rehome-pet': case 'transfer-pet':
    case 'set-gender-identity': case 'set-sexuality': case 'change-name': case 'manage-asset':
    case 'cancel-cosmetic-consultation': case 'cosmetic-follow-up': case 'immigration-withdraw':
      return;
    case 'relationship-care':
      if (action.action === 'phone' || action.action === 'message' || action.action === 'video') return;
      break;
    case 'healthcare':
      if (!('patient' in action.visit) || action.visit.patient === playerPatient) return;
      break;
    case 'medical':
      if (action.visit.service !== 'caregiving') return;
      break;
    case 'activity':
      if (action.activity === 'rest') return;
      break;
    case 'lifestyle':
      if (action.activity === 'meditate') return;
      break;
    case 'entertainment':
      if (!Object.hasOwn(venueEntertainment, action.activity)) return;
      break;
    case 'recreation-invitation':
      if (!action.accept) return;
      break;
  }
  return 'This activity is unavailable while hospitalized.';
}

export function medicalMobilityIssue(life: Life, effort: number, patient = playerPatient) {
  const cosmetic = patient === playerPatient ? styleRecoveryIssue(life, effort) : null;
  if (cosmetic) return cosmetic;
  for (const item of life.illnesses) {
    if (item.patient !== patient || item.status === 'remission') continue;
    if (inpatient(item)) return 'Physical activities are unavailable during hospital care.';
    if (effort >= 7 && item.urgent) return 'Get urgent medical care before strenuous activity.';
    const definition = clinicalDefinition(item.illness);
    if (!definition) {
      if (effort >= 9 && item.level === 'severe' && item.status !== 'stabilized') return 'Choose a lighter activity while you recover.';
      continue;
    }
    const progress = item.clinical?.progress ?? 0;
    if (definition.kind === 'injury') {
      const limited = definition.function === 'mobility' && item.level !== 'mild' && progress < 45;
      if (limited || effort >= 8 && (progress < 64 || !!item.clinical?.residual)) {
        return 'Choose an activity that fits the current injury and recovery plan.';
      }
    } else if (effort >= 9 && item.level === 'severe' && (item.status !== 'managed' || progress < 45) &&
      (definition.function === 'exertion' || definition.function === 'mobility')) {
      return 'Choose a lighter activity while the symptoms are being reviewed.';
    }
  }
  return null;
}

export function physicalIllnessSeverity(life: Life) {
  return life.illnesses.reduce((severity, item) => {
    if (item.patient !== playerPatient || eyeCase(item) || item.status === 'remission') return severity;
    const definition = clinicalDefinition(item.illness);
    if (definition && definition.function !== 'exertion' && definition.function !== 'mobility') return severity;
    const level = item.status === 'managed' || item.status === 'stabilized' ? 1 : illnessLevels.indexOf(item.level) + 1;
    return Math.max(severity, level);
  }, 0);
}

export function needsInjuryRest(life: Life) {
  return life.illnesses.some((item) => item.patient === playerPatient && clinicalDefinition(item.illness)?.kind === 'injury' &&
    item.clinical && !item.clinical.residual && item.clinical.rest !== life.year && !inpatient(item));
}

export function restAnInjury(life: Life) {
  const item = life.illnesses.find((entry) => entry.patient === playerPatient && clinicalDefinition(entry.illness)?.kind === 'injury' &&
    entry.clinical && !entry.clinical.residual && entry.clinical.rest !== life.year && !inpatient(entry));
  if (!item?.clinical) return;
  const state = item.clinical;
  state.rest = life.year;
  const risk = npcRandom(life, `early-injury-recovery:${caseId(item)}`, life.year);
  const definition = clinicalDefinition(item.illness)!;
  state.progress = clamp(state.progress + 12);
  if (item.level !== 'severe' && definition.recovery >= .80 && risk.next() < definition.recovery * .85) {
    if (state.plan) state.plan.status = 'completed';
    medicalEntry(life, { patient: playerPatient, event: 'recovery', detail: 'The injury settled after a period of rest.' }, item);
    archiveMedicalCase(life, item);
    record(life, 'health', 'The injury settled later that year after I rested.');
  }
}

export function exertionInjury(life: Life, effort: number, activity: string) {
  if (life.character.age < 8 || effort < 8 || medicalMobilityIssue(life, effort)) return;
  const habits = life.lifestyle;
  const { age, attributes } = life.character;
  const recovery = habits?.recovery ?? 60;
  const mobility = habits?.mobility ?? 54;
  const conditioning = habits ? (habits.strength + habits.endurance + habits.mobility) / 3 : 54;
  const strain = habits?.strain ?? 0;
  const chance = Math.min(.16, .004 + Math.max(0, effort - 8) * .002 + Math.max(0, strain - 24) * .0007 +
    Math.max(0, 58 - recovery) * .0006 + Math.max(0, 55 - mobility) * .00035 +
    Math.max(0, 48 - conditioning) * .0003 + Math.max(0, 50 - attributes.health) * .0003 + (age >= 65 ? .014 : 0));
  const random = npcRandom(life, `physical-injury:${activity}:${life.journal.length}`, life.year);
  if (random.next() >= chance) return;
  const roll = random.next();
  const injury = roll < .48 ? 'muscle-strain' : roll < .74 ? 'ankle-sprain' :
    roll < .90 ? 'back-injury' : roll < .97 ? 'ligament-injury' : 'fracture';
  startIllness(life, injury, undefined, 'I hurt myself during physical activity.');
}

export function onMedicalLeave(life: Life, includePreviousYear = false) {
  return life.illnesses.some((item) => item.patient === playerPatient && (inpatient(item) || item.urgent)) ||
    (life.medical?.advanced?.leave ?? -1) >= life.year - Number(includePreviousYear);
}

export function medicalWorkIssue(life: Life, physical: boolean) {
  return medicalWorkIssueFor(life, playerPatient, life.character.attributes.health, physical);
}

export function medicalWorkIssueFor(life: Life, patient: string, health: number, physical: boolean) {
  if (life.illnesses.some((item) => item.patient === patient && inpatient(item))) {
    return 'Employment actions are unavailable while hospitalized.';
  }
  if (!physical) return null;
  for (const item of life.illnesses) {
    if (item.patient !== patient || item.status === 'remission') continue;
    if (item.urgent) return 'Get urgent medical care before taking a physically demanding role.';
    const definition = clinicalDefinition(item.illness);
    if (!definition) {
      if (item.level === 'severe' && item.status !== 'stabilized') return 'Recover from the illness before taking a physically demanding role.';
      continue;
    }
    if (definition.kind === 'injury' && item.level !== 'mild' && (item.clinical?.progress ?? 0) < 50 &&
      (definition.function === 'mobility' || definition.function === 'exertion')) {
      return 'Recover from your injury before taking a physically demanding role.';
    }
    if (item.level === 'severe' && (item.status !== 'managed' || (item.clinical?.progress ?? 0) < 45) &&
      (definition.function === 'exertion' || definition.function === 'mobility')) {
      return 'Stabilize your medical condition before taking a physically demanding role.';
    }
  }
  if (health < 25) {
    return 'Recover your health before taking a physically demanding role.';
  }
  return null;
}

export function hasAcademicMedicalAccommodation(life: Life, includePreviousYear = false) {
  if (onMedicalLeave(life, includePreviousYear)) return true;
  return life.illnesses.some((item) => {
    if (item.patient !== playerPatient || item.status === 'remission') return false;
    if (inpatient(item) || item.level === 'severe') return true;
    const definition = clinicalDefinition(item.illness);
    return definition?.kind === 'injury' && item.level !== 'mild' && (item.clinical?.progress ?? 0) < 65;
  });
}

export function medicalFocusPenalty(life: Life) {
  let impact = 0;
  for (const item of life.illnesses) {
    if (item.patient !== playerPatient || item.status === 'remission') continue;
    const func = clinicalDefinition(item.illness)?.function;
    if (item.illness === 'vision-limitation') {
      impact = Math.max(impact, visionCorrected(life) ? 0 : 1);
    } else if (func === 'concentration' || func === 'vision') {
      impact = Math.max(impact, item.status === 'managed' ? 0 : item.level === 'severe' ? 3 : 1);
    }
  }
  return impact;
}
