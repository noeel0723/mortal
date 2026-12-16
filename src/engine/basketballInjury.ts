import { basketballInjuries } from '../data/basketballCompetitions.ts';
import type { BasketballInjuryId } from '../data/basketballCompetitions.ts';
import { basketballAthleticism, basketballPhysicalReadiness, basketballPrime } from './basketballCareer.ts';
import type { BasketballInjury, BasketballInjuryImpact } from './basketballEnrichmentTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { canStartIllness, startIllness } from './health.ts';
import { caseId, playerPatient } from './healthTypes.ts';
import { physicalTrainingLoad } from './lifestyleState.ts';
import { onMedicalLeave } from './medicalFunction.ts';
import { skillRandom } from './skills.ts';
import type { Life } from './types.ts';

export function activeBasketballInjury(life: Life) {
  const injury = life.sports?.basketball?.injury;
  const condition = injury && life.illnesses.find((item) =>
    item.patient === playerPatient && caseId(item) === injury.caseId && item.status !== 'remission');
  return injury && condition ? { injury, condition, definition: basketballInjuries[injury.kind] } : undefined;
}

export function basketballInjuryTrainingIssue(life: Life) {
  const current = activeBasketballInjury(life);
  return current && (current.condition.clinical?.progress ?? 0) < (current.definition.severity === 'minor' ? 42 : 72)
    ? `Recover from your ${current.definition.name.toLowerCase()} before returning to basketball activity.`
    : null;
}

export function basketballInjuryPlan(life: Life, origin: BasketballInjury['origin'], year: number, games = 40) {
  if (life.character.causeOfDeath || activeBasketballInjury(life) || onMedicalLeave(life)) return;
  const { age, attributes } = life.character;
  const { to } = basketballPrime(life);
  const readiness = basketballPhysicalReadiness(life);
  const workload = physicalTrainingLoad(life);
  const prior = life.sports?.basketball?.injury;
  const risk = Math.min(origin === 'training' ? .10 : .22, Math.max(.008,
    (origin === 'training' ? .009 : .034) +
    Math.max(0, age - to) * .003 +
    Math.max(0, 65 - readiness) * .0016 +
    Math.max(0, 60 - attributes.athleticism) * .0008 +
    Math.max(0, workload - 2) * .006 +
    (prior && year - prior.year <= 2 ? .022 : 0) -
    (attributes.discipline - 56) * .0006));

  const sessions = life.sports?.basketball?.training?.sessions ?? 0;
  const random = skillRandom(life.seed, `basketball-injury:${origin}:${year}:${sessions}`);
  if (random.next() >= risk) return;

  const roll = random.next();
  const pool: BasketballInjuryId[] = roll > .96
    ? ['acl', 'achilles']
    : roll > .62
      ? ['knee', 'shoulder', 'hamstring']
      : ['ankle', 'wrist'];
  const kind = pool[random.integer(0, pool.length - 1)]!;
  const definition = basketballInjuries[kind];
  if (!canStartIllness(life, definition.illness)) return;
  const when = random.integer(3, Math.max(3, games - 2));
  const missed = Math.min(games - when, Math.max(2, Math.round(definition.weeks * games / 40)));
  return { kind, missed };
}

export function basketballRecoveryAbsence(life: Life, games: number) {
  const current = activeBasketballInjury(life);
  if (!current) return 0;
  const { condition, definition } = current;
  const progress = condition.clinical?.progress ?? 0;
  const treatment = condition.clinical?.plan ? .72 : 1;
  return Math.max(0, Math.min(games, Math.round(definition.weeks * games / 38 * (1 - progress / 100) * treatment)));
}

export function recordBasketballInjury(
  life: Life,
  kind: BasketballInjuryId,
  origin: BasketballInjury['origin'],
  missed: number,
): BasketballInjuryImpact | undefined {
  const injury = basketballInjuries[kind];
  const condition = startIllness(life, injury.illness, undefined, undefined, false);
  if (!condition) return;
  condition.level = injury.severity === 'major' ? 'severe' : injury.severity === 'moderate' ? 'moderate' : 'mild';
  const ref = caseId(condition);
  const career = life.sports ??= { contracts: [], seasons: [] };
  const state = career.basketball ??= {};
  const recordEntry: BasketballInjury = { kind, caseId: ref, year: life.year, origin };
  state.injury = recordEntry;
  state.injuryHistory = [...(state.injuryHistory ?? []).slice(-19), { ...recordEntry, missed }];
  recordNotice(
    life,
    'career',
    'Basketball injury',
    origin === 'season'
      ? `I suffered a ${injury.name.toLowerCase()} and missed ${missed} ${missed === 1 ? 'game' : 'games'} during the season.`
      : `I suffered a ${injury.name.toLowerCase()} during team training. My return depends on recovery and medical care.`,
  );
  return { kind, missed, caseId: ref };
}

export function finishBasketballRecovery(life: Life, previous: ReturnType<typeof activeBasketballInjury>) {
  if (!previous || life.character.causeOfDeath || life.sports?.basketball?.injury?.caseId !== previous.injury.caseId) return;
  const current = activeBasketballInjury(life);
  if (!current) {
    recordNotice(
      life,
      'career',
      'Basketball recovery',
      `My ${previous.definition.name.toLowerCase()} has healed and no longer restricts my basketball activities.`,
    );
    return;
  }
  const professional = life.sports?.basketball?.professional;
  if (professional && current.definition.severity === 'major' && current.condition.clinical?.residual && !current.injury.permanent) {
    const beforeAth = basketballAthleticism(life);
    life.sports!.basketball!.injury = { ...current.injury, permanent: true };
    const hist = life.sports!.basketball!.injuryHistory;
    if (hist?.length) {
      const idx = hist.findLastIndex((entry) => entry.caseId === current.injury.caseId);
      if (idx >= 0) hist[idx] = { ...hist[idx]!, permanent: true };
    }
    const nextAth = basketballAthleticism(life);
    professional.attributes = { ...professional.attributes, athleticism: nextAth };
    const notice = recordNotice(
      life,
      'career',
      'Lasting athletic impact',
      `My ${current.definition.name.toLowerCase()} left some lasting athletic decline even after treatment.`,
    );
    notice.meter = { label: 'Athleticism', value: nextAth, change: nextAth - beforeAth };
  }
}
