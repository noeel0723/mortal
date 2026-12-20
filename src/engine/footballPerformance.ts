import { clubPositionNeed, footballClub, footballLeague, footballPositionForGroup, footballPositions, isFootballPosition } from '../data/footballWorld.ts';
import type { FootballClub, FootballPosition } from '../data/footballWorld.ts';
import { professionalSports } from '../data/professionalSports.ts';
import { hasTalent } from '../data/talents.ts';
import { sportsReadiness } from './footballDevelopment.ts';
import { clamp } from './journal.ts';
import { physicalTrainingLoad } from './lifestyleState.ts';
import { indexedCents, residentEarningsFactor } from './pricing.ts';
import { skillAt, skillRandom } from './skills.ts';
import { footballAttributes, goalkeeperAttributes, outfieldAttributes, squadRoles } from './sportsTypes.ts';
import type { FootballAttribute, FootballAttributes, FootballProfessional, FootballSeasonStats, SportsAvailability, SportsContract, SquadRole } from './sportsTypes.ts';
import type { Life } from './types.ts';

const football = professionalSports.football;
export function footballPrime(life: Pick<Life, 'seed'>) {
  const { from, to, variation } = football.prime;
  const offset = skillRandom(life.seed, 'athletic-prime:football').integer(-variation, variation);
  return { from: from + offset, to: to + offset };
}
function footballTrajectory(life: Life) {
  const aptitude = skillAt(life, football.skill).aptitude;
  const random = skillRandom(life.seed, 'football-trajectory');
  const ceiling = round(cap(68 + aptitude * .27 + (hasTalent(life, 'sports') ? 6 : 0) + random.integer(-5, 5), 66, 97));
  const declineRate = .85 + random.next() * .40;
  return { ceiling, declineRate };
}
const weights = {
  GK: [18, 18, 9, 26, 8, 21],
  CB: [12, 2, 13, 4, 42, 27],
  LB: [25, 3, 20, 10, 30, 12],
  RB: [25, 3, 20, 10, 30, 12],
  CDM: [9, 3, 29, 9, 29, 21],
  CM: [8, 8, 36, 26, 12, 10],
  CAM: [12, 22, 29, 28, 3, 6],
  LW: [31, 22, 12, 29, 2, 4],
  RW: [31, 22, 12, 29, 2, 4],
  ST: [23, 43, 8, 11, 1, 14],
} as const satisfies Record<FootballPosition, readonly [number, number, number, number, number, number]>;

export const squadRoleLabels: Record<SquadRole, string> = {
  reserve: 'Reserve', rotation: 'Rotation Player', 'first-team': 'First Team', 'key-player': 'Key Player',
};
export const technicalLabels: Record<FootballAttribute, string> = {
  pace: 'Pace', shooting: 'Shooting', passing: 'Passing', dribbling: 'Dribbling', defending: 'Defending', physical: 'Physical',
  diving: 'Diving', handling: 'Handling', kicking: 'Kicking', reflexes: 'Reflexes', speed: 'Speed', positioning: 'Positioning',
};
export const positionAttributes = (position: FootballPosition) => position === 'GK' ? goalkeeperAttributes : outfieldAttributes;
export const tracksCleanSheets = (position: FootballPosition) =>
  position === 'GK' || position === 'CDM' || footballPositions[position].group === 'defender';
export const footballContractPosition = (life: Life, contract: SportsContract) =>
  (isFootballPosition(contract.position) ? contract.position : undefined) ?? life.sports?.football?.position ??
  footballPositionForGroup[clubPositionNeed(contract.organization, contract.start)];
const round = (value: number) => Math.round(clamp(value));
const cap = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function footballOverall(attributes: FootballAttributes, position: FootballPosition) {
  return round(positionAttributes(position).reduce((score, id, index) => score + attributes[id] * weights[position][index]!, 0) / 100);
}

export function physicalReadiness(life: Life) {
  const { health, energy, stress, athleticism } = life.character.attributes;
  return round(health * .50 + energy * .32 + athleticism * .18 - stress * .10 - Math.min(12, physicalTrainingLoad(life) * 1.5));
}

function seedAttributes(life: Life, position: FootballPosition): FootballAttributes {
  const { athleticism, health, discipline, smarts } = life.character.attributes;
  const { age } = life.character;
  const prime = footballPrime(life);
  const form = sportsReadiness(life, football.id);
  const shared = form.skill * .58 + discipline * .14 + health * .08 +
    Math.min(5, form.schoolYears + form.competitions / 2 + form.experience / 150) +
    (hasTalent(life, 'sports') ? 5 : 0);
  const signals: Record<FootballAttribute, number> = {
    pace: athleticism, shooting: athleticism * .55 + discipline * .45, passing: smarts * .65 + discipline * .35,
    dribbling: athleticism * .7 + smarts * .3, defending: discipline * .65 + athleticism * .35,
    physical: athleticism * .8 + health * .2, diving: athleticism, handling: discipline, kicking: athleticism * .55 + smarts * .45,
    reflexes: athleticism * .75 + smarts * .25, speed: athleticism, positioning: smarts * .55 + discipline * .45,
  };
  return Object.fromEntries(footballAttributes.map((id) => {
    const index = (positionAttributes(position) as readonly string[]).indexOf(id);
    const specialty = index < 0 ? -12 : (weights[position][index]! - 16) * .26;
    const aging = ['pace', 'physical', 'diving', 'reflexes', 'speed'].includes(id) ? Math.max(0, age - prime.to) * .7 : 0;
    const variation = skillRandom(life.seed, `football-attribute:${id}`).integer(-7, 7);
    return [id, round(shared + signals[id] * .2 + specialty + variation - aging)];
  })) as FootballAttributes;
}

function selectSquadRole(life: Life, club: FootballClub, position: FootballPosition, overall: number,
  trust: number, performance: number, availability: SportsAvailability): SquadRole {
  const league = footballLeague(club.league)!;
  if (availability === 'unavailable') return 'reserve';
  const recentYears = Math.min(8, life.sports?.seasons.filter((season) => !season.basketball && season.availability === 'available').length ?? 0);
  const fit = footballPositions[position].group === clubPositionNeed(club.id, life.year) ? 3 : 0;
  const score = overall * .46 + trust * .28 + performance * .24 + recentYears * .5 + fit +
    (overall - club.strength) * .14 - (club.strength - 52) * .26 - (league.difficulty - 54) * .22 -
    (100 - physicalReadiness(life)) * .07 - (availability === 'medical' ? 20 : 0);
  return score >= 72 ? 'key-player' : score >= 59 ? 'first-team' : score >= 44 ? 'rotation' : 'reserve';
}

export function footballPlayerProfile(life: Life, contract: SportsContract, availability: SportsAvailability = 'available') {
  const position = footballContractPosition(life, contract);
  const club = footballClub(contract.organization)!;
  const state = life.sports?.professional;
  const attributes = state?.attributes ?? seedAttributes(life, position);
  const overall = footballOverall(attributes, position);
  const reputation = state?.reputation ?? round(16 + (life.sports?.seasons.length ?? 0) * 2 + contract.performance * .2);
  const manager = state?.manager?.contractStart === contract.start ? state.manager : undefined;
  const trust = manager?.trust ?? round(36 + (overall - club.difficulty) * .52 + reputation * .16);
  const role = availability === 'available' && manager ? manager.role :
    selectSquadRole(life, club, position, overall, trust, contract.performance, availability);
  return { position, attributes, overall, reputation, trust, role, fitness: physicalReadiness(life) };
}

export function registerFootballPlayer(life: Life, contract: SportsContract) {
  const profile = footballPlayerProfile(life, contract);
  contract.position ??= profile.position;
  const professional: FootballProfessional = {
    attributes: profile.attributes, reputation: profile.reputation,
    manager: { contractStart: contract.start, trust: profile.trust, role: profile.role },
  };
  life.sports!.professional = professional;
  return profile;
}

export function improveTechnicalAbility(life: Life, contract: SportsContract, focus?: FootballAttribute) {
  const profile = registerFootballPlayer(life, contract);
  const { position, attributes } = profile;
  const relevant = positionAttributes(position);
  const target = focus ?? [...relevant].sort((a, b) => {
    const priorities = weights[position];
    const weightOf = (id: FootballAttribute) => priorities[(relevant as readonly string[]).indexOf(id)]!;
    return (weightOf(b) - weightOf(a)) * .35 + (attributes[a] - attributes[b]) * .45;
  })[0]!;
  const { age, attributes: stats } = life.character;
  const prime = footballPrime(life);
  const { ceiling } = footballTrajectory(life);
  const session = life.sports?.training?.year === life.year ? life.sports.training.sessions : 0;
  const random = skillRandom(life.seed, `football-technical:${life.year}:${session}:${target}`);
  const skill = sportsReadiness(life, football.id).skill;
  const before = attributes[target];
  const headroom = Math.max(.08, (ceiling - before) / Math.max(25, ceiling - 40));
  const curve = before >= 75 ? (1 - before / 104) ** 1.35 : (1 - before / 112) ** .78;
  const potential = (1.35 + skill * .011 + stats.discipline * .009 + stats.athleticism * .004 + Number(hasTalent(life, 'sports')) * .42) *
    (.45 + profile.fitness * .006) * (age < prime.from ? 1.14 : Math.max(.46, 1 - Math.max(0, age - prime.to) * .05)) *
    (focus ? 1 : .74) * curve * Math.min(1.15, .35 + headroom * .85) / (1 + session * .22);
  const gain = before >= ceiling ? Number(random.next() < potential * .18) : Math.floor(potential) + Number(random.next() < potential % 1);
  const after = round(before + gain);
  const professional = life.sports!.professional!;
  professional.attributes = { ...attributes, [target]: after };
  professional.manager = { ...professional.manager!, trust: round(profile.trust + (profile.fitness >= 55 ? 2 : 1)) };
  return { label: technicalLabels[target], before, after };
}

const matchShares = [.25, .52, .79, .92] as const;
const startShares = [.20, .47, .79, .92] as const;

function scoringRates(position: FootballPosition) {
  switch (position) {
    case 'ST': return [.49, .18] as const;
    case 'LW': case 'RW': return [.30, .29] as const;
    case 'CAM': return [.22, .33] as const;
    case 'CM': return [.11, .26] as const;
    case 'CDM': return [.06, .15] as const;
    case 'LB': case 'RB': return [.045, .16] as const;
    default: return [.055, .055] as const;
  }
}

export function projectFootballPerformance(life: Life, contract: SportsContract, availability: SportsAvailability, sessions: number, year: number, missed = 0) {
  const club = footballClub(contract.organization)!;
  const league = footballLeague(club.league)!;
  const profile = footballPlayerProfile(life, contract, availability);
  const { overall, role, position, attributes, trust, fitness, reputation } = profile;
  const random = skillRandom(life.seed, `football-season:${club.id}:${year}`);
  const roleIndex = squadRoles.indexOf(role);
  const age = year - life.character.birthYear;
  const prime = footballPrime(life);
  const lateCareer = Math.max(0, age - prime.to);
  const ageEffect = (age < prime.from ? .9 : 0) - Math.min(5, lateCareer * .48);
  const playingShare = matchShares[roleIndex]! * (.78 + fitness * .0024) + (trust - 50) * .0015 + random.integer(-6, 6) / 100;
  const availableFixtures = league.fixtures - missed;
  const appearances = availability === 'available' ? cap(Math.round(availableFixtures * playingShare), 0, availableFixtures) : 0;
  const starts = Math.min(appearances, Math.round(appearances * startShares[roleIndex]!));
  const minutes = starts * random.integer(69, 89) + (appearances - starts) * random.integer(11, 33);
  const level = overall - league.difficulty;
  const matchQuality = 63 + level * .29 + (fitness - 60) * .11 + (trust - 50) * .075 +
    reputation * .027 + (sportsReadiness(life, football.id).skill - 55) * .05 +
    sessions * .8 + ageEffect + random.integer(-5, 5);
  const rating = appearances > 0 ? Math.round(cap(matchQuality, 40, 95)) : undefined;
  const expectedPerformance = rating === undefined ? contract.performance - (availability === 'medical' ? 2 : 5) :
    contract.performance * .56 + rating * .34 + overall * .10;
  const performance = round(expectedPerformance);
  const matchesPlayed = minutes / 90;
  const group = footballPositions[position].group;
  const discipline = life.character.attributes.discipline;
  const yellows = Math.min(appearances, Math.round(matchesPlayed * ((group === 'defender' ? .28 : group === 'goalkeeper' ? .05 : .17) *
    (1.3 - discipline * .006)) * random.integer(80, 120) / 100));
  const reds = Math.min(appearances - yellows, Math.round(matchesPlayed * (group === 'goalkeeper' ? .008 : .024) *
    (1.4 - discipline * .008) * random.integer(40, 170) / 100));
  const cleanSheets = tracksCleanSheets(position) ? Math.min(appearances, Math.round(matchesPlayed * cap(.12 + club.strength * .0028 +
    (group === 'goalkeeper' ? overall * .0015 : attributes.defending * .0008) - league.difficulty * .001, .05, .60) *
    random.integer(76, 124) / 100)) : 0;
  const contribution = cap(((rating ?? 63) - 63) * appearances / league.fixtures * .33, -5, 6);
  const teamPerformance = round(club.strength * .80 + 12 + contribution + random.integer(-15, 15));
  // Compare the club's season index to one aggregate strength draw for each league entry.
  // Named rivals use catalog strength, and anonymous entries fill the remaining schedule slots.
  const opponents = league.clubs.filter((id) => id !== club.id);
  const finish = 1 + Array.from({ length: league.teams - 1 }, (_, index) => {
    const rival = opponents[index] ? footballClub(opponents[index]!)!.strength : league.difficulty + random.integer(-18, 12);
    return rival * .80 + 12 + random.integer(-15, 15);
  }).filter((score) => score > teamPerformance).length;
  const nextTrust = round(trust + (rating === undefined ? (availability === 'medical' ? -2 : -6) :
    (rating - 62) * .23 + (appearances / league.fixtures - .45) * 4 + sessions * .7 - reds * 2 + (discipline - 55) * .04));
  const nextReputation = round(reputation + (rating === undefined ? -2 :
    (rating - 59) * .20 + (appearances / league.fixtures - .36) * 3.2 + (league.reputation - 50) * .041) -
    Math.max(0, reputation - 70) * .11);
  const nextRole = selectSquadRole(life, club, position, overall, nextTrust, performance, availability);
  const detailed: FootballSeasonStats = {
    position, overall, role, nextRole, trust: nextTrust, reputation: nextReputation,
    fixtures: league.fixtures, appearances, starts, minutes, ...(rating !== undefined && { rating }),
    yellows, reds, cleanSheets, leagueTeams: league.teams, finish, teamPerformance,
  };
  if (position === 'GK') {
    detailed.saves = Math.min(appearances * 12, Math.round(matchesPlayed * (1.8 + overall * .028 + (65 - club.strength) * .022) *
      random.integer(82, 118) / 100));
    detailed.conceded = Math.min(appearances * 8, Math.max(appearances - cleanSheets, Math.round(matchesPlayed *
      cap(2.5 - club.strength * .014 - overall * .009, .42, 2.1) * random.integer(82, 118) / 100)));
  } else {
    const [goals, assists] = scoringRates(position);
    const goalFactor = cap(.9 + (attributes.shooting - league.difficulty) * .019, .35, 1.6);
    const assistFactor = cap(.9 + (attributes.passing - league.difficulty) * .016, .40, 1.55);
    detailed.goals = Math.min(appearances * 2, Math.round(matchesPlayed * goals * goalFactor * random.integer(77, 125) / 100));
    detailed.assists = Math.min(appearances * 2, Math.round(matchesPlayed * assists * assistFactor * random.integer(77, 125) / 100));
  }
  return { performance, football: detailed, initialAttributes: life.sports?.professional ? undefined : attributes };
}

export function closeFootballDevelopmentYear(life: Life, contract: SportsContract, stats: FootballSeasonStats, initialAttributes?: FootballAttributes) {
  contract.position ??= stats.position;
  const profile = registerFootballPlayer(life, contract);
  const professional = life.sports!.professional!;
  const attrs = { ...(initialAttributes ?? profile.attributes) };
  const prime = footballPrime(life);
  const { ceiling, declineRate } = footballTrajectory(life);
  if (stats.appearances >= 18 && (stats.rating ?? 0) >= 70 && life.character.age <= prime.to) {
    const relevant = positionAttributes(stats.position);
    const random = skillRandom(life.seed, `football-match-growth:${life.year}`);
    const candidate = relevant[random.integer(0, relevant.length - 1)]!;
    if (attrs[candidate] < ceiling && random.next() < .45) attrs[candidate] = round(attrs[candidate] + 1);
  }
  if (life.character.age > prime.to + 1) {
    const pastPeak = life.character.age - prime.to;
    const baseDrop = pastPeak > 6 ? 2 : Number((life.year + (life.character.attributes.health < 60 ? 1 : 0)) % 2 === 0);
    const decline = Math.round(baseDrop * declineRate);
    if (decline > 0) {
      for (const id of ['pace', 'physical', 'diving', 'reflexes', 'speed'] as const) attrs[id] = round(attrs[id] - decline);
    }
  }
  professional.attributes = attrs;
  professional.manager = { contractStart: contract.start, trust: stats.trust, role: stats.nextRole };
  professional.reputation = stats.reputation;
}

export function footballMarketValue(life: Life, contract: SportsContract) {
  const club = footballClub(contract.organization)!;
  const league = footballLeague(club.league)!;
  const profile = footballPlayerProfile(life, contract);
  const seasons = (life.sports?.seasons ?? []).filter((season) => !season.basketball);
  const recent = seasons.filter((season) => season.football?.rating !== undefined).slice(-3);
  const recentRating = recent.length ? recent.reduce((sum, season) => sum + season.football!.rating!, 0) / recent.length : contract.performance;
  const consistency = recent.length > 1 ? Math.max(...recent.map((s) => s.football!.rating!)) - Math.min(...recent.map((s) => s.football!.rating!)) : 8;
  const caps = life.sports?.national?.seasons.reduce((sum, row) => sum + row.records.reduce((total, entry) => total + entry.appearances, 0), 0) ?? 0;
  const honors = seasons.reduce((sum, season) => sum + (season.competitions?.achievements.length ?? 0), 0) +
    (life.sports?.national?.seasons.reduce((sum, row) => sum + row.achievements.length, 0) ?? 0);
  const age = life.character.age;
  const prime = footballPrime(life);
  const growth = age < prime.from ? 1.18 : age <= prime.to ? 1 : Math.max(.20, 1 - (age - prime.to) * .09);
  const positionFactor = { goalkeeper: .88, defender: .97, midfielder: 1.04, forward: 1.12 }[footballPositions[profile.position].group];
  const divisionFactor = club.level === 1 ? 1 : club.level === 2 ? .48 : .22;
  const tierScore = cap(
    (profile.overall * .46 + profile.reputation * .22 + recentRating * .18 + league.reputation * .14 +
      Math.min(6, caps * .18) + Math.min(6, honors * 1.4) - consistency * .24 - 34) / 60,
    0, 1,
  );
  const curve = tierScore ** 2.65 * (tierScore > .76 ? 1 + (tierScore - .76) * 1.8 : 1);
  const remaining = Math.max(0, contract.end - life.year);
  const { min, max } = football.marketValue;
  const base = cap((min + (max - min) * curve) * divisionFactor * growth * positionFactor * (.72 + Math.min(3, remaining) * .12), min, max);
  return indexedCents(Math.round(base), residentEarningsFactor(life.world, club.city));
}
