import { professionalSports, sportsOrganization } from '../data/professionalSports.ts';
import { footballClub, isFootballPosition } from '../data/footballWorld.ts';
import { academyEndReasons, academyEvaluations, footballInterestLevels, sportsAvailability, sportsEndReasons, sportsTrainingLimit } from '../engine/sportsTypes.ts';
import type { Life } from '../engine/types.ts';
import type { SportsTerms } from '../engine/sportsTypes.ts';

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

function validTerms(value: unknown, first: number, year: number): value is SportsTerms & Record<string, unknown> {
  if (!object(value) || value.sport !== 'football' || typeof value.organization !== 'string') return false;
  const club = sportsOrganization(value.organization);
  const { contract } = professionalSports[value.sport];
  return club?.sport === value.sport && integer(value.start, first, year) &&
    integer(value.end, value.start + contract.minYears, value.start + contract.maxYears) &&
    (value.position === undefined || isFootballPosition(value.position)) &&
    integer(value.salary, 1, Number.MAX_SAFE_INTEGER);
}

function validAcademyClub(value: unknown) {
  return typeof value === 'string' ? footballClub(value) : undefined;
}

function validFootballDevelopment(life: Life, value: unknown, hasContract: boolean, hasOffer: boolean, retired: boolean) {
  if (value === undefined) return true;
  if (!object(value) || (value.position !== undefined && !isFootballPosition(value.position))) return false;
  const { year, character } = life;
  const { academy, scouting } = professionalSports.football;
  const first = character.birthYear + academy.minAge;
  const last = character.birthYear + academy.maxAge;
  const trial = value.lastAcademyTrial;
  if (trial !== undefined && (!object(trial) || !validAcademyClub(trial.club) || !integer(trial.year, first, Math.min(last, year)))) return false;
  let previousEnd = first;
  if (value.academyHistory !== undefined) {
    if (!Array.isArray(value.academyHistory) || value.academyHistory.length > academy.historyLimit) return false;
    for (const entry of value.academyHistory) {
      if (!object(entry) || !validAcademyClub(entry.club) || !integer(entry.joined, previousEnd, Math.min(last, year)) ||
          !integer(entry.ended, entry.joined, Math.min(last + 1, year)) || !integer(entry.rating, 0, 100) ||
          !academyEndReasons.some((reason) => reason === entry.reason) ||
          (entry.reason === 'graduated' && entry.ended !== last + 1) ||
          (entry.reason === 'died' && (!character.causeOfDeath || entry.ended !== year))) return false;
      previousEnd = entry.ended;
    }
  }
  const membership = value.academy;
  const offer = value.academyOffer;
  if ((membership !== undefined || offer !== undefined) && (year < first || year > last || character.causeOfDeath ||
      hasContract || hasOffer || retired || life.career.retiredYear !== null)) return false;
  if (offer !== undefined && (membership !== undefined || !object(offer) || offer.year !== year ||
      !object(trial) || trial.year !== year || offer.club !== trial.club ||
      validAcademyClub(offer.club)?.city !== character.city || !integer(offer.rating, 0, 100))) return false;
  if (membership !== undefined) {
    if (!object(membership) || validAcademyClub(membership.club)?.city !== character.city ||
        !integer(membership.joined, previousEnd, Math.min(last, year)) || !integer(membership.rating, 0, 100)) return false;
    const { training, evaluation } = membership;
    if (training !== undefined && (!object(training) || training.year !== year ||
        !integer(training.sessions, 1, Math.min(academy.trainingLimit, life.skills.annual.sessions.football ?? 0)))) return false;
    if (evaluation !== undefined && (!object(evaluation) || evaluation.year !== year || year === membership.joined ||
        !academyEvaluations.some((result) => result === evaluation.result) ||
        evaluation.warnings !== (evaluation.result === 'at-risk' ? 1 : 0))) return false;
  }
  const report = value.scouting;
  if (report !== undefined) {
    if (!object(report) || report.year !== year || report.city !== character.city || character.age < scouting.minAge ||
        character.causeOfDeath || hasContract || retired || (report.position !== undefined && !isFootballPosition(report.position)) ||
        !Array.isArray(report.interests) || report.interests.length > scouting.maxInterests) return false;
    const seen = new Set<string>();
    for (const interest of report.interests) {
      if (!object(interest) || typeof interest.club !== 'string' || seen.has(interest.club) ||
          validAcademyClub(interest.club)?.city !== report.city ||
          !footballInterestLevels.some((level) => level === interest.level) ||
          (interest.level === 'invited' && character.age < professionalSports.football.entryAge)) return false;
      seen.add(interest.club);
    }
  }
  return true;
}

export function validateSportsCareer(life: Life) {
  const state: unknown = life.sports;
  if (state === undefined) return true;
  if (!object(state) || !Array.isArray(state.contracts) || !Array.isArray(state.seasons)) return false;
  const { year, character } = life;
  const first = character.birthYear + professionalSports.football.entryAge;
  if (state.lastTrial !== undefined && !integer(state.lastTrial, first, year)) return false;
  const contracts = new Map<number, SportsTerms & Record<string, unknown>>();
  let previousEnd = first;
  let active: (SportsTerms & Record<string, unknown>) | undefined;
  for (const value of state.contracts) {
    if (!validTerms(value, first, year) || value.start < previousEnd || contracts.has(value.start) ||
        !integer(value.performance, 0, 100) || active) return false;
    const ended = value.ended;
    if (ended === undefined) {
      if (character.causeOfDeath || value.end <= year || life.career.current || life.academic.enrollment ||
        life.career.retiredYear !== null || sportsOrganization(value.organization)?.city !== character.city) return false;
      active = value;
    } else {
      if (!object(ended) || !integer(ended.year, value.start, Math.min(year, value.end)) ||
          !sportsEndReasons.some((reason) => reason === ended.reason) ||
          (ended.reason === 'expired' && ended.year !== value.end) ||
          (ended.reason === 'died' && (!character.causeOfDeath || ended.year !== year))) return false;
      previousEnd = ended.year;
    }
    contracts.set(value.start, value);
  }
  const seasonsByContract = new Map<number, number>();
  let previousSeason = first - 1;
  for (const season of state.seasons) {
    if (!object(season) || !integer(season.year, previousSeason + 1, year - 1) || !integer(season.contractStart, first, season.year) ||
        !integer(season.performance, 0, 100) || !integer(season.sessions, 0, sportsTrainingLimit) ||
        !sportsAvailability.some((status) => status === season.availability)) return false;
    const contract = contracts.get(season.contractStart);
    if (!contract || season.year >= contract.end || (object(contract.ended) && season.year >= Number(contract.ended.year))) return false;
    const expected = contract.start + (seasonsByContract.get(contract.start) ?? 0);
    const maxPay = season.availability === 'unavailable' ? 0 : season.availability === 'medical' ? Math.round(contract.salary / 2) : contract.salary;
    if (season.year !== expected || !integer(season.earnings, 0, maxPay)) return false;
    if (season.earnings > 0) {
      if (!integer(season.receipt, 0, life.transactions.length - 1)) return false;
      const receipt = life.transactions[season.receipt];
      if (receipt?.year !== season.year + 1 || receipt.category !== 'salary' || receipt.amount !== season.earnings ||
          receipt.incomeSources?.[0]?.country !== sportsOrganization(contract.organization)?.country) return false;
    } else if (season.receipt !== undefined) return false;
    seasonsByContract.set(contract.start, season.year - contract.start + 1);
    previousSeason = season.year;
  }
  for (const contract of contracts.values()) {
    const last = object(contract.ended) ? Number(contract.ended.year) : year;
    if ((seasonsByContract.get(contract.start) ?? 0) !== last - contract.start) return false;
  }
  const latest = state.contracts.at(-1);
  if (state.training !== undefined && (!active || !object(state.training) ||
      state.training.year !== year || !integer(state.training.sessions, 1, sportsTrainingLimit))) return false;
  if (state.retired !== undefined && (active || state.offer !== undefined || !object(state.retired) ||
      state.retired.sport !== latest?.sport || state.retired.year !== latest?.ended?.year ||
      latest?.ended?.reason !== 'retired')) return false;
  if (latest?.ended?.reason === 'retired' && state.retired === undefined) return false;
  if (state.offer !== undefined) {
    const offer = state.offer;
    if (active || character.causeOfDeath || !validTerms(offer, first, year) || offer.start !== year ||
        !integer(offer.performance, 0, 100) || typeof offer.renewal !== 'boolean' ||
        sportsOrganization(offer.organization)?.city !== character.city) return false;
    if (offer.renewal ? latest?.ended?.reason !== 'expired' || latest.ended.year !== year || latest.organization !== offer.organization :
      state.lastTrial !== year) return false;
  }
  return validFootballDevelopment(life, state.football, !!active, state.offer !== undefined, state.retired !== undefined);
}
