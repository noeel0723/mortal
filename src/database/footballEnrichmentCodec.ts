import { competitionKinds, competitionStages, footballAwards, footballInjuries, footballRegions, nationalFootballTeam, worldChampionship } from '../data/footballCompetitions.ts';
import { footballClub, isFootballPosition } from '../data/footballWorld.ts';
import { isCountryId } from '../data/geography.ts';
import { clubTeamRoles, footballAchievementId } from '../engine/footballEnrichmentTypes.ts';
import { caseId, playerPatient } from '../engine/healthTypes.ts';
import { citizenships } from '../engine/residency.ts';
import { findContact } from '../engine/school.ts';
import { currentSportContract, isSportRetired } from '../engine/sportsTypes.ts';
import type { Life } from '../engine/types.ts';

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const injuryKind = (value: unknown): value is keyof typeof footballInjuries => typeof value === 'string' && Object.hasOwn(footballInjuries, value);
const seniorStatuses = ['not-selected', 'called-up', 'rotation', 'regular'];

function reference(life: Life, value: unknown, kind: keyof typeof footballInjuries) {
  if (typeof value !== 'string' || !/^medical-[1-9]\d*$/.test(value) ||
      !integer(Number(value.slice(8)), 1, life.medical?.nextCase ?? 0)) return false;
  const condition = life.illnesses.find((item) => caseId(item) === value) ?? life.medical?.resolved?.find((item) => item.id === value)?.case;
  return !condition || (condition.patient === playerPatient && condition.illness === footballInjuries[kind].illness);
}

function readRecords(value: unknown, position: unknown, allowed: readonly string[], available: boolean) {
  if (!Array.isArray(value) || value.length > allowed.length || !isFootballPosition(position)) return;
  const records = new Map<string, { appearances: number; stage: unknown }>();
  for (const record of value) {
    if (!object(record) || typeof record.kind !== 'string' || !allowed.includes(record.kind) || records.has(record.kind) ||
        !competitionKinds.some((kind) => kind === record.kind) || !integer(record.fixtures, 1, 12) ||
        !integer(record.appearances, 0, available ? record.fixtures : 0) ||
        !integer(record.starts, 0, record.appearances) || !integer(record.minutes, record.appearances, record.appearances * 90) ||
        !integer(record.cleanSheets, 0, record.appearances) ||
        (record.appearances ? !integer(record.rating, 40, 95) : record.rating !== undefined) ||
        (record.kind === 'fixtures' ? record.stage !== undefined : !competitionStages.some((stage) => stage === record.stage))) return;
    if (position === 'GK' ? record.goals !== undefined || record.assists !== undefined ||
      !integer(record.saves, 0, record.appearances * 12) || !integer(record.conceded, record.appearances - record.cleanSheets, record.appearances * 8) :
      record.saves !== undefined || record.conceded !== undefined ||
      !integer(record.goals, 0, record.appearances * 2) || !integer(record.assists, 0, record.appearances * 2)) return;
    records.set(record.kind, { appearances: record.appearances, stage: record.stage });
  }
  return records;
}

function achievements(value: unknown, organization: string, year: number, records: ReturnType<typeof readRecords>) {
  if (!records || !Array.isArray(value) || value.length > 14) return false;
  const ids = new Set<string>();
  for (const item of value) {
    if (!object(item) || item.organization !== organization || item.year !== year || typeof item.competition !== 'string' ||
        typeof item.id !== 'string' || typeof item.title !== 'string' || ids.has(item.id)) return false;
    const result = records.get(item.competition);
    if (!result || result.appearances <= 0 || item.appearances !== result.appearances ||
        item.id !== `football:${year}:${organization}:${item.competition}:${item.title}`) return false;
    if (item.title === 'champion' ? item.category !== 'trophy' || result.stage !== 'champion' :
      item.category !== 'award' || !Object.hasOwn(footballAwards, item.title) ||
      (item.competition === 'league' ? item.title.startsWith('tournament-') : !item.title.startsWith('tournament-'))) return false;
    ids.add(item.id);
  }
  return true;
}

export function validFootballClubCompetitions(life: Life, value: unknown, year: number, organization: string, summary: unknown, availability: unknown) {
  if (value === undefined) return true;
  if (!object(value) || !object(summary) || !integer(summary.fixtures, 1, 46) ||
      !integer(summary.appearances, 0, summary.fixtures) || !object(value.qualification)) return false;
  const { tier, basis } = value.qualification;
  if (basis !== 'recorded' && basis !== 'seeded' && basis !== 'ineligible') return false;
  if (tier !== undefined && ((tier !== 'primary' && tier !== 'secondary') || basis === 'ineligible')) return false;
  const records = readRecords(value.entries, summary.position, ['cup', 'primary', 'secondary'], availability === 'available');
  if (!records || !records.has('cup') || records.size !== (tier ? 2 : 1) || (tier && !records.has(tier))) return false;
  if (value.injury !== undefined) {
    const injury = value.injury;
    if (!object(injury) || !injuryKind(injury.kind) || !reference(life, injury.caseId, injury.kind) ||
        !integer(injury.missed, 1, summary.fixtures) || summary.appearances > summary.fixtures - injury.missed ||
        availability !== 'available') return false;
  }
  records.set('league', { appearances: summary.appearances, stage: summary.finish === 1 ? 'champion' : undefined });
  if (!achievements(value.achievements, organization, year, records)) return false;
  return summary.finish !== 1 || summary.appearances === 0 ||
    (value.achievements as { id: string }[]).some(({ id }) => id === footballAchievementId(year, organization, 'league', 'champion'));
}

function calendar(value: unknown, country: Parameters<typeof nationalFootballTeam>[0], year: number) {
  if (!Array.isArray(value) || value.length > 2) return;
  const calendar = new Set<string>();
  for (const item of value) {
    if (!object(item) || (item.kind !== 'world' && item.kind !== 'continental') || typeof item.qualified !== 'boolean' || calendar.has(item.kind)) return;
    const cycle = item.kind === 'world' ? worldChampionship : footballRegions[nationalFootballTeam(country).region];
    if ((year - cycle.offset) % cycle.cycle !== 0) return;
    calendar.add(item.kind);
  }
  return value;
}

function validNational(life: Life, value: unknown) {
  if (value === undefined) return true;
  if (!object(value) || !Array.isArray(value.seasons) ||
      (value.preferred !== undefined && !isCountryId(value.preferred)) ||
      (value.represented !== undefined && !isCountryId(value.represented)) ||
      (value.status !== undefined && (typeof value.status !== 'string' || !seniorStatuses.includes(value.status)))) return false;
  const initial = life.sports?.contracts[0]?.start;
  if (initial === undefined) return false;
  const wasCitizen = (country: unknown, year: number) => citizenships(life).some((entry) =>
    entry.country === country && entry.year <= year && (entry.releasedYear === undefined || year <= entry.releasedYear));
  let previous = initial - 1;
  let committedCountry: string | undefined;
  for (const season of value.seasons) {
    if (!object(season) || !isCountryId(season.country) || !integer(season.year, previous + 1, life.year - 1) ||
        !wasCitizen(season.country, season.year) ||
        (committedCountry !== undefined && season.country !== committedCountry)) return false;
    const plan = calendar(season.calendar, season.country, season.year);
    if (!plan) return false;
    const qualified = plan.filter((item) => item.qualified).map((item) => item.kind);
    const records = readRecords(season.records, season.position, ['fixtures', ...qualified], true);
    if (!records || !records.has('fixtures') || records.size !== 1 + qualified.length ||
      ![...records.values()].some(({ appearances }) => appearances > 0) ||
      !achievements(season.achievements, nationalFootballTeam(season.country).id, season.year, records)) return false;
    if (committedCountry === undefined && [...records.entries()].some(([kind, entry]) =>
      (kind === 'world' || kind === 'continental') && entry.appearances > 0)) {
      committedCountry = season.country;
    }
    previous = season.year;
  }
  if (value.seasons.length === 0) {
    if (value.represented !== undefined) return false;
  } else if (committedCountry !== undefined) {
    if (value.represented !== committedCountry) return false;
  } else if (value.represented !== undefined && !value.seasons.every((season) => object(season) && season.country === value.represented)) {
    // Allow legacy Phase 4 saves where friendly-only seasons committed representation, provided all seasons match.
    return false;
  }
  if (value.retired !== undefined && (!integer(value.retired, Math.max(initial, previous + 1), life.year) || value.call !== undefined)) return false;
  const decision = value.lastDecision;
  if (decision !== undefined && (!object(decision) || !integer(decision.year, initial, life.year) || typeof decision.accepted !== 'boolean')) return false;
  const call = value.call;
  return call === undefined || (object(call) && !life.character.causeOfDeath && !isSportRetired(life, 'football') && isCountryId(call.country) &&
    (value.represented === undefined || call.country === value.represented) && call.year === life.year && wasCitizen(call.country, life.year) &&
    isFootballPosition(call.position) && (call.accepted === undefined || call.accepted === true) &&
    (call.accepted !== true || (object(decision) && decision.accepted === true && decision.year === life.year)) &&
    calendar(call.calendar, call.country, life.year) !== undefined);
}

export function validFootballEnrichment(life: Life, state: Record<string, unknown>) {
  if (!validNational(life, state.national)) return false;
  const injury = state.injury;
  if (injury !== undefined && (!object(injury) || !injuryKind(injury.kind) || !reference(life, injury.caseId, injury.kind) ||
      !integer(injury.year, life.sports?.contracts[0]?.start ?? life.year, life.year) ||
      (injury.origin !== 'training' && injury.origin !== 'season') ||
      (injury.permanent !== undefined && (injury.permanent !== true || footballInjuries[injury.kind].severity !== 'major')))) return false;
  const team = state.team;
  if (team === undefined) return true;
  const activeFootball = currentSportContract(life, 'football');
  if (!object(team) || typeof team.club !== 'string' || team.club !== activeFootball?.organization ||
      !footballClub(team.club) || !object(team.members) ||
      (team.discussionYear !== undefined && !integer(team.discussionYear, activeFootball.start, life.year))) return false;
  const safeClub = team.club.replace(/[^a-z0-9-]+/gi, '-');
  return Object.entries(team.members).every(([role, id]) => clubTeamRoles.some((item) => item === role) &&
    typeof id === 'string' &&
    (id.startsWith(`npc-football-${safeClub}-${role}`) || id.startsWith(`npc-football-${team.club}-${role}`)) &&
    !!findContact(life, id));
}
