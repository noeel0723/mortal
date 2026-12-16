import { nationalBasketballTeam } from '../data/basketballCompetitions.ts';
import { basketballPositions, basketballTeamPositionNeed } from '../data/basketballWorld.ts';
import { isCountryId } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { basketballPlayerProfile, basketballPrime } from './basketballCareer.ts';
import {
  basketballTournamentCalendar, projectBasketballInternationalSeason, summarizeBasketballAchievements,
} from './basketballCompetitions.ts';
import type {
  BasketballEnrichmentAction, BasketballInternationalSeason, BasketballNationalCareer,
} from './basketballEnrichmentTypes.ts';
import { basketballInjuryTrainingIssue } from './basketballInjury.ts';
import { recordNotice } from './eventNotices.ts';
import { clamp, record } from './journal.ts';
import { activeCaseIssue } from './justice.ts';
import { medicalMobilityIssue, onMedicalLeave } from './medicalFunction.ts';
import { activePrison } from './prisonState.ts';
import { activeCitizenships, currentResidency, isCitizen } from './residency.ts';
import { skillRandom } from './skills.ts';
import { currentSportContract, currentSportsContract, isSportRetired } from './sportsTypes.ts';
import type { Life } from './types.ts';

type NationalAction = Extract<
  BasketballEnrichmentAction,
  { type: 'basketball-national-choice' | 'basketball-call-up' | 'basketball-international-retire' }
>;

const getNational = (life: Life): BasketballNationalCareer => {
  const career = life.sports ??= { contracts: [], seasons: [] };
  const state = career.basketball ??= {};
  return state.national ??= { seasons: [] };
};

export const hasBasketballCompetitiveAppearance = (season: BasketballInternationalSeason) =>
  season.records.some((entry) =>
    (entry.kind === 'world' || entry.kind === 'continental' || entry.kind === 'games') && entry.played > 0);

export const eligibleBasketballNationalTeams = (life: Life) =>
  activeCitizenships(life).map(({ country }) => country);

export const nationalBasketballCountry = (life: Life) => {
  const career = life.sports?.basketball?.national;
  const eligible = eligibleBasketballNationalTeams(life);
  return career?.represented ?? (career?.preferred && eligible.includes(career.preferred) ? career.preferred : eligible[0]);
};

export function nationalBasketballIssue(life: Life, country: CountryId) {
  if (!isCitizen(life, country)) return 'You need active citizenship in the team’s country.';
  if (life.character.causeOfDeath || isSportRetired(life, 'basketball') || life.career.retiredYear !== null ||
      life.sports?.basketball?.national?.retired !== undefined) {
    return 'Your international basketball career is closed.';
  }
  const active = currentSportsContract(life);
  if (active && active.sport !== 'basketball') {
    return 'You cannot represent the national basketball team while under another professional sports contract.';
  }
  if (activePrison(life) || life.travel?.active || currentResidency(life).type === 'Expired Residency') {
    return 'You are currently unavailable for international duty.';
  }
  return activeCaseIssue(life) ?? medicalMobilityIssue(life, 12) ?? basketballInjuryTrainingIssue(life) ??
    (onMedicalLeave(life) || life.character.attributes.health < 55 ? 'Recover before accepting international duty.' : null);
}

export function applyBasketballNational(life: Life, action: NationalAction) {
  const career = life.sports;
  if (!career?.contracts.some((c) => c.sport === 'basketball') || life.notices.length || life.pending || career.offer) {
    return 'Finish the current event first.';
  }
  const national = getNational(life);
  if (national.retired !== undefined || isSportRetired(life, 'basketball')) {
    return 'Your international basketball career is closed.';
  }
  if (action.type === 'basketball-national-choice') {
    if (!isCountryId(action.country) || !isCitizen(life, action.country)) {
      return 'Choose a country where you hold active citizenship.';
    }
    if (national.represented) return 'Your senior basketball representation is already committed.';
    if (national.call || national.preferred === action.country) return 'Your selection cannot be changed right now.';
    national.preferred = action.country;
    record(life, 'career', `I made ${nationalBasketballTeam(action.country).name} my preferred national basketball team.`);
    return null;
  }
  if (action.type === 'basketball-international-retire') {
    if (!national.represented && !national.seasons.length && !national.call && !national.lastDecision) {
      return 'You need an international selection record first.';
    }
    national.retired = life.year;
    national.status = 'not-selected';
    delete national.call;
    recordNotice(life, 'career', 'International retirement',
      'I retired from international basketball. My professional club career could continue.');
    return null;
  }
  const call = national.call;
  if (!call || call.accepted || call.year !== life.year || call.year !== action.year || call.country !== action.country) {
    return 'This call-up is no longer available.';
  }
  if (action.accept) {
    const issue = nationalBasketballIssue(life, call.country);
    if (issue) return issue;
    national.call = { ...call, accepted: true };
    recordNotice(life, 'career', 'International duty accepted',
      `I accepted ${nationalBasketballTeam(call.country).name}’s invitation to join the senior basketball squad.`);
  } else {
    delete national.call;
    national.status = 'not-selected';
    recordNotice(life, 'career', 'International duty declined',
      `I turned down a national basketball call-up from ${nationalBasketballTeam(call.country).name}.`);
  }
  national.lastDecision = { year: life.year, accepted: action.accept };
  return null;
}

export function settleNationalBasketball(life: Life, result?: BasketballInternationalSeason) {
  const national = life.sports?.basketball?.national;
  const call = national?.call;
  if (!national || !call || call.year !== life.year - 1) return;
  delete national.call;
  if (!result || national.seasons.at(-1)?.year === result.year) {
    national.status = 'not-selected';
    return;
  }
  const debut = national.seasons.length === 0;
  const competitive = hasBasketballCompetitiveAppearance(result);
  const committedNow = !national.represented && competitive;
  const caps = result.records.reduce((sum, entry) => sum + entry.played, 0);
  const teamName = nationalBasketballTeam(result.country).name;
  if (competitive) national.represented ??= result.country;
  national.seasons = [...national.seasons, result];
  national.status = caps >= 4 ? 'regular' : 'rotation';

  if (debut && committedNow) {
    recordNotice(life, 'career', 'International debut',
      `I made my senior competitive basketball debut for ${teamName} at age ${result.year - life.character.birthYear}, permanently committing my national basketball representation.`);
  } else if (debut) {
    recordNotice(life, 'career', 'International debut',
      `I made my senior international basketball debut for ${teamName} during international windows at age ${result.year - life.character.birthYear}.`);
  } else if (committedNow) {
    recordNotice(life, 'career', 'International representation committed',
      `My competitive tournament appearance for ${teamName} permanently committed my senior national basketball representation.`);
  } else {
    record(life, 'career', `I made ${caps} senior international basketball ${caps === 1 ? 'appearance' : 'appearances'} for ${teamName} this season.`);
  }
}

export function reviewBasketballNationalSelection(life: Life) {
  const career = life.sports;
  const state = career?.basketball;
  const source = career?.contracts.findLast((c) => c.sport === 'basketball');
  const season = career?.seasons.findLast((s) => s.basketball);
  const country = nationalBasketballCountry(life);
  const pendingCall = state?.national?.call;

  if (pendingCall && pendingCall.year < life.year) {
    const activeOther = currentSportsContract(life) && !currentSportContract(life, 'basketball');
    const standalone = pendingCall.accepted && pendingCall.year === life.year - 1 && source &&
      !activeOther && !isSportRetired(life, 'basketball') && state?.national?.retired === undefined &&
      life.career.retiredYear === null && !nationalBasketballIssue(life, pendingCall.country)
      ? projectBasketballInternationalSeason(life, pendingCall.year, basketballPlayerProfile(life, source).overall, .55)
      : undefined;
    settleNationalBasketball(life, standalone);
    if (standalone?.achievements.length) {
      summarizeBasketballAchievements(life, [{ entries: standalone.achievements, country: standalone.country }]);
    }
  }

  if (state?.national?.call && !isCitizen(life, state.national.call.country)) {
    delete state.national.call;
    state.national.status = 'not-selected';
  }
  if (!country && state?.national && state.national.status !== 'not-selected') {
    state.national.status = 'not-selected';
  }

  if (!career || !state || !source || !country || state.national?.call || state.national?.retired !== undefined ||
      isSportRetired(life, 'basketball') || life.career.retiredYear !== null ||
      (currentSportsContract(life) && !currentSportContract(life, 'basketball'))) {
    return;
  }

  const active = currentSportContract(life, 'basketball');
  const recentlyExpired = source.ended?.reason === 'expired' && source.ended.year === life.year;
  const nation = nationalBasketballTeam(country);
  if (!active && !recentlyExpired) {
    const national = state.national;
    if (national && national.status !== 'not-selected') {
      if (national.status === 'regular' || national.status === 'rotation') {
        recordNotice(life, 'career', 'National selection changed',
          `Without an active professional contract, I was left out of ${nation.name}’s next basketball squad.`);
      }
      national.status = 'not-selected';
    }
    return;
  }

  const stats = season?.year === life.year - 1 ? season.basketball : undefined;
  const { to } = basketballPrime(life);
  const experience = state.national?.seasons.reduce((total, row) =>
    total + row.records.reduce((caps, entry) => caps + entry.played, 0), 0) ?? 0;
  const player = basketballPlayerProfile(life, source);
  const ppg = stats && stats.played > 0 ? stats.points / stats.played : 0;
  const fit = basketballTeamPositionNeed(nation.id, life.year) === player.position ? 3 :
    basketballPositions[basketballTeamPositionNeed(nation.id, life.year)].group === basketballPositions[player.position].group ? 1 : 0;
  const score = player.overall * .44 + player.reputation * .22 + (stats?.rating ?? 0) * .22 +
    (stats ? stats.played / Math.max(1, stats.games) * 9 : 0) + Math.min(4, ppg * .18) + Math.min(5, experience * .2) + fit -
    Math.max(0, life.character.age - to) * 1.1 -
    (state.national?.lastDecision?.year === life.year - 1 && !state.national.lastDecision.accepted ? 5 : 0);

  const random = skillRandom(life.seed, `basketball-national:${country}:${life.year}`);
  const selected = stats && stats.played >= 6 && !nationalBasketballIssue(life, country) &&
    clamp(score) + random.integer(-8, 8) >= nation.difficulty;

  if (selected) {
    const national = getNational(life);
    const calendar = basketballTournamentCalendar(life, country, life.year);
    const continuing = Boolean(national.represented) && national.status === 'regular' &&
      national.lastDecision?.accepted && !calendar.some(({ qualified }) => qualified);
    national.call = { country, year: life.year, position: player.position, calendar, ...(continuing && { accepted: true }) };
    if (continuing) national.lastDecision = { year: life.year, accepted: true };
    if (national.status !== 'regular' && national.status !== 'rotation') national.status = 'called-up';
    return;
  }

  const national = state.national;
  if (national && national.status !== 'not-selected') {
    if (national.status === 'regular' || national.status === 'rotation') {
      recordNotice(life, 'career', 'National selection changed', `I was left out of ${nation.name}’s next senior basketball squad.`);
    }
    national.status = 'not-selected';
  }
}
