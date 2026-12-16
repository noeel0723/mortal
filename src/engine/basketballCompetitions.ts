import {
  basketballAwards, basketballCompetitionName, basketballMedalLabels, basketballRegions,
  globalSportsGames, internationalBasketballChampionship, nationalBasketballTeam,
  playoffSpotsForLeague,
} from '../data/basketballCompetitions.ts';
import type {
  BasketballAward, BasketballCompetitionKind,
  BasketballMedal, BasketballPlayoffStage,
} from '../data/basketballCompetitions.ts';
import { basketballLeague, basketballTeam } from '../data/basketballWorld.ts';
import type { BasketballPosition } from '../data/basketballWorld.ts';
import type { CountryId } from '../data/geography.ts';
import { basketballAchievementId } from './basketballEnrichmentTypes.ts';
import type {
  BasketballAchievement, BasketballAchievementTitle, BasketballInternationalCalendarItem,
  BasketballInternationalRecord, BasketballInternationalSeason, BasketballPlayoffRecord,
  BasketballSeasonCompetitions,
} from './basketballEnrichmentTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { skillRandom } from './skills.ts';
import type { BasketballSeasonStats, SportsAvailability, SportsContract } from './sportsTypes.ts';
import type { Life } from './types.ts';

const capped = (value: number, max: number) => Math.max(0, Math.min(max, Math.round(value)));

function makeAchievement(
  year: number,
  organization: string,
  competition: BasketballCompetitionKind,
  category: BasketballAchievement['category'],
  title: BasketballAchievementTitle,
  games: number,
  league?: string,
): BasketballAchievement {
  return {
    id: basketballAchievementId(year, organization, competition, title),
    category,
    title,
    competition,
    organization,
    ...(league ? { league } : {}),
    year,
    games,
  };
}

function benchmark(life: Life, orgId: string, year: number, key: string, base: number) {
  const random = skillRandom(life.seed, `basketball-award:${orgId}:${year}:${key}`);
  return base + random.integer(-4, 4);
}

function simBoxStats(
  life: Life,
  seedKey: string,
  position: BasketballPosition,
  overall: number,
  games: number,
  share: number,
  starterRate: number,
  levelDifficulty: number,
  teamStrength: number,
) {
  const random = skillRandom(life.seed, seedKey);
  const played = capped(games * share, games);
  const started = capped(played * starterRate, played);
  const mpg = played === 0 ? 0 : Math.min(44, Math.max(8, Math.round(14 + starterRate * 18 + (overall - 62) * .16 + random.integer(-3, 3))));
  const minutes = played * mpg;
  const per36 = minutes / 36;
  const rating = played > 0
    ? Math.max(40, Math.min(95, Math.round(62 + (overall - levelDifficulty) * .36 + (teamStrength - 62) * .10 + random.integer(-7, 7))))
    : undefined;
  const quality = Math.max(.55, Math.min(1.45, 1 + (overall - levelDifficulty) * .014));
  const scoring = (position === 'SG' ? 19.5 : position === 'SF' ? 18.2 : position === 'PG' ? 17.5 : position === 'PF' ? 16.8 : 15.8) * quality;
  const rebRate = (position === 'C' ? 10.8 : position === 'PF' ? 8.8 : position === 'SF' ? 6.0 : position === 'SG' ? 4.3 : 3.9) * quality;
  const astRate = (position === 'PG' ? 7.6 : position === 'SG' ? 4.2 : position === 'SF' ? 3.8 : position === 'PF' ? 2.6 : 2.1) * quality;
  const stlRate = (position === 'PG' || position === 'SG' ? 1.55 : position === 'SF' ? 1.35 : 0.9) * quality;
  const blkRate = (position === 'C' ? 2.0 : position === 'PF' ? 1.25 : position === 'SF' ? 0.65 : 0.35) * quality;

  return {
    games,
    played,
    started,
    minutes,
    ...(rating !== undefined ? { rating } : {}),
    points: capped(per36 * scoring * random.integer(82, 118) / 100, played * 60),
    rebounds: capped(per36 * rebRate * random.integer(80, 120) / 100, played * 28),
    assists: capped(per36 * astRate * random.integer(80, 120) / 100, played * 24),
    steals: capped(per36 * stlRate * random.integer(75, 125) / 100, played * 10),
    blocks: capped(per36 * blkRate * random.integer(75, 125) / 100, played * 12),
  };
}

export function basketballTournamentCalendar(life: Life, country: CountryId, year: number): BasketballInternationalCalendarItem[] {
  const team = nationalBasketballTeam(country);
  const region = basketballRegions[team.region];
  const cycles: readonly (readonly ['world' | 'continental' | 'games', { cycle: number; offset: number }, number])[] = [
    ['world', internationalBasketballChampionship, 58],
    ['games', globalSportsGames, 68],
    ['continental', region, 48],
  ];
  return cycles.flatMap(([kind, cycle, target]) => {
    if ((year - cycle.offset) % cycle.cycle !== 0) return [];
    const random = skillRandom(life.seed, `basketball-intl-qual:${kind}:${country}:${year}`);
    return [{ kind, qualified: team.strength + random.integer(-16, 16) >= target }];
  });
}

export function projectBasketballPlayoffsAndAwards(
  life: Life,
  contract: SportsContract,
  year: number,
  stats: BasketballSeasonStats,
  availability: SportsAvailability,
  missed = 0,
): BasketballSeasonCompetitions {
  const team = basketballTeam(contract.organization)!;
  const league = basketballLeague(team.league)!;
  const spots = playoffSpotsForLeague(league.teamsCount);
  const qualified = stats.finish !== undefined && stats.finish <= spots;
  const achievements: BasketballAchievement[] = [];
  const add = (entry: BasketballAchievement) => {
    if (!achievements.some((item) => item.id === entry.id)) achievements.push(entry);
  };

  let playoffs: BasketballPlayoffRecord;
  if (!qualified) {
    playoffs = {
      qualified: false, stage: 'missed', games: 0, played: 0, started: 0,
      minutes: 0, points: 0, rebounds: 0, assists: 0, steals: 0, blocks: 0,
    };
  } else {
    const random = skillRandom(life.seed, `basketball-playoffs:${team.id}:${year}`);
    const regShare = stats.played / Math.max(1, stats.games);
    const seedBonus = (spots - (stats.finish ?? spots)) * 1.9;
    const roleBonus = stats.role === 'key-player' ? 3.5 : stats.role === 'starter' ? 2 : stats.role === 'rotation' ? 0.5 : 0;
    const severeMiss = missed >= Math.ceil(stats.games * .45);
    const playerAvailable = availability === 'available' && stats.played > 0 && !severeMiss;
    const playerImpact = playerAvailable
      ? ((stats.rating ?? 64) - 64) * regShare * .26 + (stats.overall - league.difficulty) * .12 + roleBonus
      : -2;
    const opponentPressure = (league.difficulty - 58) * .35;
    const playoffScore = team.strength * .64 + seedBonus + playerImpact + (stats.trust - 55) * .06 - opponentPressure + random.integer(-15, 16);

    // 4-team playoffs: Semifinal -> Finals.
    // 6-team playoffs: First Round (seeds 3-6; seeds 1-2 receive bye) -> Semifinal -> Finals.
    // 8-team playoffs: First Round -> Semifinal -> Finals.
    const hasFirstRound = spots >= 6 && !(spots === 6 && (stats.finish ?? 99) <= 2);
    let stage: BasketballPlayoffStage;
    if (playoffScore >= 85) stage = 'champion';
    else if (playoffScore >= 77) stage = 'runner-up';
    else if (playoffScore >= 66 || !hasFirstRound) stage = 'semifinal';
    else stage = 'first-round';

    const roundsPlayed = stage === 'first-round' ? 1
      : stage === 'semifinal' ? (hasFirstRound ? 2 : 1)
        : (hasFirstRound ? 3 : 2);
    const seriesLen = spots >= 8 ? [4, 7] as const : [3, 5] as const;
    let games = 0;
    for (let r = 0; r < roundsPlayed; r++) {
      games += random.integer(seriesLen[0], seriesLen[1]);
    }
    const injuryTrim = missed > 0 ? Math.max(.45, 1 - missed / Math.max(1, stats.games)) : 1;
    const playoffShare = playerAvailable ? Math.min(1, Math.max(.25, regShare * 1.05 * injuryTrim)) : 0;
    const starterRate = stats.played > 0 ? stats.started / stats.played : 0;
    const box = simBoxStats(
      life, `basketball-playoff-stats:${team.id}:${year}`, stats.position,
      stats.overall, games, playoffShare, starterRate, league.difficulty + 4, team.strength,
    );
    playoffs = { qualified: true, stage, ...box };

    if (playoffs.played > 0) {
      if (stage === 'champion') {
        add(makeAchievement(year, team.id, 'playoffs', 'team', 'champion', playoffs.played, league.id));
        // Finals-specific evaluation (lightweight, separate from full postseason aggregate).
        const finalsRand = skillRandom(life.seed, `basketball-finals-mvp:${team.id}:${year}`);
        const finalsMpg = playoffs.minutes / playoffs.played;
        const finalsPpg = playoffs.points / playoffs.played;
        const finalsRating = (playoffs.rating ?? 65) + finalsRand.integer(-5, 6);
        const finalsMerit = finalsRating + finalsPpg * .52 + (playoffs.rebounds + playoffs.assists) / playoffs.played * .42 +
          (stats.role === 'key-player' ? 3 : stats.role === 'starter' ? 1 : -3);
        if (playoffs.played >= Math.ceil(playoffs.games * .75) && finalsMpg >= 20 &&
            finalsMerit > benchmark(life, team.id, year, 'finals-mvp', 93 + (league.level === 1 ? 4 : 0))) {
          add(makeAchievement(year, team.id, 'playoffs', 'award', 'finals-mvp', playoffs.played, league.id));
        }
      } else if (stage === 'runner-up') {
        add(makeAchievement(year, team.id, 'playoffs', 'team', 'runner-up', playoffs.played, league.id));
      }
    }
  }

  // Seasonal Awards & Selections
  const priorSeasons = (life.sports?.seasons ?? []).filter((s) => s.basketball);
  const previousSeason = priorSeasons.at(-1)?.basketball;
  const hasPriorRealSeason = priorSeasons.some((s) => s.basketball && s.basketball.played >= Math.max(8, Math.ceil(s.basketball.games * .20)));
  const playRate = stats.played / Math.max(1, stats.games);
  if (stats.played >= Math.ceil(stats.games * .55) && stats.rating !== undefined) {
    const ppg = stats.points / stats.played;
    const rpg = stats.rebounds / stats.played;
    const apg = stats.assists / stats.played;
    const spg = stats.steals / stats.played;
    const bpg = stats.blocks / stats.played;
    const fgPct = stats.fga > 0 ? stats.fgm / stats.fga : 0;
    const teamBonus = stats.finish === 1 ? 5 : stats.finish !== undefined && stats.finish <= 3 ? 3 : qualified ? 1 : -3;
    const eliteBar = league.reputation >= 85 ? 6 : league.level === 1 ? 3 : 0;
    const merit = stats.rating + (stats.overall - 66) * .24 + ppg * .42 + rpg * .28 + apg * .45 +
      (fgPct - .44) * 18 + teamBonus;

    // All-Star Selection
    if (merit + (stats.reputation - 55) * .12 > benchmark(life, team.id, year, 'all-star', 84 + eliteBar)) {
      add(makeAchievement(year, team.id, 'league', 'selection', 'all-star', stats.played, league.id));
    }

    // All-League First Team / Second Team (mutually exclusive)
    if (playRate >= .65) {
      if (merit > benchmark(life, team.id, year, 'all-league-first', 92 + eliteBar)) {
        add(makeAchievement(year, team.id, 'league', 'selection', 'all-league-first', stats.played, league.id));
      } else if (merit > benchmark(life, team.id, year, 'all-league-second', 85 + eliteBar)) {
        add(makeAchievement(year, team.id, 'league', 'selection', 'all-league-second', stats.played, league.id));
      }
    }

    // Most Valuable Player (MVP)
    if (playRate >= .68 && qualified && merit > benchmark(life, team.id, year, 'mvp', 97 + eliteBar)) {
      add(makeAchievement(year, team.id, 'league', 'award', 'mvp', stats.played, league.id));
    }

    // Rookie of the Year (first eligible pro season with meaningful prior participation)
    if (!hasPriorRealSeason && merit > benchmark(life, team.id, year, 'roy', 82 + eliteBar)) {
      add(makeAchievement(year, team.id, 'league', 'award', 'roy', stats.played, league.id));
    }

    // Defensive Player of the Year (actual defensive output + playing time)
    const defProfile = life.sports?.basketball?.professional?.attributes;
    const defAttr = defProfile ? (defProfile.perimeterDefense + defProfile.interiorDefense) / 2 : stats.overall;
    const defScore = stats.rating * .55 + defAttr * .30 + spg * 7.5 + bpg * 6.5 + rpg * .6 + (qualified ? 2 : 0);
    if (playRate >= .65 && (spg >= 1.3 || bpg >= 1.4) && defScore > benchmark(life, team.id, year, 'dpoy', 87 + eliteBar)) {
      add(makeAchievement(year, team.id, 'league', 'award', 'dpoy', stats.played, league.id));
    }

    // Sixth Man of the Year (genuine bench rotation role)
    const benchEligible = (stats.role === 'rotation' || stats.role === 'reserve') &&
      stats.started < Math.ceil(stats.played * .35);
    if (benchEligible && (stats.rating + ppg * .55 + apg * .4) > benchmark(life, team.id, year, 'sixth-man', 81 + eliteBar)) {
      add(makeAchievement(year, team.id, 'league', 'award', 'sixth-man', stats.played, league.id));
    }

    // Most Improved Player (requires comparable previous season)
    if (previousSeason && previousSeason.played >= Math.ceil(previousSeason.games * .4) && previousSeason.rating !== undefined) {
      const prevPpg = previousSeason.points / previousSeason.played;
      const ppgJump = ppg - prevPpg;
      const ratingJump = stats.rating - previousSeason.rating;
      if (ppgJump >= 4.5 && ratingJump >= 5 &&
          (ppgJump * 3.5 + ratingJump * 2.2 + stats.rating * .4) > benchmark(life, team.id, year, 'mip', 62 + eliteBar)) {
        add(makeAchievement(year, team.id, 'league', 'award', 'mip', stats.played, league.id));
      }
    }
  }

  return { playoffs, achievements };
}

export function projectBasketballInternationalSeason(
  life: Life,
  year: number,
  overall: number,
  share: number,
): BasketballInternationalSeason | undefined {
  const call = life.sports?.basketball?.national?.call;
  if (!call?.accepted || call.year !== year || share <= 0) return;
  const team = nationalBasketballTeam(call.country);
  const starterRate = Math.min(.95, Math.max(.25, share * .9));
  const records: BasketballInternationalRecord[] = [
    {
      kind: 'fixtures',
      ...simBoxStats(life, `basketball-intl:fixtures:${team.id}:${year}`, call.position, overall, 4, share, starterRate, team.difficulty, team.strength),
    },
  ];
  const achievements: BasketballAchievement[] = [];
  const add = (entry: BasketballAchievement) => {
    if (!achievements.some((item) => item.id === entry.id)) achievements.push(entry);
  };

  for (const { kind, qualified } of call.calendar) {
    if (!qualified) continue;
    const random = skillRandom(life.seed, `basketball-intl:${team.id}:${kind}:${year}`);
    const difficulty = kind === 'games' ? 78 : kind === 'world' ? 76 : 66;
    const runScore = team.strength * .78 + (overall - difficulty) * share * .22 +
      (kind === 'continental' ? 4 : kind === 'games' ? -4 : -2) + random.integer(-15, 16);

    let stage: BasketballPlayoffStage;
    let medal: BasketballMedal | undefined;
    if (runScore >= 86) { stage = 'champion'; medal = 'gold'; }
    else if (runScore >= 79) { stage = 'runner-up'; medal = 'silver'; }
    else if (runScore >= 72) {
      stage = 'semifinal';
      if (random.next() < .52) medal = 'bronze';
    } else if (runScore >= 62) stage = 'quarterfinal';
    else stage = 'first-round';

    const gamesByStage: Record<Exclude<BasketballPlayoffStage, 'missed'>, number> = {
      'first-round': 4,
      quarterfinal: 6,
      semifinal: 8,
      'runner-up': 8,
      champion: 8,
    };
    const entry: BasketballInternationalRecord = {
      kind,
      ...simBoxStats(life, `basketball-intl-stats:${team.id}:${kind}:${year}`, call.position, overall, gamesByStage[stage], share, starterRate, difficulty, team.strength),
      stage,
      ...(medal ? { medal } : {}),
    };
    records.push(entry);

    if (entry.played > 0 && medal) {
      add(makeAchievement(year, team.id, kind, 'medal', medal, entry.played));
    }
    if (entry.played >= 3 && entry.rating !== undefined) {
      const ppg = entry.points / entry.played;
      const tourneyMerit = entry.rating + ppg * .45 + (medal === 'gold' ? 5 : medal ? 2 : 0);
      if (medal === 'gold' && tourneyMerit > benchmark(life, team.id, year, `${kind}:intl-mvp`, 92)) {
        add(makeAchievement(year, team.id, kind, 'award', 'intl-mvp', entry.played));
      } else if (tourneyMerit > benchmark(life, team.id, year, `${kind}:intl-all`, 86)) {
        add(makeAchievement(year, team.id, kind, 'selection', 'intl-all-tournament', entry.played));
      }
    }
  }

  if (!records.some((entry) => entry.played > 0)) return;
  return { year, country: call.country, position: call.position, records, achievements, calendar: call.calendar };
}

export function basketballAchievementLabel(entry: BasketballAchievement, country: CountryId) {
  if (entry.category === 'medal' && (entry.title === 'gold' || entry.title === 'silver' || entry.title === 'bronze')) {
    return `${basketballCompetitionName(entry.competition, country)} ${basketballMedalLabels[entry.title]}`;
  }
  if (entry.category === 'team') {
    const leagueName = entry.league ? basketballLeague(entry.league)?.name : undefined;
    const prefix = leagueName ?? basketballCompetitionName(entry.competition, country);
    return entry.title === 'champion' ? `${prefix} Champion` : `${prefix} Finals Runner-up`;
  }
  return basketballAwards[entry.title as BasketballAward];
}

export function summarizeBasketballAchievements(
  life: Life,
  groups: { entries: BasketballAchievement[]; country: CountryId }[],
) {
  const notable = groups.flatMap(({ entries, country }) =>
    entries.map((entry) => basketballAchievementLabel(entry, country)));
  if (notable.length) {
    recordNotice(life, 'career', 'Basketball honors', `I earned ${notable.join(', ')} during the season.`);
  }
}
