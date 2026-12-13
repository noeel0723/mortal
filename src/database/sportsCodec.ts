import { professionalSports, sportsOrganization } from '../data/professionalSports.ts';
import { sportsAvailability, sportsEndReasons, sportsTrainingLimit } from '../engine/sportsTypes.ts';
import type { Life } from '../engine/types.ts';
import type { SportsTerms } from '../engine/sportsTypes.ts';

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

function validTerms(value: unknown, first: number, year: number): value is SportsTerms & Record<string, unknown> {
  if (!object(value) || value.sport !== 'football' || typeof value.organization !== 'string') return false;
  const club = sportsOrganization(value.organization);
  return club?.sport === value.sport && integer(value.start, first, year) &&
    integer(value.end, value.start + 1, value.start + professionalSports[value.sport].contract.years) &&
    integer(value.salary, 1, Number.MAX_SAFE_INTEGER);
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
  return true;
}
