import { professionalSports, sportsOrganization } from '../data/professionalSports.ts';
import { basketballLeague, basketballTeam, isBasketballPosition } from '../data/basketballWorld.ts';
import { footballClub, isFootballPosition } from '../data/footballWorld.ts';
import { countryOf, isCity } from '../data/geography.ts';
import {
  academyEndReasons, academyEvaluations, basketballAttributes, basketballMarketLimit, basketballOfferId,
  basketballRoles, footballAttributes, footballInterestLevels, footballMarketLimit, footballOfferId,
  isSportRetired, sportsAvailability, sportsEndReasons, sportsTrainingLimit, squadRoles,
} from '../engine/sportsTypes.ts';
import type { Life } from '../engine/types.ts';
import type { SportsTerms } from '../engine/sportsTypes.ts';
import { validFootballClubCompetitions, validFootballEnrichment } from './footballEnrichmentCodec.ts';
import { validBasketballEnrichment, validBasketballSeasonCompetitions } from './basketballEnrichmentCodec.ts';

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

function validTerms(value: unknown, first: number, year: number): value is SportsTerms & Record<string, unknown> {
  if (!object(value) || (value.sport !== 'football' && value.sport !== 'basketball') || typeof value.organization !== 'string') return false;
  const club = sportsOrganization(value.organization);
  const { contract } = professionalSports[value.sport];
  const validPos = value.position === undefined ||
    (value.sport === 'football' ? isFootballPosition(value.position) : isBasketballPosition(value.position));
  return club?.sport === value.sport && integer(value.start, first, year) &&
    integer(value.end, value.start + contract.minYears, value.start + contract.maxYears) &&
    validPos &&
    integer(value.salary, 1, Number.MAX_SAFE_INTEGER);
}

const validRole = (value: unknown) => squadRoles.some((role) => role === value);
const validBasketballRole = (value: unknown) => basketballRoles.some((role) => role === value);
const rating = (value: unknown) => integer(value, 0, 100);

function validBasketballSeason(value: unknown, position: SportsTerms['position'], availability: unknown) {
  if (!object(value) || !isBasketballPosition(value.position) || value.position !== position ||
      !rating(value.overall) || !rating(value.trust) || !rating(value.reputation) ||
      !validBasketballRole(value.role) || !validBasketballRole(value.nextRole) ||
      !integer(value.games, 16, 82) || !integer(value.played, 0, availability === 'available' ? value.games : 0) ||
      !integer(value.started, 0, value.played) ||
      !integer(value.minutes, value.played, value.played * 48) ||
      (value.played > 0 ? !integer(value.rating, 40, 95) : value.rating !== undefined)) return false;
  if (!integer(value.fga, 0, value.played * 45) || !integer(value.fgm, 0, value.fga) ||
      !integer(value.tpa, 0, value.fga) || !integer(value.tpm, 0, Math.min(value.tpa, value.fgm)) ||
      value.fgm - value.tpm > value.fga - value.tpa ||
      !integer(value.fta, 0, value.played * 25) || !integer(value.ftm, 0, value.fta) ||
      !integer(value.rebounds, 0, value.played * 30) || !integer(value.assists, 0, value.played * 25) ||
      !integer(value.steals, 0, value.played * 10) || !integer(value.blocks, 0, value.played * 12) ||
      !integer(value.turnovers, 0, value.played * 15)) return false;
  const hasTeamResult = value.leagueTeams !== undefined || value.teamWins !== undefined ||
    value.teamLosses !== undefined || value.finish !== undefined;
  if (hasTeamResult && (!integer(value.leagueTeams, 6, 30) || !integer(value.teamWins, 0, value.games) ||
      value.teamLosses !== value.games - value.teamWins || !integer(value.finish, 1, value.leagueTeams))) return false;
  return value.points === (value.fgm - value.tpm) * 2 + value.tpm * 3 + value.ftm;
}

function validBasketballState(life: Life, value: unknown, first: number, active: SportsTerms | undefined, hasOffer: boolean) {
  if (value === undefined) return true;
  if (!object(value) || (value.position !== undefined && !isBasketballPosition(value.position))) return false;
  const { year, character } = life;
  const { youth, scouting } = professionalSports.basketball;
  const youthFirst = character.birthYear + youth.minAge;
  const youthLast = character.birthYear + youth.maxAge;
  const retired = isSportRetired(life, 'basketball');
  if (value.lastTryout !== undefined && !integer(value.lastTryout, first, year)) return false;
  if (value.tradeRequestYear !== undefined && !integer(value.tradeRequestYear, first, year)) return false;
  const draft = value.lastDraft;
  if (draft !== undefined) {
    if (!object(draft) || !integer(draft.year, first, year) || typeof draft.league !== 'string' ||
        basketballLeague(draft.league)?.recruitment !== 'draft' ||
        (draft.round !== 'first' && draft.round !== 'second' && draft.round !== 'undrafted')) return false;
    if (draft.round === 'undrafted' ? draft.team !== undefined :
      (typeof draft.team !== 'string' || basketballTeam(draft.team)?.league !== draft.league)) return false;
  }
  const activeBasket = active?.sport === 'basketball' ? active : undefined;
  if (value.training !== undefined && (!activeBasket || !object(value.training) ||
      value.training.year !== year || !integer(value.training.sessions, 1, sportsTrainingLimit))) return false;

  const market = value.market;
  if (market !== undefined) {
    const home = countryOf(character.city);
    const lastBasketContract = life.sports?.contracts.findLast((c) => c.sport === 'basketball');
    if (!object(market) || market.year !== year || retired || hasOffer || character.causeOfDeath ||
        (active && !activeBasket) || !Array.isArray(market.offers) || market.offers.length > basketballMarketLimit ||
        !Array.isArray(market.interest) || market.interest.length > basketballMarketLimit) return false;
    const seen = new Set<string>();
    for (const offer of market.offers) {
      const offerTeam = object(offer) && typeof offer.organization === 'string' ? basketballTeam(offer.organization) : undefined;
      if (!validTerms(offer, first, year) || offer.sport !== 'basketball' || offer.start !== year ||
          offer.id !== basketballOfferId(offer.organization, year) || !isBasketballPosition(offer.position) ||
          !rating(offer.interest) || !rating(offer.performance) ||
          (offer.negotiated !== undefined && offer.negotiated !== true) ||
          seen.has(offer.organization) || !offerTeam) return false;
      if (offer.kind === 'renewal') {
        if (activeBasket || offerTeam.country !== home || offer.release !== false || offer.renewal !== true ||
            !lastBasketContract || lastBasketContract.ended?.reason !== 'expired' || lastBasketContract.ended.year !== year ||
            lastBasketContract.organization !== offer.organization || offer.sourceStart !== lastBasketContract.start) return false;
      } else if (offer.kind === 'free-agent') {
        if (activeBasket || offerTeam.country !== home || offer.release !== false || offer.renewal !== false) return false;
      } else if (offer.kind === 'trade') {
        if (!activeBasket || offerTeam.country !== home || offer.organization === activeBasket.organization ||
            offer.release !== true || offer.renewal !== false || offer.sourceStart !== activeBasket.start ||
            activeBasket.start >= year || activeBasket.end <= year) return false;
      } else if (offer.kind === 'international') {
        if (offerTeam.country === home || offer.renewal !== false) return false;
        if (activeBasket) {
          if (offer.release !== true || offer.sourceStart !== activeBasket.start ||
              activeBasket.start >= year || activeBasket.end <= year || offer.organization === activeBasket.organization) return false;
        } else if (offer.release !== false) return false;
      } else return false;
      seen.add(offer.organization);
    }
    for (const item of market.interest) {
      if (!object(item) || typeof item.organization !== 'string' || seen.has(item.organization) ||
          !basketballTeam(item.organization) || !rating(item.score)) return false;
      seen.add(item.organization);
    }
  }

  const youthTrial = value.lastYouthTryout;
  if (youthTrial !== undefined && (!object(youthTrial) || typeof youthTrial.team !== 'string' ||
      !basketballTeam(youthTrial.team) || !integer(youthTrial.year, youthFirst, Math.min(youthLast, year)))) return false;

  let prevYouthEnd = youthFirst;
  if (value.youthHistory !== undefined) {
    if (!Array.isArray(value.youthHistory) || value.youthHistory.length > youth.historyLimit) return false;
    for (const entry of value.youthHistory) {
      if (!object(entry) || typeof entry.team !== 'string' || !basketballTeam(entry.team) ||
          !integer(entry.joined, prevYouthEnd, Math.min(youthLast, year)) ||
          !integer(entry.ended, entry.joined, Math.min(youthLast + 1, year)) ||
          !integer(entry.rating, 0, 100) ||
          !academyEndReasons.some((reason) => reason === entry.reason) ||
          (entry.reason === 'graduated' && entry.ended !== youthLast + 1) ||
          (entry.reason === 'died' && (!character.causeOfDeath || entry.ended !== year))) return false;
      prevYouthEnd = entry.ended;
    }
  }

  const membership = value.youth;
  const youthOffer = value.youthOffer;
  const hasFootballAcademy = !!(life.sports?.football?.academy || life.sports?.football?.academyOffer);
  if ((membership !== undefined || youthOffer !== undefined) && (year < youthFirst || year > youthLast ||
      character.causeOfDeath || !!active || hasOffer || hasFootballAcademy || retired || life.career.retiredYear !== null)) return false;
  if (youthOffer !== undefined && (membership !== undefined || !object(youthOffer) || youthOffer.year !== year ||
      !object(youthTrial) || youthTrial.year !== year || youthOffer.team !== youthTrial.team ||
      typeof youthOffer.team !== 'string' || basketballTeam(youthOffer.team)?.city !== character.city ||
      !integer(youthOffer.rating, 0, 100))) return false;
  if (membership !== undefined) {
    if (!object(membership) || typeof membership.team !== 'string' || basketballTeam(membership.team)?.city !== character.city ||
        !integer(membership.joined, prevYouthEnd, Math.min(youthLast, year)) || !integer(membership.rating, 0, 100)) return false;
    const { training, evaluation } = membership;
    if (training !== undefined && (!object(training) || training.year !== year ||
        !integer(training.sessions, 1, Math.min(youth.trainingLimit, life.skills.annual.sessions.basketball ?? 0)))) return false;
    if (evaluation !== undefined && (!object(evaluation) || evaluation.year !== year || year === membership.joined ||
        !academyEvaluations.some((result) => result === evaluation.result) ||
        evaluation.warnings !== (evaluation.result === 'at-risk' ? 1 : 0))) return false;
  }

  const report = value.scouting;
  if (report !== undefined) {
    if (!object(report) || report.year !== year || report.city !== character.city || character.age < scouting.minAge ||
        character.causeOfDeath || !!active || retired || (report.position !== undefined && !isBasketballPosition(report.position)) ||
        !Array.isArray(report.interests) || report.interests.length > scouting.maxInterests) return false;
    const seen = new Set<string>();
    for (const interest of report.interests) {
      if (!object(interest) || typeof interest.team !== 'string' || seen.has(interest.team) ||
          basketballTeam(interest.team)?.city !== report.city ||
          !footballInterestLevels.some((level) => level === interest.level) ||
          (interest.level === 'invited' && character.age < professionalSports.basketball.entryAge)) return false;
      seen.add(interest.team);
    }
  }

  const prof = value.professional;
  if (prof === undefined) return validBasketballEnrichment(life, value, first, activeBasket);
  if (!object(prof) || !rating(prof.reputation)) return false;
  const attrs = prof.attributes;
  if (!object(attrs) || Object.keys(attrs).length !== basketballAttributes.length ||
      !basketballAttributes.every((id) => rating(attrs[id]))) return false;
  const coach = prof.coach;
  const profValid = coach === undefined ? !activeBasket :
    !!activeBasket?.position && object(coach) && coach.contractStart === activeBasket.start &&
    rating(coach.trust) && validBasketballRole(coach.role);
  return profValid && validBasketballEnrichment(life, value, first, activeBasket);
}

function validFootballSeason(value: unknown, position: SportsTerms['position'], availability: unknown) {
  if (value === undefined) return true;
  if (!object(value) || !isFootballPosition(value.position) || value.position !== position ||
      !rating(value.overall) || !rating(value.trust) || !rating(value.reputation) ||
      !validRole(value.role) || !validRole(value.nextRole) || !integer(value.leagueTeams, 8, 24) || !integer(value.fixtures, 14, 46) ||
      value.fixtures !== 2 * (value.leagueTeams - 1) || !integer(value.finish, 1, value.leagueTeams) ||
      !rating(value.teamPerformance) || !integer(value.appearances, 0, Math.min(value.fixtures, availability === 'available' ? value.fixtures : 0)) ||
      !integer(value.starts, 0, value.appearances) || !integer(value.minutes, value.appearances, value.appearances * 90) ||
      !integer(value.yellows, 0, value.appearances) || !integer(value.reds, 0, value.appearances - value.yellows) ||
      !integer(value.cleanSheets, 0, value.appearances) ||
      (value.appearances > 0 ? !integer(value.rating, 40, 95) : value.rating !== undefined)) return false;
  return value.position === 'GK' ?
    value.goals === undefined && value.assists === undefined &&
    integer(value.saves, 0, value.appearances * 12) && integer(value.conceded, value.appearances - value.cleanSheets, value.appearances * 8) :
    value.saves === undefined && value.conceded === undefined &&
    integer(value.goals, 0, value.appearances * 2) && integer(value.assists, 0, value.appearances * 2);
}

function validProfessional(value: unknown, active: SportsTerms | undefined) {
  if (value === undefined) return true;
  if (!object(value) || !rating(value.reputation)) return false;
  const attributes = value.attributes;
  if (!object(attributes) || Object.keys(attributes).length !== footballAttributes.length ||
      !footballAttributes.every((id) => rating(attributes[id]))) return false;
  const manager = value.manager;
  return manager === undefined ? !active :
    !!active?.position && object(manager) && manager.contractStart === active.start && rating(manager.trust) && validRole(manager.role);
}

function validFootballMarket(life: Life, value: unknown, first: number, active: SportsTerms | undefined) {
  if (value === undefined) return true;
  const { sports, year, character } = life;
  const source = sports?.contracts.findLast((c) => c.sport === 'football');
  const season = sports?.seasons.findLast((s) => !s.basketball);
  const activeFootball = active?.sport === 'football' ? active : undefined;
  if (!object(value) || value.year !== year || !source || !source.position || !season?.football || season.year !== year - 1 ||
      season.contractStart !== source.start || isSportRetired(life, 'football') || sports?.offer || character.causeOfDeath ||
      (active && !activeFootball) ||
      (!activeFootball && (source.ended?.reason !== 'expired' || source.ended.year !== year)) ||
      !Array.isArray(value.offers) || value.offers.length > footballMarketLimit ||
      !Array.isArray(value.interest) || value.interest.length > footballMarketLimit) return false;
  const formerClub = footballClub(source.organization);
  if (!formerClub || formerClub.city !== character.city) return false;
  const organizations = new Set<string>();
  let transfers = 0;
  for (const offer of value.offers) {
    if (!validTerms(offer, first, year) || offer.start !== year || offer.id !== footballOfferId(offer.organization, year) ||
        offer.position !== source.position || offer.sourceStart !== source.start || !rating(offer.interest) || !rating(offer.performance) ||
        (offer.negotiated !== undefined && offer.negotiated !== true) || organizations.has(offer.organization) ||
        !footballClub(offer.organization)) return false;
    if (offer.kind === 'renewal') {
      if (offer.organization !== source.organization || activeFootball || offer.release !== false || offer.renewal !== true) return false;
    } else if (offer.kind === 'transfer') {
      if (++transfers > 2 || offer.organization === source.organization || offer.release !== !!activeFootball || offer.renewal !== false) return false;
    } else return false;
    organizations.add(offer.organization);
  }
  for (const item of value.interest) {
    if (!object(item) || typeof item.organization !== 'string' || organizations.has(item.organization) ||
        item.organization === source.organization || !footballClub(item.organization) || !rating(item.score)) return false;
    organizations.add(item.organization);
  }
  return true;
}

function validAcademyClub(value: unknown) {
  return typeof value === 'string' ? footballClub(value) : undefined;
}

function validFootballDevelopment(life: Life, value: unknown, hasContract: boolean, hasOffer: boolean, retired: boolean) {
  if (value === undefined) return true;
  if (!object(value) || (value.position !== undefined && !isFootballPosition(value.position))) return false;
  const { year, character } = life;
  const { academy, scouting, entryAge } = professionalSports.football;
  if (value.transferRequestYear !== undefined && !integer(value.transferRequestYear, character.birthYear + entryAge, year)) return false;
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
  for (const [index, value] of state.contracts.entries()) {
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
      if (ended.reason === 'transferred') {
        const next = state.contracts[index + 1];
        if (!validTerms(next, first, year) || next.sport !== value.sport || ended.year <= value.start || ended.year >= value.end ||
            next.start !== ended.year || next.organization === value.organization) return false;
        const formerOrg = sportsOrganization(value.organization)!;
        const destination = sportsOrganization(next.organization)!;
        if (destination.country !== formerOrg.country && !life.international?.moves.some((move) => move.year === ended.year &&
          isCity(move.origin) && countryOf(move.origin) === formerOrg.country && move.destination === destination.city)) return false;
      }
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
    if (contract.sport === 'basketball') {
      if (season.football !== undefined || season.competitions !== undefined ||
          !validBasketballSeason(season.basketball, contract.position, season.availability) ||
          !validBasketballSeasonCompetitions(life, season.basketballCompetitions, season.year, contract.organization,
            object(season.basketball) ? season.basketball : undefined)) return false;
    } else {
      if (season.basketball !== undefined || season.basketballCompetitions !== undefined ||
          !validFootballSeason(season.football, contract.position, season.availability) ||
          !validFootballClubCompetitions(life, season.competitions, season.year, contract.organization, season.football, season.availability)) return false;
    }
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
  const activeFootball = active?.sport === 'football' ? active : undefined;
  if (state.training !== undefined && (!activeFootball || !object(state.training) ||
      state.training.year !== year || !integer(state.training.sessions, 1, sportsTrainingLimit))) return false;
  if (state.retiredSports !== undefined) {
    if (!object(state.retiredSports)) return false;
    for (const [sport, retiredYear] of Object.entries(state.retiredSports)) {
      if ((sport !== 'football' && sport !== 'basketball') || !integer(retiredYear, first, year)) return false;
      const lastInSport = state.contracts.findLast((entry) => object(entry) && entry.sport === sport);
      if (!object(lastInSport) || !object(lastInSport.ended) || active?.sport === sport ||
          (object(state.offer) && state.offer.sport === sport) ||
          !integer(retiredYear, Number(lastInSport.ended.year), year)) return false;
    }
  }
  if (state.retired !== undefined) {
    const retiredSport = object(state.retired) ? state.retired.sport : undefined;
    const lastForRetired = retiredSport ? state.contracts.findLast((entry) => object(entry) && entry.sport === retiredSport) : undefined;
    if (!object(state.retired) || (retiredSport !== 'football' && retiredSport !== 'basketball') ||
        active?.sport === retiredSport || (object(state.offer) && state.offer.sport === retiredSport) ||
        !object(lastForRetired) || !object(lastForRetired.ended) ||
        !integer(state.retired.year, Number(lastForRetired.ended.year), year) ||
        (lastForRetired.ended.reason === 'retired' && state.retired.year !== lastForRetired.ended.year)) return false;
  }
  if (latest?.ended?.reason === 'retired' && !isSportRetired(life, latest.sport)) return false;
  if (state.offer !== undefined) {
    const offer = state.offer;
    const offerOrg = object(offer) && typeof offer.organization === 'string' ? sportsOrganization(offer.organization) : undefined;
    const isDraftOffer = object(offer) && offer.sport === 'basketball' && (offer.draftRound === 'first' || offer.draftRound === 'second');
    if (active || character.causeOfDeath || !validTerms(offer, first, year) || offer.start !== year ||
        !integer(offer.performance, 0, 100) || typeof offer.renewal !== 'boolean' ||
        (offer.negotiated !== undefined && offer.negotiated !== true) ||
        (offer.draftRound !== undefined && !isDraftOffer) ||
        (isDraftOffer ? offerOrg?.country !== countryOf(character.city) : offerOrg?.city !== character.city)) return false;
    if (offer.sport === 'basketball') {
      const basketState = object(state.basketball) ? state.basketball : undefined;
      const basketLast = basketState?.lastTryout;
      const draft = object(basketState?.lastDraft) ? basketState.lastDraft : undefined;
      if (isDraftOffer) {
        if (offer.renewal || draft?.year !== year || draft.team !== offer.organization || draft.round !== offer.draftRound) return false;
      } else if (offer.renewal ? latest?.sport !== 'basketball' || latest.ended?.reason !== 'expired' || latest.ended.year !== year || latest.organization !== offer.organization :
        basketLast !== year) return false;
    } else if (offer.renewal ? latest?.ended?.reason !== 'expired' || latest.ended.year !== year || latest.organization !== offer.organization :
      state.lastTrial !== year) return false;
  }
  return validFootballDevelopment(life, state.football, !!active, state.offer !== undefined, isSportRetired(life, 'football')) &&
    validProfessional(state.professional, activeFootball) && validFootballMarket(life, state.market, first, activeFootball) &&
    validFootballEnrichment(life, state) && validBasketballState(life, state.basketball, first, active, state.offer !== undefined);
}
