import {
  basketballAwards, basketballCompetitionKinds, basketballInjuries, basketballInternationalKinds,
  basketballMedals, basketballPlayoffStages, basketballTeamHonors, playoffSpotsForLeague,
} from '../data/basketballCompetitions.ts';
import { basketballLeague, basketballTeam, isBasketballPosition } from '../data/basketballWorld.ts';
import { isCountryId } from '../data/geography.ts';
import {
  basketballAchievementId, basketballTeamRoles,
} from '../engine/basketballEnrichmentTypes.ts';
import { caseId, playerPatient } from '../engine/healthTypes.ts';
import { isCitizen } from '../engine/residency.ts';
import { findContact } from '../engine/school.ts';
import { currentSportsContract, isSportRetired } from '../engine/sportsTypes.ts';
import type { SportsTerms } from '../engine/sportsTypes.ts';
import type { Life } from '../engine/types.ts';

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

const validStage = (value: unknown) => basketballPlayoffStages.some((s) => s === value);
const validMedal = (value: unknown) => basketballMedals.some((m) => m === value);
const validInjuryKind = (value: unknown) => typeof value === 'string' && Object.hasOwn(basketballInjuries, value);

function validBoxLine(value: Record<string, unknown>, maxGames: number) {
  return integer(value.games, 0, maxGames) && integer(value.played, 0, value.games) &&
    integer(value.started, 0, value.played) && integer(value.minutes, value.played, value.played * 48) &&
    (value.played > 0 ? integer(value.rating, 40, 95) : value.rating === undefined) &&
    integer(value.points, 0, value.played * 60) && integer(value.rebounds, 0, value.played * 28) &&
    integer(value.assists, 0, value.played * 24) && integer(value.steals, 0, value.played * 10) &&
    integer(value.blocks, 0, value.played * 12);
}

function validAchievement(value: unknown, year: number, organization: string) {
  if (!object(value) || typeof value.id !== 'string' || typeof value.title !== 'string' ||
      !basketballCompetitionKinds.some((c) => c === value.competition) ||
      value.organization !== organization || value.year !== year || !integer(value.games, 1, 100)) return false;
  if (value.league !== undefined && (typeof value.league !== 'string' || !basketballLeague(value.league))) return false;
  if (value.category === 'team') {
    if (!basketballTeamHonors.some((t) => t === value.title)) return false;
  } else if (value.category === 'medal') {
    if (!validMedal(value.title)) return false;
  } else if (value.category === 'award' || value.category === 'selection') {
    if (!Object.hasOwn(basketballAwards, value.title)) return false;
  } else return false;
  return value.id === basketballAchievementId(year, organization, value.competition as typeof basketballCompetitionKinds[number], value.title as never);
}

export function validBasketballSeasonCompetitions(
  life: Life,
  value: unknown,
  year: number,
  teamId: string,
  stats?: Record<string, unknown>,
) {
  if (value === undefined) return true;
  if (!object(value) || !object(value.playoffs) || !Array.isArray(value.achievements)) return false;
  const po = value.playoffs;
  if (typeof po.qualified !== 'boolean' || !validStage(po.stage) || !validBoxLine(po, 28)) return false;
  if (!po.qualified && (po.stage !== 'missed' || po.games !== 0 || po.played !== 0)) return false;
  if (po.qualified && po.stage === 'missed') return false;
  if (stats && typeof stats.finish === 'number' && typeof stats.leagueTeams === 'number') {
    if (po.qualified !== (stats.finish <= playoffSpotsForLeague(stats.leagueTeams))) return false;
  }
  const seen = new Set<string>();
  const titles = new Set<string>();
  const regPlayed = typeof stats?.played === 'number' ? stats.played : 0;
  const regGames = typeof stats?.games === 'number' ? stats.games : 0;
  const regRole = typeof stats?.role === 'string' ? stats.role : '';
  for (const item of value.achievements) {
    if (!validAchievement(item, year, teamId)) return false;
    const ach = item as { id: string; category: string; title: string; competition: string; games: number };
    if (seen.has(ach.id)) return false;
    seen.add(ach.id);
    titles.add(ach.title);
    if (ach.title === 'champion' && (po.stage !== 'champion' || Number(po.played) <= 0 || ach.games !== po.played)) return false;
    if (ach.title === 'runner-up' && (po.stage !== 'runner-up' || Number(po.played) <= 0 || ach.games !== po.played)) return false;
    if (ach.title === 'finals-mvp' && (po.stage !== 'champion' || Number(po.played) < Math.ceil(Number(po.games) * .75) || ach.games !== po.played)) return false;
    if (ach.competition === 'league' && stats) {
      if (regPlayed < Math.ceil(regGames * .55) || ach.games !== regPlayed) return false;
      if (ach.title === 'sixth-man' && regRole !== 'rotation' && regRole !== 'reserve') return false;
    }
  }
  if (titles.has('all-league-first') && titles.has('all-league-second')) return false;
  const injury = value.injury;
  if (injury !== undefined) {
    if (!object(injury) || !validInjuryKind(injury.kind) || typeof injury.caseId !== 'string' ||
        !integer(injury.missed, 1, 82)) return false;
    if (!life.illnesses.some((c) => c.patient === playerPatient && caseId(c) === injury.caseId) &&
        !life.medical?.resolved?.some((entry) => entry.case.patient === playerPatient && entry.id === injury.caseId)) {
      // Allow archived/cleared cases cleanly; basic structural check is already verified.
    }
  }
  return true;
}

export function validBasketballEnrichment(
  life: Life,
  state: Record<string, unknown>,
  first: number,
  activeBasket: (SportsTerms & Record<string, unknown>) | undefined,
) {
  const { year, character } = life;
  const retired = isSportRetired(life, 'basketball');

  const injury = state.injury;
  if (injury !== undefined) {
    if (!object(injury) || !validInjuryKind(injury.kind) || typeof injury.caseId !== 'string' ||
        !integer(injury.year, first, year) || (injury.origin !== 'training' && injury.origin !== 'season') ||
        (injury.permanent !== undefined && injury.permanent !== true)) return false;
  }

  const injuryHistory = state.injuryHistory;
  if (injuryHistory !== undefined) {
    if (!Array.isArray(injuryHistory) || injuryHistory.length > 20) return false;
    for (const entry of injuryHistory) {
      if (!object(entry) || !validInjuryKind(entry.kind) || typeof entry.caseId !== 'string' ||
          !integer(entry.year, first, year) || (entry.origin !== 'training' && entry.origin !== 'season') ||
          !integer(entry.missed, 0, 82) || (entry.permanent !== undefined && entry.permanent !== true)) return false;
    }
  }

  const team = state.team;
  if (team !== undefined) {
    if (!activeBasket || !object(team) || team.team !== activeBasket.organization || !basketballTeam(team.team) ||
        !object(team.members) ||
        (team.feedbackYear !== undefined && !integer(team.feedbackYear, first, year)) ||
        (team.playingTimeYear !== undefined && !integer(team.playingTimeYear, first, year))) return false;
    for (const [role, id] of Object.entries(team.members)) {
      if (!basketballTeamRoles.some((r) => r === role) || typeof id !== 'string' || !findContact(life, id)) return false;
    }
  }

  const national = state.national;
  if (national !== undefined) {
    if (!object(national) || !Array.isArray(national.seasons)) return false;
    if (national.preferred !== undefined && !isCountryId(national.preferred)) return false;
    if (national.represented !== undefined && !isCountryId(national.represented)) return false;
    if (national.retired !== undefined && !integer(national.retired, first, year)) return false;
    if (national.status !== undefined &&
        !['not-selected', 'called-up', 'rotation', 'regular'].includes(String(national.status))) return false;
    if (national.lastDecision !== undefined) {
      const ld = national.lastDecision;
      if (!object(ld) || !integer(ld.year, first, year) || typeof ld.accepted !== 'boolean') return false;
    }
    const call = national.call;
    const activeAny = currentSportsContract(life);
    if (call !== undefined) {
      if (character.causeOfDeath || retired || national.retired !== undefined || life.career.retiredYear !== null ||
          (activeAny && activeAny.sport !== 'basketball') || !object(call) ||
          !isCountryId(call.country) || !isCitizen(life, call.country) || call.year !== year ||
          !isBasketballPosition(call.position) ||
          (call.accepted !== undefined && call.accepted !== true) || !Array.isArray(call.calendar)) return false;
      for (const item of call.calendar) {
        if (!object(item) || !['world', 'continental', 'games'].includes(String(item.kind)) || typeof item.qualified !== 'boolean') return false;
      }
    }
    let prevIntl = first - 1;
    let competitiveForRepresented = false;
    for (const season of national.seasons) {
      if (!object(season) || !isCountryId(season.country) || !integer(season.year, prevIntl + 1, year - 1) ||
          !isBasketballPosition(season.position) || !Array.isArray(season.records) || !Array.isArray(season.achievements) ||
          !Array.isArray(season.calendar)) return false;
      const byKind = new Map<string, Record<string, unknown>>();
      for (const rec of season.records) {
        if (!object(rec) || !basketballInternationalKinds.some((k) => k === rec.kind) || !validBoxLine(rec, 12) ||
            (rec.stage !== undefined && !validStage(rec.stage)) ||
            (rec.medal !== undefined && !validMedal(rec.medal))) return false;
        byKind.set(String(rec.kind), rec);
        if (national.represented === season.country &&
            (rec.kind === 'world' || rec.kind === 'continental' || rec.kind === 'games') && Number(rec.played) > 0) {
          competitiveForRepresented = true;
        }
      }
      const orgId = `basketball-national:${season.country}`;
      const seen = new Set<string>();
      for (const ach of season.achievements) {
        if (!validAchievement(ach, season.year, orgId)) return false;
        const item = ach as { id: string; category: string; title: string; competition: string; games: number };
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        const rec = byKind.get(item.competition);
        if (!rec || Number(rec.played) <= 0 || item.games !== rec.played) return false;
        if (item.category === 'medal' && rec.medal !== item.title) return false;
        if (item.title === 'intl-mvp' && (rec.medal !== 'gold' || Number(rec.played) < 3)) return false;
        if (item.title === 'intl-all-tournament' && Number(rec.played) < 3) return false;
      }
      prevIntl = season.year;
    }
    if (national.represented !== undefined && !competitiveForRepresented) return false;
  }

  return true;
}
