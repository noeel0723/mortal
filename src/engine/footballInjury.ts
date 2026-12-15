import { footballInjuries } from '../data/footballCompetitions.ts';
import type { FootballInjuryId } from '../data/footballCompetitions.ts';
import { recordNotice } from './eventNotices.ts';
import { physicalReadiness, footballPrime } from './footballPerformance.ts';
import { canStartIllness, startIllness } from './health.ts';
import { caseId, playerPatient } from './healthTypes.ts';
import { onMedicalLeave } from './medicalFunction.ts';
import { physicalTrainingLoad } from './lifestyleState.ts';
import { skillRandom } from './skills.ts';
import type { FootballInjury, FootballInjuryImpact } from './footballEnrichmentTypes.ts';
import type { Life } from './types.ts';

export function activeFootballInjury(life: Life) {
  const injury = life.sports?.injury;
  const condition = injury && life.illnesses.find((item) => item.patient === playerPatient && caseId(item) === injury.caseId && item.status !== 'remission');
  return injury && condition ? { injury, condition, definition: footballInjuries[injury.kind] } : undefined;
}

export function footballInjuryTrainingIssue(life: Life) {
  const current = activeFootballInjury(life);
  return current && (current.condition.clinical?.progress ?? 0) < (current.definition.severity === 'minor' ? 42 : 72) ?
    `Recover from your ${current.definition.name.toLowerCase()} before training with the club.` : null;
}

export function footballInjuryPlan(life: Life, origin: FootballInjury['origin'], year: number, fixtures = 30) {
  if (life.character.causeOfDeath || activeFootballInjury(life) || onMedicalLeave(life)) return;
  const { age, attributes } = life.character;
  const { to } = footballPrime(life);
  const readiness = physicalReadiness(life);
  const workload = physicalTrainingLoad(life);
  const prior = life.sports?.injury;
  const risk = Math.min(origin === 'training' ? .11 : .24, Math.max(.008,
    (origin === 'training' ? .010 : .035) + Math.max(0, age - to) * .003 + Math.max(0, 65 - readiness) * .0017 +
    Math.max(0, workload - 2) * .007 + (prior && year - prior.year <= 2 ? .023 : 0) - (attributes.discipline - 56) * .0006));
  const sessions = life.sports?.training?.sessions ?? 0;
  const random = skillRandom(life.seed, `football-injury:${origin}:${year}:${sessions}`);
  if (random.next() >= risk) return;
  const severity = random.next();
  const weights: FootballInjuryId[] = severity > .965 ? ['acl', 'fracture', 'achilles'] :
    severity > .66 ? ['hamstring', 'ligament', 'muscle'] : ['strain', 'ankle', 'bruising'];
  const kind = weights[random.integer(0, weights.length - 1)]!;
  const definition = footballInjuries[kind];
  if (!canStartIllness(life, definition.illness)) return;
  const when = random.integer(2, Math.max(2, fixtures - 1));
  return { kind, missed: Math.min(fixtures - when, Math.max(1, Math.round(definition.weeks * fixtures / 44))) };
}

export function footballRecoveryAbsence(life: Life, fixtures: number) {
  const current = activeFootballInjury(life);
  if (!current) return 0;
  const { condition, definition } = current;
  const progress = condition.clinical?.progress ?? 0;
  const treatment = condition.clinical?.plan ? .72 : 1;
  return Math.max(0, Math.min(fixtures, Math.round(definition.weeks * fixtures / 40 * (1 - progress / 100) * treatment)));
}

export function recordFootballInjury(life: Life, kind: FootballInjuryId, origin: FootballInjury['origin'], missed: number): FootballInjuryImpact | undefined {
  const injury = footballInjuries[kind];
  const condition = startIllness(life, injury.illness, undefined, undefined, false);
  if (!condition) return;
  // This is the healthcare case used for diagnosis, treatment, rehabilitation, and the medical ledger.
  condition.level = injury.severity === 'major' ? 'severe' : injury.severity === 'moderate' ? 'moderate' : 'mild';
  if (injury.illness === 'fracture') condition.urgent = true;
  const ref = caseId(condition);
  life.sports!.injury = { kind, caseId: ref, year: life.year, origin };
  recordNotice(life, 'career', 'Football injury', origin === 'season' ?
    `I suffered a ${injury.name.toLowerCase()} and missed ${missed} league ${missed === 1 ? 'fixture' : 'fixtures'}.` :
    `I suffered a ${injury.name.toLowerCase()} during club training. My return depends on recovery and medical care.`);
  return { kind, missed, caseId: ref };
}

export function finishFootballRecovery(life: Life, previous: ReturnType<typeof activeFootballInjury>) {
  if (!previous || life.character.causeOfDeath || life.sports?.injury?.caseId !== previous.injury.caseId) return;
  const current = activeFootballInjury(life);
  if (!current) {
    recordNotice(life, 'career', 'Football recovery', `My ${previous.definition.name.toLowerCase()} no longer limits my football activities.`);
    return;
  }
  const professional = life.sports?.professional;
  if (professional && current.definition.severity === 'major' && current.condition.clinical?.residual && !current.injury.permanent) {
    const attrs = professional.attributes;
    professional.attributes = { ...attrs, pace: Math.max(0, attrs.pace - 2), speed: Math.max(0, attrs.speed - 2) };
    life.sports!.injury = { ...current.injury, permanent: true };
    const notice = recordNotice(life, 'career', 'Lasting football impact', 'My injury left some lasting mobility loss after treatment.');
    notice.meter = { label: 'Pace', value: professional.attributes.pace, change: professional.attributes.pace - attrs.pace };
  }
}
