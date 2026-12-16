import { nationalFootballTeam } from '../data/footballCompetitions.ts';
import { clubPositionNeed, footballPositions } from '../data/footballWorld.ts';
import { isCountryId } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { record, clamp } from './journal.ts';
import { recordNotice } from './eventNotices.ts';
import { activeCaseIssue } from './justice.ts';
import { medicalMobilityIssue, onMedicalLeave } from './medicalFunction.ts';
import { activePrison } from './prisonState.ts';
import { activeCitizenships, currentResidency, isCitizen } from './residency.ts';
import { skillRandom } from './skills.ts';
import { footballInjuryTrainingIssue } from './footballInjury.ts';
import { footballPlayerProfile, footballPrime } from './footballPerformance.ts';
import { projectInternationalSeason, summarizeFootballAchievements, tournamentCalendar } from './footballCompetitions.ts';
import { currentSportContract, currentSportsContract, isSportRetired } from './sportsTypes.ts';
import type { FootballEnrichmentAction, InternationalSeason, NationalCareer } from './footballEnrichmentTypes.ts';
import type { Life } from './types.ts';

type NationalAction = Extract<FootballEnrichmentAction, { type: 'football-national-choice' | 'football-call-up' | 'football-international-retire' }>;
const getNational = (life: Life): NationalCareer => life.sports!.national ??= { seasons: [] };
export const hasCompetitiveAppearance = (season: InternationalSeason) =>
  season.records.some((entry) => (entry.kind === 'world' || entry.kind === 'continental') && entry.appearances > 0);
export const eligibleNationalTeams = (life: Life) => activeCitizenships(life).map(({ country }) => country);
export const nationalFootballCountry = (life: Life) => {
  const career = life.sports?.national;
  const eligible = eligibleNationalTeams(life);
  return career?.represented ?? (career?.preferred && eligible.includes(career.preferred) ? career.preferred : eligible[0]);
};
export function nationalFootballIssue(life: Life, country: CountryId) {
  if (!isCitizen(life, country)) return 'You need active citizenship in the team’s country.';
  if (life.character.causeOfDeath || isSportRetired(life, 'football') || life.sports?.national?.retired !== undefined) return 'Your international career is closed.';
  if (activePrison(life) || life.travel?.active || currentResidency(life).type === 'Expired Residency') return 'You are currently unavailable for international duty.';
  return activeCaseIssue(life) ?? medicalMobilityIssue(life, 12) ?? footballInjuryTrainingIssue(life) ??
    (onMedicalLeave(life) || life.character.attributes.health < 55 ? 'Recover before accepting international duty.' : null);
}

export function applyFootballNational(life: Life, action: NationalAction) {
  const career = life.sports;
  if (!career?.contracts.some((c) => c.sport === 'football') || life.notices.length || life.pending || career.offer) return 'Finish the current event first.';
  const national = getNational(life);
  if (national.retired !== undefined || isSportRetired(life, 'football')) return 'Your international career is closed.';
  if (action.type === 'football-national-choice') {
    if (!isCountryId(action.country) || !isCitizen(life, action.country)) return 'Choose a country where you hold active citizenship.';
    if (national.represented) return 'Your senior representation is already committed.';
    if (national.call || national.preferred === action.country) return 'Your selection cannot be changed right now.';
    national.preferred = action.country;
    record(life, 'career', `I made ${nationalFootballTeam(action.country).name} my preferred national team.`);
    return null;
  }
  if (action.type === 'football-international-retire') {
    if (!national.represented && !national.seasons.length && !national.call && !national.lastDecision) {
      return 'You need an international selection record first.';
    }
    national.retired = life.year;
    national.status = 'not-selected';
    delete national.call;
    recordNotice(life, 'career', 'International retirement', 'I retired from international football. My club career could continue.');
    return null;
  }
  const call = national.call;
  if (!call || call.accepted || call.year !== life.year || call.year !== action.year || call.country !== action.country) return 'This call-up is no longer available.';
  if (action.accept) {
    const issue = nationalFootballIssue(life, call.country);
    if (issue) return issue;
    national.call = { ...call, accepted: true };
    recordNotice(life, 'career', 'International duty accepted',
      `I accepted ${nationalFootballTeam(call.country).name}’s invitation to join the senior national team.`);
  } else {
    delete national.call;
    national.status = 'not-selected';
    recordNotice(life, 'career', 'International duty declined', `I turned down a call-up from ${nationalFootballTeam(call.country).name}.`);
  }
  national.lastDecision = { year: life.year, accepted: action.accept };
  return null;
}

export function settleNationalFootball(life: Life, result?: InternationalSeason) {
  const national = life.sports?.national;
  const call = national?.call;
  if (!national || !call || call.year !== life.year - 1) return;
  delete national.call;
  if (!result || national.seasons.at(-1)?.year === result.year) {
    national.status = 'not-selected';
    return;
  }
  const debut = national.seasons.length === 0;
  const competitive = hasCompetitiveAppearance(result);
  const committedNow = !national.represented && competitive;
  const caps = result.records.reduce((sum, entry) => sum + entry.appearances, 0);
  const teamName = nationalFootballTeam(result.country).name;
  if (competitive) national.represented ??= result.country;
  national.seasons = [...national.seasons, result];
  national.status = caps >= 4 ? 'regular' : 'rotation';
  if (debut && committedNow) {
    recordNotice(life, 'career', 'International debut',
      `I made my senior competitive debut for ${teamName} at age ${result.year - life.character.birthYear}, permanently committing my international representation.`);
  } else if (debut) {
    recordNotice(life, 'career', 'International debut',
      `I made my senior international debut for ${teamName} in friendly fixtures at age ${result.year - life.character.birthYear}.`);
  } else if (committedNow) {
    recordNotice(life, 'career', 'International representation committed',
      `My competitive tournament appearance for ${teamName} permanently committed my senior international representation.`);
  } else {
    record(life, 'career', `I made ${caps} senior ${caps === 1 ? 'appearance' : 'appearances'} for ${teamName} this season.`);
  }
}

export function reviewNationalSelection(life: Life) {
  const career = life.sports;
  const source = career?.contracts.findLast((c) => c.sport === 'football');
  const season = career?.seasons.findLast((s) => !s.basketball);
  const country = nationalFootballCountry(life);
  const pendingCall = career?.national?.call;
  if (pendingCall && pendingCall.year < life.year) {
    const standalone = pendingCall.accepted && pendingCall.year === life.year - 1 && source &&
      !nationalFootballIssue(life, pendingCall.country)
      ? projectInternationalSeason(life, pendingCall.year, footballPlayerProfile(life, source).overall, .55)
      : undefined;
    settleNationalFootball(life, standalone);
    if (standalone?.achievements.length) {
      summarizeFootballAchievements(life, [{ entries: standalone.achievements, country: standalone.country }]);
    }
  }
  if (!career || !source || !country || career.national?.call || career.national?.retired !== undefined ||
      isSportRetired(life, 'football') || (currentSportsContract(life) && !currentSportContract(life, 'football'))) return;
  const active = currentSportContract(life, 'football');
  const recentlyExpired = source.ended?.reason === 'expired' && source.ended.year === life.year;
  const nation = nationalFootballTeam(country);
  if (!active && !recentlyExpired) {
    const national = career.national;
    if (national && national.status !== 'not-selected') {
      if (national.status === 'regular' || national.status === 'rotation') {
        recordNotice(life, 'career', 'National selection changed', `Without an active club contract, I was left out of ${nation.name}’s next senior squad.`);
      }
      national.status = 'not-selected';
    }
    return;
  }
  const stats = season?.year === life.year - 1 ? season.football : undefined;
  const { to } = footballPrime(life);
  const experience = career.national?.seasons.reduce((total, row) => total + row.records.reduce((caps, entry) => caps + entry.appearances, 0), 0) ?? 0;
  const player = footballPlayerProfile(life, source);
  const competition = stats?.position === 'GK' ? (stats.saves ?? 0) / 35 : ((stats?.goals ?? 0) + (stats?.assists ?? 0)) / 4;
  const fit = clubPositionNeed(nation.id, life.year) === footballPositions[player.position].group ? 3 : 0;
  const score = player.overall * .44 + player.reputation * .22 + (stats?.rating ?? 0) * .22 +
    (stats ? stats.appearances / stats.fixtures * 10 : 0) + Math.min(4, competition) + Math.min(5, experience * .21) + fit -
    Math.max(0, life.character.age - to) * 1.1 - (career.national?.lastDecision?.year === life.year - 1 &&
      !career.national.lastDecision.accepted ? 5 : 0);
  const random = skillRandom(life.seed, `football-national:${country}:${life.year}`);
  const selected = stats && stats.appearances >= 4 && !nationalFootballIssue(life, country) &&
    clamp(score) + random.integer(-8, 8) >= nation.difficulty;
  if (selected) {
    const national = getNational(life);
    const calendar = tournamentCalendar(life, country, life.year);
    const continuing = Boolean(national.represented) && national.status === 'regular' &&
      national.lastDecision?.accepted && !calendar.some(({ qualified }) => qualified);
    national.call = { country, year: life.year, position: player.position, calendar, ...(continuing && { accepted: true }) };
    if (continuing) national.lastDecision = { year: life.year, accepted: true };
    if (national.status !== 'regular' && national.status !== 'rotation') national.status = 'called-up';
    return;
  }
  const national = career.national;
  if (national && national.status !== 'not-selected') {
    if (national.status === 'regular' || national.status === 'rotation') {
      recordNotice(life, 'career', 'National selection changed', `I was left out of ${nation.name}’s next senior squad.`);
    }
    national.status = 'not-selected';
  }
}
