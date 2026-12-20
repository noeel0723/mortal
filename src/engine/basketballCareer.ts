import { basketballPlayoffStageLabels } from '../data/basketballCompetitions.ts';
import type { BasketballInjuryId } from '../data/basketballCompetitions.ts';
import {
  basketballLeague, basketballPositions, basketballTeam, basketballTeamPositionNeed, isBasketballPosition,
} from '../data/basketballWorld.ts';
import type { BasketballPosition, BasketballTeam } from '../data/basketballWorld.ts';
import { countryOf } from '../data/geography.ts';
import { localBasketballTeam, professionalSports } from '../data/professionalSports.ts';
import { hasTalent } from '../data/talents.ts';
import { money } from '../i18n/en.ts';
import { summarizeBasketballAchievements } from './basketballCompetitions.ts';
import {
  basketballInterest, basketballYouthRecruitment,
} from './basketballDevelopment.ts';
import type { BasketballInternationalSeason, BasketballSeasonCompetitions } from './basketballEnrichmentTypes.ts';
import { basketballInjuryPlan, basketballInjuryTrainingIssue, recordBasketballInjury } from './basketballInjury.ts';
import { settleNationalBasketball } from './basketballNational.ts';
import { basketballTeamChemistryBonus } from './basketballTeam.ts';
import { enqueueNotice, recordNotice, resultMeter } from './eventNotices.ts';
import { ensurePublicFame } from './fame.ts';
import { enqueueSportsAwardNotice, formatSportsAwardTitle } from './sportsAwards.ts';
import { destinationWorld } from './internationalWorld.ts';
import { clamp, record } from './journal.ts';
import { physicalTrainingLoad } from './lifestyleState.ts';
import { indexedCents, residentEarningsFactor } from './pricing.ts';
import { skillAt, skillRandom, trainSkill, trainingIssue } from './skills.ts';
import {
  basketballAttributes, basketballRoles, currentSportContract, currentSportsContract,
  isSportRetired, sportsTrainingLimit,
} from './sportsTypes.ts';
import type {
  BasketballAttribute, BasketballAttributes, BasketballProfessional, BasketballRole,
  BasketballSeasonStats, BasketballState, BasketballTrainingFocus,
  SportsAvailability, SportsContract, SportsOffer, SportsSeason,
} from './sportsTypes.ts';
import type { Life } from './types.ts';

const basketball = professionalSports.basketball;

const positionWeights: Record<BasketballPosition, readonly [number, number, number, number, number, number, number, number]> = {
  // finishing, shooting, playmaking, ballHandling, perimeterDefense, interiorDefense, rebounding, athleticism
  PG: [10, 18, 25, 22, 11, 2, 2, 10],
  SG: [14, 26, 11, 14, 15, 3, 5, 12],
  SF: [16, 17, 10, 11, 14, 8, 11, 13],
  PF: [19, 10, 6, 5, 8, 19, 21, 12],
  C: [22, 5, 4, 3, 4, 26, 26, 10],
};

export const basketballRoleLabels: Record<BasketballRole, string> = {
  reserve: 'Reserve',
  rotation: 'Rotation Player',
  starter: 'Starter',
  'key-player': 'Key Player',
};

export const basketballAttributeLabels: Record<BasketballAttribute, string> = {
  finishing: 'Finishing',
  shooting: 'Shooting',
  playmaking: 'Playmaking',
  ballHandling: 'Ball Handling',
  perimeterDefense: 'Perimeter Defense',
  interiorDefense: 'Interior Defense',
  rebounding: 'Rebounding',
  athleticism: 'Athleticism',
};

export const basketballTrainingLabels: Record<BasketballTrainingFocus, string> = {
  shooting: 'Shooting',
  finishing: 'Finishing',
  playmaking: 'Playmaking',
  ballHandling: 'Ball Handling',
  defense: 'Defense',
  rebounding: 'Rebounding',
  conditioning: 'Physical Conditioning',
};

const round = (value: number) => Math.round(clamp(value));
const cap = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const pick = <T>(seed: number, key: string, options: readonly T[]): T =>
  options[skillRandom(seed, key).integer(0, options.length - 1)]!;

function ensureBasketballState(life: Life): BasketballState {
  const career = life.sports ??= { contracts: [], seasons: [] };
  return career.basketball ??= {};
}

export function basketballPrime(life: Pick<Life, 'seed'>) {
  const { from, to, variation } = basketball.prime;
  const offset = skillRandom(life.seed, 'athletic-prime:basketball').integer(-variation, variation);
  return { from: from + offset, to: to + offset };
}

function basketballTrajectory(life: Life) {
  const aptitude = skillAt(life, basketball.skill).aptitude;
  const random = skillRandom(life.seed, 'basketball-trajectory');
  const ceiling = round(cap(67 + aptitude * .28 + (hasTalent(life, 'sports') ? 6 : 0) + random.integer(-5, 5), 65, 96));
  const declineRate = .85 + random.next() * .40;
  return { ceiling, declineRate };
}

export function basketballPermanentInjuryPenalty(life: Pick<Life, 'sports'>) {
  const state = life.sports?.basketball;
  if (!state) return 0;
  const ids = new Set<string>();
  for (const entry of state.injuryHistory ?? []) {
    if (entry.permanent) ids.add(entry.caseId);
  }
  if (state.injury?.permanent) ids.add(state.injury.caseId);
  return Math.min(8, ids.size * 2);
}

export function basketballAthleticism(life: Life) {
  const { athleticism, health } = life.character.attributes;
  const prime = basketballPrime(life);
  const agePenalty = Math.max(0, life.character.age - prime.to) * 1.1;
  const injuryPenalty = basketballPermanentInjuryPenalty(life);
  return round(athleticism * .86 + health * .14 - agePenalty - injuryPenalty);
}

export function basketballPhysicalReadiness(life: Life) {
  const { health, energy, stress, athleticism } = life.character.attributes;
  return round(health * .48 + energy * .32 + athleticism * .20 - stress * .10 - Math.min(12, physicalTrainingLoad(life) * 1.5));
}

export function basketballOverall(attributes: BasketballAttributes, position: BasketballPosition) {
  const w = positionWeights[position];
  return round(basketballAttributes.reduce((sum, id, index) => sum + attributes[id] * w[index]!, 0) / 100);
}

export function basketballContractPosition(life: Life, contract: SportsContract): BasketballPosition {
  if (isBasketballPosition(contract.position)) return contract.position;
  if (life.sports?.basketball?.position) return life.sports.basketball.position;
  return basketballTeamPositionNeed(contract.organization, contract.start);
}

export function basketballSalaryRange(life: Life, team: BasketballTeam) {
  const world = countryOf(life.character.city) === team.country ? life.world : destinationWorld(life, team.country);
  const regional = residentEarningsFactor(world, team.city);
  return { min: indexedCents(team.salary.min, regional), max: indexedCents(team.salary.max, regional) };
}

export function basketballReadiness(life: Life) {
  const skill = skillAt(life, basketball.skill);
  const enrollment = life.academic.enrollment;
  const schoolYears = (life.academic.clubHistory ?? []).reduce(
    (total, item) => item.club === basketball.schoolClub ? total + (item.ended?.activeYears ?? 0) : total,
    enrollment?.extracurricular === basketball.schoolClub ? enrollment.clubYears ?? 0 : 0,
  );
  const schoolAwards = (life.academic.achievements ?? []).filter(({ club }) => club === basketball.schoolClub).length;
  const competitions = skill.showcases.filter(({ outcome }) => outcome === 'Participated' || outcome === 'Finalist' || outcome === 'Winner').length;
  return { skill: skill.proficiency, schoolYears, schoolAwards, competitions, experience: skill.experience };
}

export function basketballRecruitment(life: Life, team: BasketballTeam) {
  return basketballYouthRecruitment(life, team);
}

function seedBasketballAttributes(life: Life, position: BasketballPosition): BasketballAttributes {
  const { athleticism, health, discipline, smarts } = life.character.attributes;
  const form = basketballReadiness(life);
  const aptitude = skillAt(life, basketball.skill).aptitude;
  const shared = form.skill * .54 + discipline * .13 + health * .08 +
    Math.min(5, form.schoolYears + form.competitions / 2 + form.experience / 150) +
    (aptitude - 55) * .08 + (hasTalent(life, 'sports') ? 5 : 0);
  const signals: Record<BasketballAttribute, number> = {
    finishing: athleticism * .65 + discipline * .35,
    shooting: discipline * .60 + smarts * .40,
    playmaking: smarts * .65 + discipline * .35,
    ballHandling: athleticism * .50 + discipline * .50,
    perimeterDefense: athleticism * .60 + discipline * .40,
    interiorDefense: athleticism * .55 + health * .45,
    rebounding: athleticism * .55 + health * .45,
    athleticism: basketballAthleticism(life),
  };
  const w = positionWeights[position];
  const entries = basketballAttributes.map((id, index) => {
    if (id === 'athleticism') return [id, basketballAthleticism(life)] as const;
    const specialty = (w[index]! - 12.5) * .45;
    const variation = skillRandom(life.seed, `basketball-attr:${id}`).integer(-6, 6);
    return [id, round(shared + signals[id] * .22 + specialty + variation)] as const;
  });
  return Object.fromEntries(entries) as BasketballAttributes;
}

function selectBasketballRole(
  life: Life,
  team: BasketballTeam,
  position: BasketballPosition,
  overall: number,
  trust: number,
  performance: number,
  availability: SportsAvailability,
): BasketballRole {
  const league = basketballLeague(team.league)!;
  if (availability === 'unavailable') return 'reserve';
  const proSeasons = Math.min(8, life.sports?.seasons.filter((s) => s.basketball && s.availability === 'available').length ?? 0);
  const need = basketballTeamPositionNeed(team.id, life.year);
  const fit = position === need ? 3 : basketballPositions[position].group === basketballPositions[need].group ? 1.5 : 0;
  const score = overall * .46 + trust * .27 + performance * .25 + proSeasons * .5 + fit +
    (overall - team.strength) * .14 - (team.strength - 54) * .25 - (league.difficulty - 56) * .22 -
    (100 - basketballPhysicalReadiness(life)) * .07 - (availability === 'medical' ? 20 : 0);
  const keyEligible = proSeasons >= 1 || (overall >= 78 && trust >= 60);
  return score >= 74 && keyEligible ? 'key-player' : score >= 60 ? 'starter' : score >= 45 ? 'rotation' : 'reserve';
}

export function basketballPlayerProfile(life: Life, contract: SportsContract, availability: SportsAvailability = 'available') {
  const position = basketballContractPosition(life, contract);
  const team = basketballTeam(contract.organization)!;
  const state = life.sports?.basketball?.professional;
  const baseAttributes = state?.attributes ?? seedBasketballAttributes(life, position);
  const attributes: BasketballAttributes = { ...baseAttributes, athleticism: basketballAthleticism(life) };
  const overall = basketballOverall(attributes, position);
  const completed = life.sports?.seasons.filter((s) => s.basketball).length ?? 0;
  const reputation = state?.reputation ?? round(16 + completed * 2 + contract.performance * .2);
  const coach = state?.coach?.contractStart === contract.start ? state.coach : undefined;
  const trust = coach?.trust ?? round(36 + (overall - team.difficulty) * .50 + reputation * .15);
  const role = availability === 'available' && coach
    ? coach.role
    : selectBasketballRole(life, team, position, overall, trust, contract.performance, availability);
  return { position, attributes, overall, reputation, trust, role, fitness: basketballPhysicalReadiness(life) };
}

export function registerBasketballPlayer(life: Life, contract: SportsContract) {
  const profile = basketballPlayerProfile(life, contract);
  contract.position ??= profile.position;
  const state = ensureBasketballState(life);
  const professional: BasketballProfessional = {
    attributes: profile.attributes,
    reputation: profile.reputation,
    coach: { contractStart: contract.start, trust: profile.trust, role: profile.role },
  };
  state.professional = professional;
  return profile;
}

export function basketballPositionIssue(life: Life) {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending || life.notices.length || life.sports?.offer) return 'Finish the current event first.';
  if (isSportRetired(life, 'basketball') || life.career.retiredYear !== null) return 'You have retired.';
  if (life.character.age < basketball.participationAge) return `Available from age ${basketball.participationAge}.`;
  if (currentSportContract(life, 'basketball')?.position) return 'Your current team has already registered your position.';
  return null;
}

export function performBasketballPosition(life: Life, position: BasketballPosition) {
  const issue = basketballPositionIssue(life);
  if (issue) return issue;
  if (!isBasketballPosition(position)) return 'Choose a valid basketball position.';
  const state = ensureBasketballState(life);
  if (state.position === position) return 'That is already your preferred position.';
  state.position = position;
  record(life, 'career', `I chose ${basketballPositions[position].name.toLowerCase()} as my preferred basketball position.`);
  return null;
}

export function basketballTryoutIssue(
  life: Life,
  entryIssues: readonly string[],
  teamId?: string,
) {
  const team = teamId === undefined ? localBasketballTeam(life.character.city) : basketballTeam(teamId);
  if (!team) return 'Choose an available basketball team.';
  if (team.city !== life.character.city) return `You need to live in ${team.city} before attending a tryout here.`;
  if (life.pending || life.notices.length || life.sports?.offer || life.sports?.football?.academyOffer || life.sports?.basketball?.youthOffer) return 'Finish the current event first.';
  if (currentSportsContract(life)) return 'You already have an active professional contract.';
  if (life.sports?.football?.academy || life.sports?.basketball?.youth) return 'Leave or complete your youth development commitment first.';
  if (life.sports?.basketball?.lastTryout === life.year) return 'You already attended a basketball tryout this year.';
  if (life.sports?.contracts.some((c) => c.start === life.year)) return 'You already signed a professional sports contract this year.';
  const latest = life.sports?.contracts.at(-1);
  if (latest?.ended?.year === life.year && (latest.sport === 'basketball' || latest.ended.reason !== 'expired')) {
    return 'Look for a new tryout next year.';
  }
  if (entryIssues[0]) return entryIssues[0];
  const { rating, threshold } = basketballRecruitment(life, team);
  return rating + 10 < threshold ? `This team needs a readiness rating of at least ${threshold - 10} to consider a tryout.` : null;
}

export function performBasketballTryout(life: Life, entryIssues: readonly string[], teamId?: string) {
  const issue = basketballTryoutIssue(life, entryIssues, teamId);
  if (issue) return issue;
  const team = teamId === undefined ? localBasketballTeam(life.character.city) : basketballTeam(teamId)!;
  const evaluation = basketballRecruitment(life, team);
  const invited = basketballInterest(life, team.id) === 'invited';
  const career = life.sports ??= { contracts: [], seasons: [] };
  const state = ensureBasketballState(life);
  state.lastTryout = life.year;
  const random = skillRandom(life.seed, `basketball-tryout:${life.year}:${team.id}`);
  const score = clamp(evaluation.rating + random.integer(-8, 8));
  const edge = score - evaluation.threshold;
  const chance = Math.max(.14, Math.min(.92, .54 + edge * .025 + (invited ? .10 : 0)));
  if (edge >= -7 && random.next() < chance) {
    // Clear incompatible football market/scouting before creating a pending basketball offer.
    delete career.market;
    if (career.football) {
      delete career.football.scouting;
      delete career.football.academyOffer;
    }
    delete state.market;
    const years = edge >= 14 ? basketball.contract.maxYears : edge < 0 ? basketball.contract.minYears : basketball.contract.years;
    const { min, max } = basketballSalaryRange(life, team);
    const share = Math.max(0, Math.min(1, (edge + 7 + evaluation.experience) / 37));
    career.offer = {
      sport: 'basketball',
      organization: team.id,
      start: life.year,
      end: life.year + years,
      salary: Math.round(min + (max - min) * share),
      position: evaluation.position,
      performance: score,
      renewal: false,
    };
  }
  const story = career.offer
    ? pick(life.seed, `basketball-tryout-story:${team.id}:${life.year}`, [
      `I attended a basketball tryout with ${team.name} in ${team.city} and impressed the coaching staff enough to earn a professional contract offer.`,
      `My workout with ${team.name} in ${team.city} went well, and the team offered me a professional contract.`,
    ])
    : pick(life.seed, `basketball-tryout-story:${team.id}:${life.year}`, [
      `I attended a basketball tryout with ${team.name} in ${team.city}, but the team chose not to offer me a contract this year.`,
      `I worked out for ${team.name} in ${team.city}, though the coaching staff passed on signing me for now.`,
    ]);
  const notice = recordNotice(life, 'career', career.offer ? 'A Promising Tryout' : 'Tryout Unsuccessful', story, { energy: -3 });
  notice.meter = resultMeter('Tryout Performance', score, score);
  return null;
}

export function basketballTrainingSessions(life: Life) {
  const training = life.sports?.basketball?.training;
  return training?.year === life.year ? training.sessions : 0;
}

export function basketballTrainingIssue(life: Life, participationIssue?: string) {
  const contract = currentSportContract(life, 'basketball');
  if (!contract) return 'You need a current basketball contract.';
  if (life.notices.length || life.sports?.offer) return 'Finish the current event first.';
  if (life.character.attributes.energy < basketball.minimum.energy) return 'Rest before attending team training.';
  if (basketballTrainingSessions(life) >= sportsTrainingLimit) {
    return 'You have completed your team training sessions for this season.';
  }
  return basketballInjuryTrainingIssue(life) ?? participationIssue ?? trainingIssue(life, basketball.skill, 'practice');
}

function focusTargetAttribute(
  position: BasketballPosition,
  attributes: BasketballAttributes,
  focus?: BasketballTrainingFocus,
): BasketballAttribute {
  if (focus === 'shooting') return 'shooting';
  if (focus === 'finishing') return 'finishing';
  if (focus === 'playmaking') return 'playmaking';
  if (focus === 'ballHandling') return 'ballHandling';
  if (focus === 'rebounding') return 'rebounding';
  if (focus === 'conditioning') return 'athleticism';
  if (focus === 'defense') {
    return basketballPositions[position].group === 'interior' ? 'interiorDefense' : 'perimeterDefense';
  }
  const trainable = basketballAttributes.filter((id) => id !== 'athleticism');
  const w = positionWeights[position];
  return [...trainable].sort((a, b) => {
    const wa = w[basketballAttributes.indexOf(a)]!;
    const wb = w[basketballAttributes.indexOf(b)]!;
    return (wb - wa) * .35 + (attributes[a] - attributes[b]) * .45;
  })[0]!;
}

export function performBasketballTraining(life: Life, participationIssue: string | undefined, focus?: BasketballTrainingFocus) {
  const issue = basketballTrainingIssue(life, participationIssue);
  if (issue) return issue;
  const contract = currentSportContract(life, 'basketball')!;
  const team = basketballTeam(contract.organization)!;
  const profile = registerBasketballPlayer(life, contract);
  const failed = trainSkill(life, basketball.skill, 'practice', team.name);
  if (failed) return failed;

  const target = focusTargetAttribute(profile.position, profile.attributes, focus);
  const { age, attributes: stats } = life.character;
  const prime = basketballPrime(life);
  const { ceiling } = basketballTrajectory(life);
  const session = basketballTrainingSessions(life);
  const random = skillRandom(life.seed, `basketball-train:${life.year}:${session}:${target}`);
  const skill = basketballReadiness(life).skill;

  let before = profile.attributes[target];
  let after = before;
  if (target === 'athleticism') {
    const baseAth = stats.athleticism;
    const chance = (age <= prime.to ? .50 : .22) / (1 + session * .35);
    const athGain = baseAth < 88 && random.next() < chance ? 1 : 0;
    if (athGain) stats.athleticism = round(baseAth + athGain);
    after = basketballAthleticism(life);
  } else {
    const headroom = Math.max(.08, (ceiling - before) / Math.max(25, ceiling - 40));
    const curve = before >= 75 ? (1 - before / 104) ** 1.35 : (1 - before / 112) ** .78;
    const potential = (1.35 + skill * .011 + stats.discipline * .009 + stats.athleticism * .004 + Number(hasTalent(life, 'sports')) * .42) *
      (.45 + profile.fitness * .006) * (age < prime.from ? 1.14 : Math.max(.46, 1 - Math.max(0, age - prime.to) * .05)) *
      (focus ? 1 : .75) * curve * Math.min(1.15, .35 + headroom * .85) / (1 + session * .22);
    const gain = before >= ceiling ? Number(random.next() < potential * .18) : Math.floor(potential) + Number(random.next() < potential % 1);
    after = round(before + gain);
  }

  const state = ensureBasketballState(life);
  const professional = state.professional!;
  professional.attributes = { ...profile.attributes, [target]: after, athleticism: basketballAthleticism(life) };
  professional.coach = { ...professional.coach!, trust: round(profile.trust + (profile.fitness >= 55 ? 2 : 1)) };
  state.training = { year: life.year, sessions: session + 1 };

  const notice = life.notices.at(-1)!;
  const base = life.journal[notice.entry]!;
  const label = focus ? basketballTrainingLabels[focus] : basketballAttributeLabels[target];
  const gain = after - before;
  notice.title = gain > 0 ? `${label} improved` : 'A demanding practice';
  notice.meter = resultMeter(basketballAttributeLabels[target], before, after);
  life.journal[notice.entry] = {
    ...base,
    text: gain > 0
      ? `I sharpened my ${label.toLowerCase()} during team training with ${team.name}.`
      : `I put in a demanding ${label.toLowerCase()} session with ${team.name}. The work kept me sharp even though my rating held steady.`,
  };
  const injury = basketballInjuryPlan(life, 'training', life.year);
  if (injury) recordBasketballInjury(life, injury.kind, 'training', 0);
  return null;
}

export function basketballSigningStory(
  life: Life,
  team: BasketballTeam,
  contract: SportsContract,
  context: { first: boolean; renewal: boolean; trade?: boolean; foreign?: boolean; draftRound?: 'first' | 'second'; previousJob: boolean },
) {
  const position = basketballPositions[basketballContractPosition(life, contract)].name.toLowerCase();
  const years = contract.end - contract.start;
  const term = `${years}-year deal at ${money(contract.salary)} a year`;
  const jobNote = context.previousJob ? ' I left my previous job to take the full-time contract.' : '';
  const key = `basketball-sign:${team.id}:${contract.start}`;
  if (context.draftRound) {
    return `I signed my rookie contract with ${team.name} in ${team.city} as a ${context.draftRound}-round draft selection (${position}) on a ${term}.${jobNote}`;
  }
  if (context.foreign) {
    return pick(life.seed, key, [
      `I moved abroad to join ${team.name} in ${team.city}, ${team.countryName}, signing a ${term} as a ${position}.`,
      `I completed an overseas basketball move to ${team.name} (${team.countryName}) on a ${term}, stepping into a new league as a ${position}.`,
    ]) + jobNote;
  }
  if (context.trade) {
    return pick(life.seed, key, [
      `I completed a domestic trade to ${team.name} in ${team.city}, signing a ${term} as a ${position}.`,
      `I joined ${team.name} in ${team.city} via trade on a ${term}, stepping into a new rotation as a ${position}.`,
    ]) + jobNote;
  }
  if (context.renewal) {
    return `I renewed my basketball contract with ${team.name} in ${team.city} on a ${term}.${jobNote}`;
  }
  if (context.first) {
    return pick(life.seed, key, [
      `I signed my first professional basketball contract with ${team.name} in ${team.city} as a ${position} on a ${term}.`,
      `My professional basketball career began with ${team.name} in ${team.city}, joining as a ${position} on a ${term}.`,
    ]) + jobNote;
  }
  return `I returned to professional basketball with ${team.name} in ${team.city} as a ${position} on a ${term}.${jobNote}`;
}

export function basketballRetirementStory(life: Life, team: BasketballTeam, seasons: number, totalPoints: number) {
  const pointsNote = totalPoints > 0 ? ` and ${totalPoints.toLocaleString('en-US')} career points` : '';
  return `I retired from professional basketball at age ${life.character.age} after ${seasons} completed ${seasons === 1 ? 'season' : 'seasons'}${pointsNote}, concluding my playing days with ${team.name}.`;
}

const gameShares = [.32, .64, .88, .94] as const;
const startShares = [.05, .25, .86, .96] as const;
const minuteRanges: Record<BasketballRole, readonly [number, number]> = {
  reserve: [7, 14],
  rotation: [16, 24],
  starter: [26, 33],
  'key-player': [32, 38],
};

// Position-specific per-36 baseline tendencies: [fga, threeShare, ftaRate, reb, ast, stl, blk, tov]
const per36ByPosition: Record<BasketballPosition, readonly [number, number, number, number, number, number, number, number]> = {
  PG: [12.5, .40, .24, 3.6, 6.8, 1.4, 0.25, 2.5],
  SG: [13.5, .44, .24, 4.0, 3.3, 1.2, 0.35, 1.8],
  SF: [12.5, .36, .26, 5.6, 2.8, 1.1, 0.60, 1.7],
  PF: [12.0, .24, .28, 8.2, 2.0, 0.8, 1.15, 1.6],
  C: [11.5, .08, .32, 10.6, 1.6, 0.65, 1.85, 1.8],
};

export function projectBasketballSeason(
  life: Life,
  contract: SportsContract,
  availability: SportsAvailability,
  sessions: number,
  year: number,
  departedJob: boolean,
  missed = 0,
): SportsSeason & { initialAttributes?: BasketballAttributes } {
  const team = basketballTeam(contract.organization)!;
  const league = basketballLeague(team.league)!;
  const profile = basketballPlayerProfile(life, contract, availability);
  const { overall, role, position, attributes, trust, fitness, reputation } = profile;
  const random = skillRandom(life.seed, `basketball-season:${team.id}:${year}`);
  const roleIndex = basketballRoles.indexOf(role);
  const age = year - life.character.birthYear;
  const prime = basketballPrime(life);
  const lateCareer = Math.max(0, age - prime.to);
  const ageEffect = (age < prime.from ? .9 : 0) - Math.min(5, lateCareer * .48);
  const chemistry = basketballTeamChemistryBonus(life);

  const availableGames = Math.max(0, league.games - Math.max(0, missed));
  const playShare = gameShares[roleIndex]! * (.80 + fitness * .0022) + (trust - 50) * .0014 + random.integer(-5, 5) / 100;
  const played = availability === 'available' ? cap(Math.round(availableGames * playShare), 0, availableGames) : 0;
  const started = Math.min(played, Math.round(played * startShares[roleIndex]!));
  const [minLow, minHigh] = minuteRanges[role];
  const avgMin = played > 0 ? cap(random.integer(minLow, minHigh) + Math.round((trust - 50) * .06), 4, 42) : 0;
  const minutes = played > 0 ? cap(Math.round(played * avgMin), played, played * 48) : 0;

  const level = overall - league.difficulty;
  const matchQuality = 63 + level * .30 + (fitness - 60) * .11 + (trust - 50) * .08 +
    reputation * .025 + (basketballReadiness(life).skill - 55) * .05 + sessions * .8 + chemistry * .7 + ageEffect + random.integer(-5, 5);
  const rating = played > 0 ? Math.round(cap(matchQuality, 40, 95)) : undefined;
  const performance = round(rating === undefined
    ? contract.performance - (availability === 'medical' ? 2 : 5)
    : contract.performance * .56 + rating * .34 + overall * .10);

  const per36 = minutes / 36;
  const [baseFga, threeShare, ftaRate, baseReb, baseAst, baseStl, baseBlk, baseTov] = per36ByPosition[position];
  const usageBoost = .84 + roleIndex * .11 + (overall - league.difficulty) * .008;
  const fga = played > 0 ? Math.max(0, Math.round(per36 * baseFga * usageBoost * random.integer(88, 114) / 100)) : 0;
  const threeAdj = cap(threeShare * (.7 + attributes.shooting / 120), 0.02, 0.65);
  const tpa = Math.min(fga, Math.round(fga * threeAdj));
  const twoAtt = fga - tpa;
  const twoPct = cap(.44 + (attributes.finishing - league.difficulty) * .0042 + (attributes.athleticism - 55) * .0014 + random.integer(-3, 3) / 100, .32, .68);
  const threePct = cap(.31 + (attributes.shooting - league.difficulty) * .0038 + random.integer(-3, 3) / 100, .18, .47);
  const twoMade = Math.min(twoAtt, Math.round(twoAtt * twoPct));
  const tpm = Math.min(tpa, Math.round(tpa * threePct));
  const fgm = twoMade + tpm;
  const fta = played > 0 ? Math.max(0, Math.round(fga * ftaRate * (.85 + attributes.finishing * .003) * random.integer(84, 118) / 100)) : 0;
  const ftPct = cap(.68 + (attributes.shooting - 55) * .0045 + random.integer(-3, 3) / 100, .50, .93);
  const ftm = Math.min(fta, Math.round(fta * ftPct));
  const points = twoMade * 2 + tpm * 3 + ftm;

  const rebounds = played > 0
    ? Math.max(0, Math.round(per36 * baseReb * cap(.72 + attributes.rebounding * .0055, .45, 1.45) * random.integer(85, 115) / 100))
    : 0;
  const assists = played > 0
    ? Math.max(0, Math.round(per36 * baseAst * cap(.72 + attributes.playmaking * .0058, .45, 1.50) * random.integer(85, 115) / 100))
    : 0;
  const steals = played > 0
    ? Math.max(0, Math.round(per36 * baseStl * cap(.72 + attributes.perimeterDefense * .0055, .45, 1.45) * random.integer(80, 120) / 100))
    : 0;
  const blocks = played > 0
    ? Math.max(0, Math.round(per36 * baseBlk * cap(.72 + attributes.interiorDefense * .0058, .40, 1.55) * random.integer(80, 120) / 100))
    : 0;
  const turnovers = played > 0
    ? Math.max(0, Math.round(per36 * baseTov * cap(1.22 - attributes.ballHandling * .0048, .55, 1.45) * random.integer(85, 115) / 100))
    : 0;

  const contribution = cap(((rating ?? 63) - 63) * (played / league.games) * .32, -5, 6);
  const teamScore = round(team.strength * .78 + 12 + contribution + random.integer(-14, 14));
  const winPct = cap(.20 + (teamScore - 35) * .0092, .14, .84);
  const teamWins = cap(Math.round(league.games * winPct), 0, league.games);
  const teamLosses = league.games - teamWins;
  const opponents = league.teams.filter((id) => id !== team.id);
  const finish = 1 + Array.from({ length: league.teamsCount - 1 }, (_, index) => {
    const rival = opponents[index] ? basketballTeam(opponents[index]!)!.strength : league.difficulty + random.integer(-16, 12);
    return rival * .78 + 12 + random.integer(-14, 14);
  }).filter((score) => score > teamScore).length;

  const nextTrust = round(trust + (rating === undefined
    ? (availability === 'medical' ? -2 : -6)
    : (rating - 62) * .23 + (played / league.games - .45) * 4 + sessions * .7 + (life.character.attributes.discipline - 55) * .04));
  const nextReputation = round(reputation + (rating === undefined
    ? -2
    : (rating - 59) * .20 + (played / league.games - .36) * 3.2 + (league.reputation - 50) * .04) -
    Math.max(0, reputation - 70) * .11);
  const nextRole = selectBasketballRole(life, team, position, overall, nextTrust, performance, availability);

  const stats: BasketballSeasonStats = {
    position, overall, role, nextRole, trust: nextTrust, reputation: nextReputation,
    games: league.games, played, started, minutes, ...(rating !== undefined && { rating }),
    points, rebounds, assists, steals, blocks, turnovers, fga, fgm, tpa, tpm, fta, ftm,
    leagueTeams: league.teamsCount, teamWins, teamLosses, finish,
  };

  return {
    year,
    contractStart: contract.start,
    performance,
    availability,
    sessions,
    earnings: Math.round(contract.salary * (departedJob ? .5 : 1) * (availability === 'available' ? 1 : availability === 'medical' ? .5 : 0)),
    basketball: stats,
    initialAttributes: life.sports?.basketball?.professional ? undefined : attributes,
  };
}

function closeBasketballDevelopmentYear(
  life: Life,
  contract: SportsContract,
  stats: BasketballSeasonStats,
  initialAttributes?: BasketballAttributes,
) {
  contract.position ??= stats.position;
  const profile = registerBasketballPlayer(life, contract);
  const professional = life.sports!.basketball!.professional!;
  const attrs: BasketballAttributes = { ...(initialAttributes ?? profile.attributes), athleticism: basketballAthleticism(life) };
  const prime = basketballPrime(life);
  const { ceiling, declineRate } = basketballTrajectory(life);
  if (stats.played >= Math.ceil(stats.games * .45) && (stats.rating ?? 0) >= 70 && life.character.age <= prime.to) {
    const trainable = basketballAttributes.filter((id) => id !== 'athleticism');
    const random = skillRandom(life.seed, `basketball-season-growth:${life.year}`);
    const candidate = trainable[random.integer(0, trainable.length - 1)]!;
    if (attrs[candidate] < ceiling && random.next() < .45) attrs[candidate] = round(attrs[candidate] + 1);
  }
  if (life.character.age > prime.to + 1) {
    const pastPeak = life.character.age - prime.to;
    const baseDrop = pastPeak > 6 ? 2 : Number((life.year + (life.character.attributes.health < 60 ? 1 : 0)) % 2 === 0);
    const decline = Math.round(baseDrop * declineRate);
    if (decline > 0) {
      for (const id of ['finishing', 'perimeterDefense', 'rebounding'] as const) attrs[id] = round(attrs[id] - decline);
    }
  }
  professional.attributes = attrs;
  professional.coach = { contractStart: contract.start, trust: stats.trust, role: stats.nextRole };
  professional.reputation = stats.reputation;
}

function basketballSeasonStory(
  life: Life,
  team: BasketballTeam,
  year: number,
  availability: SportsAvailability,
  earnings: number,
  salary: number,
  stats: BasketballSeasonStats | undefined,
  expires: boolean,
  competitions?: BasketballSeasonCompetitions,
) {
  const payNote = availability === 'available'
    ? earnings < salary ? 'I received prorated team pay.' : 'I received my contract salary.'
    : availability === 'medical'
      ? 'I missed the season on medical leave and received reduced pay.'
      : 'I was unavailable for play and did not earn a salary.';
  if (!stats || availability !== 'available') {
    return `My ${year} basketball season with ${team.name} ended. ${payNote}${expires ? ' My contract expired at the end of the season.' : ''}`;
  }
  const ppg = stats.played > 0 ? (stats.points / stats.played).toFixed(1) : '0.0';
  const rpg = stats.played > 0 ? (stats.rebounds / stats.played).toFixed(1) : '0.0';
  const apg = stats.played > 0 ? (stats.assists / stats.played).toFixed(1) : '0.0';
  const statLine = stats.played > 0
    ? `I appeared in ${stats.played} games, averaging ${ppg} points, ${rpg} rebounds, and ${apg} assists.`
    : 'I did not see court time during the regular season.';
  const roleStep = basketballRoles.indexOf(stats.nextRole) - basketballRoles.indexOf(stats.role);
  const roleNote = !expires && roleStep > 0
    ? ` My play earned me a ${basketballRoleLabels[stats.nextRole].toLowerCase()} role for next season.`
    : !expires && roleStep < 0
      ? ` The coaching staff moved me to a ${basketballRoleLabels[stats.nextRole].toLowerCase()} role for next season.`
      : '';
  const expiryNote = expires ? ' My contract expired at the end of the season.' : '';
  const age = year - life.character.birthYear;
  const prime = basketballPrime(life);
  const recordNote = stats.teamWins !== undefined && stats.teamLosses !== undefined && stats.finish !== undefined && stats.leagueTeams !== undefined
    ? ` ${team.name} finished ${stats.teamWins}–${stats.teamLosses} (${stats.finish} of ${stats.leagueTeams}).`
    : '';
  const po = competitions?.playoffs;
  const playoffNote = po
    ? !po.qualified
      ? ' We missed the playoffs.'
      : po.stage === 'champion'
        ? (po.played > 0 ? ' We won the league championship in the playoffs.' : ` ${team.name} won the championship while I was sidelined.`)
        : po.stage === 'runner-up'
          ? ' We reached the Finals before falling short as runners-up.'
          : ` Our postseason ended with a ${basketballPlayoffStageLabels[po.stage].toLowerCase()}.`
    : '';
  const opener = po?.stage === 'champion' && po.played > 0
    ? `I capped off a championship ${year} season with ${team.name}.`
    : age <= 22 && (stats.rating ?? 0) >= 72 && stats.played >= Math.ceil(stats.games * .5)
      ? `I enjoyed a breakthrough ${year} season with ${team.name}.`
      : (stats.rating ?? 0) >= 78 && stats.played >= Math.ceil(stats.games * .5)
        ? `I had a standout ${year} season with ${team.name}.`
        : (stats.rating ?? 70) <= 58 && stats.played > 0
          ? `It was a challenging ${year} campaign with ${team.name}.`
          : age >= prime.to + 2 && stats.played > 0
            ? `I completed another veteran season with ${team.name} in ${year}.`
            : `My ${year} season with ${team.name} came to a close.`;
  return `${opener}${recordNote}${playoffNote} ${statLine} ${payNote}${roleNote}${expiryNote}`.replace(/\s+/g, ' ').trim();
}

export function settleBasketballSeason(
  life: Life,
  { initialAttributes, newInjury, international, ...season }: SportsSeason & {
    initialAttributes?: BasketballAttributes;
    newInjury?: { kind: BasketballInjuryId; missed: number };
    international?: BasketballInternationalSeason;
  },
  seasonTitle: string,
  closeActiveContract: (life: Life, reason: 'expired') => SportsContract | undefined,
) {
  const career = life.sports;
  const contract = currentSportContract(life, 'basketball');
  if (!career || !contract || contract.start !== season.contractStart || season.year + 1 !== life.year ||
    (career.seasons.at(-1)?.year ?? -Infinity) >= season.year) return;
  const team = basketballTeam(contract.organization)!;
  const expires = life.year >= contract.end;
  const stats = season.basketball;
  if (stats) closeBasketballDevelopmentYear(life, contract, stats, initialAttributes);
  const before = contract.performance;
  const receipt = life.transactions.length;
  const balance = life.character.bank;
  record(
    life,
    'career',
    basketballSeasonStory(life, team, season.year, season.availability, season.earnings, contract.salary, stats, expires, season.basketballCompetitions),
    { bank: season.earnings },
    'salary',
    team.country,
  );
  const earnings = life.character.bank - balance;
  const notice = enqueueNotice(life, seasonTitle, resultMeter('Performance', before, season.performance));
  if (earnings > 0) notice.context = { money: { amount: earnings, label: 'Professional salary' } };
  const injury = newInjury && recordBasketballInjury(life, newInjury.kind, 'season', newInjury.missed);
  const basketballCompetitions = injury && season.basketballCompetitions
    ? { ...season.basketballCompetitions, injury }
    : season.basketballCompetitions;
  career.seasons.push({
    ...season,
    ...(basketballCompetitions && { basketballCompetitions }),
    earnings,
    ...(earnings > 0 ? { receipt } : {}),
  });
  settleNationalBasketball(life, international);
  const seasonHonors = [...(basketballCompetitions?.achievements ?? []), ...(international?.achievements ?? [])];
  summarizeBasketballAchievements(life, [
    { entries: basketballCompetitions?.achievements ?? [], country: team.country },
    ...(international ? [{ entries: international.achievements, country: international.country }] : []),
  ]);
  if (seasonHonors.length) {
    const fame = ensurePublicFame(life);
    if (fame) {
      const fameBoost = Math.min(24, seasonHonors.reduce((sum, entry) =>
        sum + (entry.title === 'mvp' || entry.title === 'finals-mvp' ? 12 : entry.category === 'team' || entry.category === 'medal' ? 8 : 5), 0));
      fame.fame = clamp(fame.fame + fameBoost);
      fame.hype = clamp(fame.hype + Math.min(18, fameBoost));
      fame.followers += fameBoost * 3_500;
      fame.publicImage = clamp(fame.publicImage + Math.min(6, Math.ceil(fameBoost / 3)));
      fame.lastActiveYear = life.year;
    }
    const headlineHonor = seasonHonors.find((h) => h.title === 'mvp' || h.title === 'finals-mvp') ?? seasonHonors[0]!;
    const awardName = formatSportsAwardTitle(headlineHonor.title);
    const pawnValue = headlineHonor.title === 'mvp' || headlineHonor.title === 'finals-mvp' ? 160_000 : 75_000;
    enqueueSportsAwardNotice(
      life,
      'basketball',
      awardName,
      `You have won the ${awardName} in ${season.year} with ${team.name}!`,
      pawnValue,
    );
  }
  contract.performance = season.performance;
  if (career.basketball) delete career.basketball.training;
  if (expires) closeActiveContract(life, 'expired');
}
