import { competitionName, competitionStages, footballAwards, footballRegions, nationalFootballTeam, worldChampionship, youngPlayerMaxAge } from '../data/footballCompetitions.ts';
import type { FootballAward, FootballCompetition, FootballStage } from '../data/footballCompetitions.ts';
import { footballClub, footballLeague } from '../data/footballWorld.ts';
import type { FootballPosition } from '../data/footballWorld.ts';
import type { CountryId } from '../data/geography.ts';
import { recordNotice } from './eventNotices.ts';
import { tracksCleanSheets } from './footballPerformance.ts';
import { footballAchievementId } from './footballEnrichmentTypes.ts';
import type { ClubCompetitions, CompetitionRecord, FootballAchievement, InternationalCall, InternationalSeason } from './footballEnrichmentTypes.ts';
import { clamp } from './journal.ts';
import { skillRandom } from './skills.ts';
import type { FootballSeasonStats, SportsContract } from './sportsTypes.ts';
import type { Life } from './types.ts';

const rounded = (score: number) => Math.round(clamp(score));
const capped = (score: number, max: number) => Math.max(0, Math.min(max, Math.round(score)));
const seasonStage = (score: number, allowKnockout: boolean): FootballStage =>
  score >= 87 ? 'champion' : score >= 80 ? 'runner-up' : score >= 71 ? 'semifinal' :
    score >= 62 ? 'quarterfinal' : score >= 50 && allowKnockout ? 'knockout' : 'early';

export function tournamentCalendar(life: Life, country: CountryId, year: number): InternationalCall['calendar'] {
  const team = nationalFootballTeam(country);
  const region = footballRegions[team.region];
  return ([['world', worldChampionship, 62], ['continental', region, 46]] as const).flatMap(([kind, cycle, target]) => {
    if ((year - cycle.offset) % cycle.cycle !== 0) return [];
    const random = skillRandom(life.seed, `football-qualification:${kind}:${country}:${year}`);
    return [{ kind, qualified: team.strength + random.integer(-20, 18) >= target }];
  });
}

function competitionStats(life: Life, year: number, kind: FootballCompetition, id: string, position: FootballPosition, overall: number,
  fixtures: number, share: number, level: number, teamStrength: number, stage?: FootballStage): CompetitionRecord {
  const random = skillRandom(life.seed, `football-competition-stats:${kind}:${id}:${year}`);
  const appearances = capped(fixtures * share, fixtures);
  const starts = capped(appearances * Math.min(.92, .33 + share * .55), appearances);
  const minutes = starts * random.integer(67, 88) + (appearances - starts) * random.integer(16, 33);
  const fullMatches = minutes / 90;
  const rating = appearances ? Math.max(40, Math.min(95, Math.round(62 + (overall - level) * .34 + (teamStrength - 62) * .10 + random.integer(-7, 7)))) : undefined;
  const cleanSheets = tracksCleanSheets(position) ? capped(fullMatches * (.12 + teamStrength * .005) * random.integer(70, 125) / 100, appearances) : 0;
  const record: CompetitionRecord = { kind, fixtures, appearances, starts, minutes, cleanSheets,
    ...(rating !== undefined && { rating }), ...(stage && { stage }) };
  if (position === 'GK') {
    return { ...record, saves: capped(fullMatches * (2 + overall * .025) * random.integer(80, 120) / 100, appearances * 12),
      conceded: Math.max(appearances - cleanSheets, capped(fullMatches * (2.0 - teamStrength * .012), appearances * 8)) };
  }
  const attack = position === 'ST' ? .48 : position === 'LW' || position === 'RW' ? .30 : position === 'CAM' ? .22 : .06;
  const creation = position === 'CM' || position === 'CAM' ? .32 :
    position === 'LW' || position === 'RW' ? .27 : .13;
  const quality = Math.max(.4, Math.min(1.45, 1 + (overall - level) * .016));
  return { ...record, goals: capped(fullMatches * attack * quality * random.integer(68, 135) / 100, appearances * 2),
    assists: capped(fullMatches * creation * quality * random.integer(68, 135) / 100, appearances * 2) };
}

function achievement(year: number, organization: string, competition: FootballAchievement['competition'], title: FootballAchievement['title'],
  appearances: number): FootballAchievement {
  return { id: footballAchievementId(year, organization, competition, title), category: title === 'champion' ? 'trophy' : 'award',
    title, competition, organization, year, appearances };
}

// Player credit requires at least one competitive appearance for the winning side.
export const footballTitleCredit = (won: boolean, appearances: number) => won && appearances > 0;

function benchmark(life: Life, organization: string, year: number, award: FootballAward, base: number) {
  const random = skillRandom(life.seed, `football-award:${organization}:${year}:${award}`);
  return base + random.integer(-4, 5);
}

export function projectClubCompetitions(life: Life, contract: SportsContract, year: number, stats: FootballSeasonStats,
  international: InternationalSeason | undefined): ClubCompetitions {
  const club = footballClub(contract.organization)!;
  const league = footballLeague(club.league)!;
  const nation = nationalFootballTeam(club.country);
  const region = footballRegions[nation.region];
  const previous = life.sports?.seasons.findLast((season) => season.year === year - 1 && life.sports?.contracts
    .some((entry) => entry.start === season.contractStart && entry.organization === club.id));
  let qualification: ClubCompetitions['qualification'] = { basis: 'ineligible' };
  if (club.level === 1) {
    const places = league.reputation >= 75 ? 3 : league.reputation >= 60 ? 2 : 1;
    const roll = skillRandom(life.seed, `football-initial-berth:${club.id}:${year}`);
    const pastLeague = previous?.football?.finish;
    const primaryHolder = previous?.competitions?.entries.some(({ kind, stage }) => kind === 'primary' && stage === 'champion');
    const cupWinner = previous?.competitions?.entries.some(({ kind, stage }) => kind === 'cup' && stage === 'champion');
    const ranked = pastLeague ?? Math.max(1, Math.min(league.teams, Math.round((100 - club.strength) * league.teams / 75) + roll.integer(-4, 4)));
    const tier = primaryHolder || ranked <= places ? 'primary' : region.secondary && (cupWinner || ranked <= places + 3) ? 'secondary' : undefined;
    qualification = { basis: pastLeague === undefined ? 'seeded' : 'recorded', ...(tier && { tier }) };
  }
  const share = stats.appearances / stats.fixtures;
  const entries: CompetitionRecord[] = [];
  const achievements: FootballAchievement[] = [];
  const simulate = (kind: 'cup' | 'primary' | 'secondary') => {
    const random = skillRandom(life.seed, `football-comp:${kind}:${club.id}:${year}`);
    const contribution = ((stats.rating ?? 62) - 62) * share * .21;
    const quality = club.strength * .70 + stats.teamPerformance * .14 + contribution +
      (kind === 'cup' ? 6 - club.level * 2 : kind === 'secondary' ? 3 : -3);
    const stage = seasonStage(quality + random.integer(-13, 16), kind !== 'cup');
    const round = competitionStages.indexOf(stage);
    const fixtures = kind === 'cup' ? [1, 1, 3, 4, 5, 5][round]! : [4, 6, 8, 10, 11, 11][round]!;
    return competitionStats(life, year, kind, club.id, stats.position, stats.overall, fixtures, share,
      kind === 'cup' ? league.difficulty : league.difficulty + 7, club.strength, stage);
  };
  entries.push(simulate('cup'));
  if (qualification.tier) entries.push(simulate(qualification.tier));
  if (footballTitleCredit(stats.finish === 1, stats.appearances)) achievements.push(achievement(year, club.id, 'league', 'champion', stats.appearances));
  for (const entry of entries) {
    if (footballTitleCredit(entry.stage === 'champion', entry.appearances)) achievements.push(achievement(year, club.id, entry.kind, 'champion', entry.appearances));
  }
  if (stats.appearances >= Math.ceil(stats.fixtures * .55) && stats.rating !== undefined) {
    const candidate = (award: FootballAward, value: number, base: number) => {
      if (value > benchmark(life, club.id, year, award, base)) achievements.push(achievement(year, club.id, 'league', award, stats.appearances));
    };
    candidate('golden-boot', stats.goals ?? 0, 13 + league.level * -1 + league.difficulty / 18);
    candidate('best-playmaker', stats.assists ?? 0, 7 + league.difficulty / 22);
    if (stats.position === 'GK') candidate('golden-glove', stats.cleanSheets + Math.min(3, (stats.saves ?? 0) / 35), 10 + league.difficulty / 21);
    const previousRating = previous?.football?.rating ?? stats.rating;
    const merit = stats.rating + (stats.overall - 65) * .18 + (stats.reputation - 55) * .08 + Number(stats.finish === 1) * 4 -
      Math.abs(previousRating - stats.rating) * .27;
    if (year - life.character.birthYear <= youngPlayerMaxAge) candidate('young-player', merit, 75 + league.difficulty / 25);
    candidate('player-of-year', merit, 82 + league.difficulty / 28);
    const caps = international?.records.reduce((sum, item) => sum + item.appearances, 0) ?? 0;
    const continental = entries.find((item) => item.kind === 'primary' && item.appearances >= 4);
    if (league.reputation >= 75 && stats.overall >= 80 && stats.reputation >= 68 && stats.rating >= 78 && (continental || caps >= 5)) {
      candidate('world-player', merit + Math.min(6, caps / 2) + Number(continental?.stage === 'champion') * 6, 97);
    }
  }
  return { qualification, entries, achievements };
}

export function projectInternationalSeason(life: Life, year: number, overall: number, share: number): InternationalSeason | undefined {
  const call = life.sports?.national?.call;
  if (!call?.accepted || call.year !== year || share <= 0) return;
  const team = nationalFootballTeam(call.country);
  const records = [competitionStats(life, year, 'fixtures', team.id, call.position, overall, 5, share, team.difficulty, team.strength)];
  const achievements: FootballAchievement[] = [];
  for (const { kind, qualified } of call.calendar) {
    if (!qualified) continue;
    const random = skillRandom(life.seed, `football-international:${team.id}:${kind}:${year}`);
    const stage = seasonStage(team.strength * .82 + (overall - 65) * share * .18 + random.integer(-16, 15) + (kind === 'continental' ? 4 : -3), true);
    const fixtures = [3, 4, 5, 6, 7, 7][competitionStages.indexOf(stage)]!;
    const entry = competitionStats(life, year, kind, team.id, call.position, overall, fixtures, share, kind === 'world' ? 74 : 62, team.strength, stage);
    records.push(entry);
    if (footballTitleCredit(stage === 'champion', entry.appearances)) achievements.push(achievement(year, team.id, kind, 'champion', entry.appearances));
    if (entry.appearances < 3 || entry.rating === undefined) continue;
    if (entry.rating + Number(stage === 'champion') * 4 > benchmark(life, team.id, year, 'tournament-player', 84)) {
      achievements.push(achievement(year, team.id, kind, 'tournament-player', entry.appearances));
    }
    const target = skillRandom(life.seed, `football-top-scorer:${team.id}:${kind}:${year}`).integer(4, 7);
    if ((entry.goals ?? 0) >= target) achievements.push(achievement(year, team.id, kind, 'tournament-scorer', entry.appearances));
  }
  if (!records.some((entry) => entry.appearances > 0)) return;
  return { year, country: call.country, position: call.position, records, achievements, calendar: call.calendar };
}

export function footballAchievementLabel(entry: FootballAchievement, country: CountryId) {
  return entry.title !== 'champion' ? footballAwards[entry.title] : `${competitionName(entry.competition, country)} Champion`;
}

export function summarizeFootballAchievements(life: Life, groups: { entries: FootballAchievement[]; country: CountryId }[]) {
  const notable = groups.flatMap(({ entries, country }) => entries.filter((entry) => entry.competition !== 'league' || entry.category === 'award')
    .map((entry) => footballAchievementLabel(entry, country)));
  if (notable.length) recordNotice(life, 'career', 'Football honors',
    `I earned ${notable.join(', ')} during the season.`);
}
