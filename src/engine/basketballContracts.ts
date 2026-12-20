import {
  basketballLeague, basketballPositions, basketballTeam, basketballTeamPositionNeed,
  countryBasketballLeagues, draftLeagueForCountry,
} from '../data/basketballWorld.ts';
import type { BasketballTeam } from '../data/basketballWorld.ts';
import { countryIds, countryOf } from '../data/geography.ts';
import { professionalSports } from '../data/professionalSports.ts';
import { money } from '../i18n/en.ts';
import {
  basketballContractPosition, basketballPlayerProfile, basketballPrime, basketballRecruitment,
  basketballSalaryRange,
} from './basketballCareer.ts';
import { basketballDevelopmentSummary, basketballInterest } from './basketballDevelopment.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { hasMoveDecision, requiresEvidence } from './immigrationEvidence.ts';
import { clamp, postTransaction } from './journal.ts';
import { activeCaseIssue } from './justice.ts';
import { emigrationQuote } from './migration.ts';
import { immigrationReceipt } from './migrationTypes.ts';
import type { ImmigrationApplication } from './migrationTypes.ts';
import { relocationIssue } from './relocation.ts';
import { internationalState, isCitizen } from './residency.ts';
import { skillRandom } from './skills.ts';
import {
  basketballMarketLimit, basketballOfferId, basketballRoles, currentSportContract,
  currentSportsContract, isSportRetired,
} from './sportsTypes.ts';
import type {
  BasketballDraftRound, BasketballMarket, BasketballMarketOffer, BasketballState,
  FootballNegotiation, SportsAvailability, SportsOffer,
} from './sportsTypes.ts';
import type { Life } from './types.ts';

const basketball = professionalSports.basketball;
const { minYears, maxYears, years: standardYears } = basketball.contract;
const bounded = (value: number) => Math.max(0, Math.min(1, value));
export const basketballContractDurations = Array.from({ length: maxYears - minYears + 1 }, (_, index) => minYears + index);
export const basketballOfferRevision = (offer: SportsOffer) => offer.negotiated ? 1 as const : 0 as const;

function ensureState(life: Life): BasketballState {
  const career = life.sports ??= { contracts: [], seasons: [] };
  return career.basketball ??= {};
}

function basketballOfferTerms(life: Life, team: BasketballTeam, score: number) {
  const { min, max } = basketballSalaryRange(life, team);
  const career = life.sports;
  const prof = career?.basketball?.professional;
  const rep = prof?.reputation ?? 20;
  const seasons = career?.seasons.filter((s) => s.basketball).length ?? 0;
  const standing = Math.min(.18, Math.max(0, (rep - 45) * .0025) + Math.min(.06, seasons * .01));
  const share = bounded((score - 42) / 50 + standing);
  const peak = basketballPrime(life).to;
  const years = life.character.age >= peak + 4 || score < 55 ? minYears : score >= 76 && life.character.age <= peak ? maxYears : standardYears;
  return { end: life.year + years, salary: Math.round(min + (max - min) * share) };
}

export function basketballMarketStanding(life: Life) {
  const contract = currentSportContract(life, 'basketball');
  const home = countryOf(life.character.city);
  const leagues = countryBasketballLeagues(home);
  const team = contract ? basketballTeam(contract.organization)! : basketballTeam(leagues[0]!.teams[0]!)!;
  const prof = contract ? basketballPlayerProfile(life, contract) : undefined;
  const rep = prof?.reputation ?? life.sports?.basketball?.professional?.reputation ?? 20;
  const ovr = prof?.overall ?? 60;
  const { min, max } = basketballSalaryRange(life, team);
  const score = bounded((ovr * .55 + rep * .35 - 40) / 52);
  const low = Math.round(min + (max - min) * Math.max(0, score - .15));
  const high = Math.round(min + (max - min) * Math.min(1, score + .18));
  const label = ovr >= 82 && rep >= 65 ? 'Elite Star' : ovr >= 74 && rep >= 50 ? 'High-Value Starter' :
    ovr >= 66 ? 'Established Pro' : 'Developing Pro';
  return { label, range: `${money(low)}–${money(high)}/yr` };
}

export function basketballDraftIssue(life: Life, entryIssues: readonly string[], leagueId?: string) {
  const home = countryOf(life.character.city);
  const league = leagueId ? basketballLeague(leagueId) : draftLeagueForCountry(home);
  if (!league || league.recruitment !== 'draft' || league.country !== home) {
    return 'No professional basketball draft is available in your current country.';
  }
  if (life.pending || life.notices.length || life.sports?.offer || life.sports?.football?.academyOffer || life.sports?.basketball?.youthOffer) {
    return 'Finish the current event first.';
  }
  if (currentSportsContract(life)) return 'You already have an active professional contract.';
  if (life.sports?.football?.academy || life.sports?.basketball?.youth) return 'Complete or leave your youth development commitment first.';
  if (life.sports?.contracts.some((c) => c.sport === 'basketball')) return 'Only first-time professional basketball prospects can enter the draft.';
  if (life.sports?.contracts.some((c) => c.start === life.year)) return 'You already signed a professional sports contract this year.';
  if (life.sports?.basketball?.lastDraft?.year === life.year) return 'You already entered the professional basketball draft this year.';
  return entryIssues[0] ?? null;
}

export function performBasketballDraft(life: Life, entryIssues: readonly string[], leagueId: string) {
  const issue = basketballDraftIssue(life, entryIssues, leagueId);
  if (issue) return issue;
  const league = basketballLeague(leagueId)!;
  const teams = league.teams.map((id) => basketballTeam(id)!);
  const summary = basketballDevelopmentSummary(life);
  const career = life.sports ??= { contracts: [], seasons: [] };
  const state = ensureState(life);
  const random = skillRandom(life.seed, `basketball-draft:${league.id}:${life.year}`);

  // Evaluate prospect readiness across league teams, favoring teams whose positional need matches.
  const ranked = teams.map((team) => {
    const evaln = basketballRecruitment(life, team);
    const scouted = basketballInterest(life, team.id);
    const scoutBonus = scouted === 'invited' ? 4 : scouted === 'interested' ? 2 : 0;
    const score = clamp(Math.round(evaln.rating + scoutBonus + (summary.aptitude - 55) * .08 + random.integer(-7, 7)));
    const edge = score - team.difficulty;
    return { team, evaln, score, edge };
  }).sort((a, b) => b.edge - a.edge || a.team.id.localeCompare(b.team.id));

  const best = ranked[0]!;
  let round: BasketballDraftRound | 'undrafted' = 'undrafted';
  if (best.edge >= 6 && best.score >= 70 && random.next() < bounded(.58 + best.edge * .03)) {
    round = 'first';
  } else if (best.edge >= -4 && best.score >= 58 && random.next() < bounded(.48 + best.edge * .03)) {
    round = 'second';
  }

  state.lastDraft = { year: life.year, league: league.id, round, ...(round !== 'undrafted' ? { team: best.team.id } : {}) };

  if (round !== 'undrafted') {
    delete career.market;
    if (career.football) {
      delete career.football.scouting;
      delete career.football.academyOffer;
    }
    delete state.market;
    delete state.scouting;
    delete state.youthOffer;

    const { min, max } = basketballSalaryRange(life, best.team);
    const salaryShare = round === 'first'
      ? bounded(.42 + Math.max(0, best.edge) * .025)
      : bounded(.10 + Math.max(0, best.edge + 4) * .018);
    const years = round === 'first' ? (best.score >= 78 ? maxYears : standardYears) : minYears;
    career.offer = {
      sport: 'basketball',
      organization: best.team.id,
      start: life.year,
      end: life.year + years,
      salary: Math.round(min + (max - min) * salaryShare),
      position: best.evaln.position,
      performance: best.score,
      renewal: false,
      draftRound: round,
    };
    const roundLabel = round === 'first' ? 'First-Round Selection' : 'Second-Round Selection';
    const notice = recordNotice(
      life,
      'career',
      roundLabel,
      `I entered the ${league.name} Draft and was selected in the ${round} round by ${best.team.name} (${best.team.city}). They offered me a rookie contract.`,
    );
    notice.meter = resultMeter('Draft Evaluation', best.score, best.score);
    return null;
  }

  const notice = recordNotice(
    life,
    'career',
    'Went Undrafted',
    `I declared for the ${league.name} Draft, but my name was not called. I can still pursue direct professional tryouts with local teams.`,
  );
  notice.meter = resultMeter('Draft Evaluation', best.score, best.score);
  return null;
}

const basketballPermitFee = 100;

export function foreignBasketballMove(life: Life, team: BasketballTeam, releasingContract?: number, members: string[] = []) {
  const origin = countryOf(life.character.city);
  const existing = life.international?.applications.findLast((entry) => entry.city === team.city &&
    entry.origin === origin && hasMoveDecision(entry) &&
    entry.pathway !== 'education' && !requiresEvidence(entry));
  if (existing) {
    const quote = emigrationQuote(life, existing, members, [], undefined, releasingContract);
    return { application: existing, quote, sponsored: false as const, issue: quote.issue };
  }
  const preview: ImmigrationApplication = {
    id: `immigration-${life.year}-${(life.international?.applications.length ?? 0) + 1}`,
    city: team.city,
    pathway: isCitizen(life, team.country) ? 'returning' : 'employment',
    origin,
    year: life.year,
    fee: basketballPermitFee,
    status: 'approved',
    decisionYear: life.year,
  };
  const quote = emigrationQuote(life, preview, members, [], undefined, releasingContract);
  const fundsIssue = !quote.issue && life.character.bank < quote.total + basketballPermitFee
    ? 'Your balance does not cover the team-sponsored relocation and permit fee.'
    : null;
  return { application: undefined, quote, sponsored: true as const, issue: quote.issue ?? fundsIssue };
}

export function grantBasketballWorkPermit(life: Life, team: BasketballTeam) {
  const state = internationalState(life);
  const id = `immigration-${life.year}-${state.applications.length + 1}`;
  const entry: ImmigrationApplication = {
    id,
    city: team.city,
    pathway: isCitizen(life, team.country) ? 'returning' : 'employment',
    origin: countryOf(life.character.city),
    year: life.year,
    fee: basketballPermitFee,
    status: 'approved',
    decisionYear: life.year,
  };
  state.applications.push(entry);
  postTransaction(life, immigrationReceipt(id), -basketballPermitFee, 'travel');
  return entry;
}

export function basketballMarketOfferIssue(
  life: Life,
  offer: BasketballMarketOffer,
  participationIssue?: string,
  members: string[] = [],
) {
  const career = life.sports;
  const state = career?.basketball;
  const team = basketballTeam(offer.organization);
  if (!career || !state || !team || state.market?.year !== life.year || offer.start !== life.year) {
    return 'This offer has expired.';
  }
  if (isSportRetired(life, 'basketball') || life.career.retiredYear !== null || life.character.causeOfDeath || life.academic.enrollment) {
    return 'You are unavailable for this contract.';
  }
  const active = currentSportsContract(life);
  if (active && active.sport !== 'basketball') return 'End your current professional sports contract first.';
  const source = career.contracts.findLast((c) => c.sport === 'basketball');
  const home = countryOf(life.character.city);
  const foreign = team.country !== home;

  if (offer.kind === 'trade') {
    if (foreign || !active || active.sport !== 'basketball' || !offer.release || offer.sourceStart !== active.start ||
        active.start >= life.year || active.end <= life.year || active.organization === team.id) {
      return 'This trade proposal is no longer available.';
    }
  } else if (offer.kind === 'renewal') {
    if (active || foreign || offer.release || !offer.renewal || !source ||
        source.ended?.reason !== 'expired' || source.ended.year !== life.year ||
        source.organization !== team.id || offer.sourceStart !== source.start) {
      return 'This renewal offer is no longer available.';
    }
  } else if (offer.kind === 'international') {
    if (!foreign) return 'This overseas offer is no longer available.';
    if (active) {
      if (!offer.release || offer.sourceStart !== active.start || active.start >= life.year || active.end <= life.year || active.organization === team.id) {
        return 'Your current team has not agreed to an international release.';
      }
    } else if (offer.release || career.contracts.some((c) => c.start === life.year)) {
      return 'You already signed a professional sports contract this year.';
    }
  } else {
    if (active || foreign || offer.release) return 'This free-agent offer is no longer available.';
    if (career.contracts.some((c) => c.start === life.year)) return 'You already signed a professional sports contract this year.';
  }

  const restriction = activeCaseIssue(life) ?? participationIssue;
  if (restriction) return restriction;
  if (foreign) {
    return foreignBasketballMove(life, team, offer.release ? offer.sourceStart : undefined, members).issue;
  }
  return team.city === life.character.city
    ? null
    : relocationIssue(life, team.city, offer.release ? offer.sourceStart : undefined);
}

export function negotiateBasketballTerms<T extends SportsOffer>(life: Life, offer: T, demand: FootballNegotiation) {
  if (offer.sport !== 'basketball') return { issue: 'Basketball negotiation is not available for this offer.' };
  if (offer.negotiated) return { issue: 'You already negotiated this offer.' };
  const duration = offer.end - offer.start;
  if (demand.request !== 'salary' && (demand.request !== 'duration' ||
      !basketballContractDurations.includes(demand.years) || demand.years === duration)) {
    return { issue: 'Choose a different supported contract length.' };
  }
  const team = basketballTeam(offer.organization)!;
  const { max } = basketballSalaryRange(life, team);
  const career = life.sports!;
  const latest = career.seasons.findLast((s) => s.basketball);
  const active = currentSportContract(life, 'basketball');
  const profile = basketballPlayerProfile(life, { ...offer });
  const marketInterest = 'interest' in offer ? Number(offer.interest) : offer.performance;
  const seasons = career.seasons.filter((s) => s.basketball).length;
  const leverage = profile.overall * .30 + profile.reputation * .22 + (latest?.basketball?.rating ?? offer.performance) * .22 +
    marketInterest * .20 + Math.min(6, seasons) + (active ? 4 : 0);
  const room = Math.max(0, max - offer.salary);
  const threshold = demand.request === 'salary'
    ? 64 - 12 * bounded(room / Math.max(1, offer.salary * .18))
    : 56 + (demand.years > duration ? Math.max(0, life.character.age - 31) * 1.4 : 4);
  const random = skillRandom(life.seed, `basketball-negotiate:${basketballOfferId(team.id, offer.start)}`);
  const result = leverage + random.integer(-15, 15) - threshold;
  if (result < -24 && random.next() < .35) {
    recordNotice(life, 'career', 'Offer withdrawn', `${team.name} withdrew its contract offer after I pushed for different terms.`);
    return { withdrew: true };
  }
  const revised = { ...offer, negotiated: true as const };
  if (demand.request === 'salary' && room > 0 && result >= -5) {
    revised.salary = Math.min(max, offer.salary + Math.max(1, Math.round(offer.salary * (result >= 8 ? .10 : .04))));
  } else if (demand.request === 'duration' && result >= 3) {
    revised.end = offer.start + demand.years;
  }
  const changed = revised.salary !== offer.salary || revised.end !== offer.end;
  recordNotice(
    life,
    'career',
    changed ? 'Contract terms improved' : 'Offer terms held',
    changed
      ? `${team.name} revised its offer to ${revised.end - revised.start} ${revised.end - revised.start === 1 ? 'year' : 'years'} at ${money(revised.salary)} per year.`
      : `${team.name} held firm on its original offer of ${duration} ${duration === 1 ? 'year' : 'years'} at ${money(offer.salary)} per year.`,
  );
  return { revised };
}

export function basketballTradeRequestIssue(life: Life, participationIssue?: string) {
  const contract = currentSportContract(life, 'basketball');
  if (!contract) return 'You need an active basketball contract to request a trade.';
  if (life.pending || life.notices.length || life.sports?.offer) return 'Finish the current event first.';
  if (life.sports?.basketball?.tradeRequestYear === life.year) return 'You already requested a trade this year.';
  if (contract.end <= life.year + 1 && !life.sports?.seasons.some((s) => s.basketball && s.contractStart === contract.start)) {
    return 'Play at least one season with your current team before requesting a trade.';
  }
  return activeCaseIssue(life) ?? participationIssue ?? null;
}

export function performBasketballTradeRequest(life: Life, participationIssue?: string) {
  const issue = basketballTradeRequestIssue(life, participationIssue);
  if (issue) return issue;
  const contract = currentSportContract(life, 'basketball')!;
  const state = ensureState(life);
  const team = basketballTeam(contract.organization)!;
  const profile = basketballPlayerProfile(life, contract);
  state.tradeRequestYear = life.year;

  const random = skillRandom(life.seed, `basketball-trade-req:${team.id}:${life.year}`);
  const leverage = profile.overall * .45 + profile.reputation * .35 - (team.strength - 65) * .25 + random.integer(-12, 12);
  if (leverage < 52) {
    if (state.professional?.coach) {
      state.professional.coach = { ...state.professional.coach, trust: Math.round(clamp(state.professional.coach.trust - 3)) };
    }
    recordNotice(
      life,
      'career',
      'Trade request rejected',
      `${team.name} rejected my trade request and expects me to honor my current role with the team.`,
    );
    return null;
  }

  // Team agrees to explore domestic trade partners for the current season boundary if eligible.
  const home = countryOf(life.character.city);
  const position = basketballContractPosition(life, contract);
  const group = basketballPositions[position].group;
  const existing = state.market?.year === life.year ? state.market : { year: life.year, offers: [], interest: [] };
  const taken = new Set(existing.offers.map((o) => o.organization));
  const suitors = countryBasketballLeagues(home).flatMap((l) => l.teams).flatMap((id) => {
    if (id === team.id || taken.has(id)) return [];
    const candidate = basketballTeam(id)!;
    const need = basketballTeamPositionNeed(id, life.year);
    const fit = need === position ? 5 : basketballPositions[need].group === group ? 2 : 0;
    const edge = profile.overall * .55 + profile.reputation * .25 + fit - candidate.difficulty + random.integer(-8, 8);
    return edge >= -3 ? [{ team: candidate, score: Math.round(clamp(62 + edge)) }] : [];
  }).sort((a, b) => b.score - a.score);

  if (suitors.length && existing.offers.length < basketballMarketLimit && contract.start < life.year) {
    const pickTeam = suitors[0]!;
    const terms = basketballOfferTerms(life, pickTeam.team, pickTeam.score);
    const offer: BasketballMarketOffer = {
      id: basketballOfferId(pickTeam.team.id, life.year),
      kind: 'trade',
      sourceStart: contract.start,
      release: true,
      sport: 'basketball',
      organization: pickTeam.team.id,
      start: life.year,
      ...terms,
      position,
      performance: contract.performance,
      renewal: false,
      interest: pickTeam.score,
    };
    state.market = {
      ...existing,
      offers: [...existing.offers, offer],
      interest: existing.interest.filter((item) => item.organization !== pickTeam.team.id),
    };
    recordNotice(
      life,
      'career',
      'Trade opportunity opened',
      `${team.name} agreed to listen to offers, and ${pickTeam.team.name} (${pickTeam.team.city}) submitted a trade proposal.`,
    );
    return null;
  }

  recordNotice(
    life,
    'career',
    'Trade request noted',
    `${team.name} acknowledged my trade request and will review domestic offers when the offseason market opens.`,
  );
  return null;
}

export function openBasketballMarket(life: Life, availability: SportsAvailability) {
  const career = life.sports;
  const state = career?.basketball;
  if (!career || !state || state.market?.year === life.year) return;
  delete state.market;
  if (isSportRetired(life, 'basketball') || career.offer || life.career.retiredYear !== null || life.character.causeOfDeath) return;
  const activeAny = currentSportsContract(life);
  if (activeAny && activeAny.sport !== 'basketball') return;

  const basketContracts = career.contracts.filter((c) => c.sport === 'basketball');
  const source = basketContracts.at(-1);
  if (!source) return;
  const active = currentSportContract(life, 'basketball');
  const lastSeason = career.seasons.findLast((s) => s.basketball);
  const justCompleted = lastSeason?.year === life.year - 1 && lastSeason.contractStart === source.start;
  const expired = !active && source.ended?.reason === 'expired' && source.ended.year === life.year;
  const absenceYears = active ? 0 : Math.max(0, life.year - (source.ended?.year ?? life.year));
  if (absenceYears > 4) return;

  const home = countryOf(life.character.city);
  const previousTeam = basketballTeam(source.organization)!;
  const profile = basketballPlayerProfile(life, source, availability);
  const position = basketballContractPosition(life, source);
  const group = basketballPositions[position].group;
  const stats = justCompleted ? lastSeason.basketball : undefined;
  const recentRating = stats?.rating ?? (lastSeason?.basketball?.rating ?? source.performance);
  const playRate = stats ? stats.played / Math.max(1, stats.games) : absenceYears === 0 ? .5 : Math.max(.2, .5 - absenceYears * .12);

  const offers: BasketballMarketOffer[] = [];
  const interest: BasketballMarket['interest'] = [];
  const stories: string[] = [];

  const makeOffer = (team: BasketballTeam, kind: BasketballMarketOffer['kind'], score: number): BasketballMarketOffer => ({
    id: basketballOfferId(team.id, life.year),
    kind,
    ...(kind !== 'free-agent' ? { sourceStart: source.start } : {}),
    release: kind === 'trade' && !!active,
    sport: 'basketball',
    organization: team.id,
    start: life.year,
    ...basketballOfferTerms(life, team, score),
    position,
    performance: lastSeason?.performance ?? source.performance,
    renewal: kind === 'renewal',
    interest: Math.round(clamp(score)),
  });

  // 1. Contract Renewal on expiration.
  if (expired && previousTeam.country === home && justCompleted && stats) {
    const renewalScore = profile.overall * .32 + stats.trust * .24 + stats.reputation * .14 + recentRating * .22 +
      basketballRoles.indexOf(stats.nextRole) * 2.5 + playRate * 4 - Math.max(0, life.character.age - 32) * .9 -
      (availability === 'medical' ? 8 : 0);
    const random = skillRandom(life.seed, `basketball-renewal:${source.organization}:${life.year}`);
    if (availability !== 'unavailable' && lastSeason.availability !== 'unavailable' &&
        renewalScore + random.integer(-5, 5) >= previousTeam.difficulty - 6) {
      const offer = makeOffer(previousTeam, 'renewal', renewalScore);
      offers.push(offer);
      stories.push(`${previousTeam.name} offered me a ${offer.end - offer.start}-year renewal at ${money(offer.salary)} a year.`);
    } else {
      stories.push(`My contract with ${previousTeam.name} expired without a renewal offer, making me a free agent.`);
    }
  }

  // 2. Domestic Free Agency / Trade Proposals AND Overseas Opportunities.
  if (availability === 'available' && (!justCompleted || (lastSeason.availability === 'available' && (stats?.played ?? 0) > 0))) {
    const requestedTrade = active && state.tradeRequestYear === life.year - 1;
    const basketSeasonsCount = career.seasons.filter((s) => s.basketball).length;
    const intlCaps = state.national?.seasons.reduce((sum, s) => sum + s.records.reduce((n, r) => n + r.played, 0), 0) ?? 0;
    const prevLeague = basketballLeague(previousTeam.league)!;
    const judgment = profile.overall * .46 + recentRating * .26 + profile.reputation * .18 + playRate * 7 +
      Math.min(5, basketSeasonsCount) + Math.min(4, intlCaps * .25) - absenceYears * 5.5 -
      Math.max(0, life.character.age - 31) * 1.0 + (requestedTrade ? 5 : 0);

    const domesticTeams = countryBasketballLeagues(home).flatMap((l) => l.teams);
    const foreignTeams = (profile.reputation >= 40 || intlCaps >= 3 || prevLeague.reputation >= 66)
      ? countryIds.filter((c) => c !== home).flatMap((c) => countryBasketballLeagues(c).flatMap((l) => l.teams))
      : [];

    const candidates = [...domesticTeams, ...foreignTeams].flatMap((id) => {
      if (id === previousTeam.id && (active || expired)) return [];
      const team = basketballTeam(id)!;
      const isForeign = team.country !== home;
      const random = skillRandom(life.seed, `basketball-market:${life.year}:${source.start}:${id}`);
      const need = basketballTeamPositionNeed(id, life.year);
      const fit = need === position ? 5 : basketballPositions[need].group === group ? 2 : 0;
      const leagueGap = Math.max(0, basketballLeague(team.league)!.reputation - prevLeague.reputation) * .18;
      const foreignBar = isForeign ? 4 + leagueGap - Math.min(4, intlCaps * .3) : Math.max(0, previousTeam.level - team.level) * 4;
      const edge = judgment - team.difficulty + fit - foreignBar + random.integer(-9, 8);
      const score = Math.round(clamp(60 + edge));
      const appearChance = isForeign ? (active ? .14 : .22) : (active ? .42 : .55);
      if (edge < -8 || random.next() > appearChance) return [];
      const releaseAgreed = !active || edge + random.integer(-4, 8) >= (requestedTrade ? -1 : 3 + Math.max(0, source.end - life.year - 1) * 4);
      const formal = edge >= (isForeign ? 3 : 1) && releaseAgreed && random.next() < bounded((isForeign ? .28 : active ? .36 : .44) + edge * .025);
      return [{ team, score, formal, isForeign }];
    }).sort((a, b) => b.score - a.score || a.team.id.localeCompare(b.team.id));

    let moves = 0;
    let foreignMoves = 0;
    for (const candidate of candidates) {
      if (candidate.formal && moves < 2 && offers.length < basketballMarketLimit && (!candidate.isForeign || foreignMoves < 1)) {
        const kind: BasketballMarketOffer['kind'] = candidate.isForeign ? 'international' : active ? 'trade' : 'free-agent';
        offers.push({
          ...makeOffer(candidate.team, kind, candidate.score),
          ...(kind === 'international' && active ? { sourceStart: source.start, release: true } : {}),
        });
        moves++;
        if (candidate.isForeign) foreignMoves++;
      } else if (interest.length < basketballMarketLimit) {
        interest.push({ organization: candidate.team.id, score: candidate.score });
      }
    }
    if (moves) {
      const moved = offers.filter((o) => o.kind !== 'renewal');
      const names = moved.map((o) => {
        const t = basketballTeam(o.organization)!;
        return o.kind === 'international' ? `${t.name} (${t.countryName})` : t.name;
      });
      const hasOverseas = moved.some((o) => o.kind === 'international');
      stories.push(active
        ? `${names.join(' and ')} expressed ${hasOverseas ? 'transfer' : 'trade'} interest and submitted ${names.length === 1 ? 'an offer' : 'offers'} for the upcoming season.`
        : `${names.join(' and ')} made ${names.length === 1 ? 'an overseas/free-agent contract offer' : 'contract offers'} for the coming season.`);
    }
  }

  if (offers.length || interest.length) state.market = { year: life.year, offers, interest };
  if (stories.length) {
    recordNotice(life, 'career', active ? 'Basketball trade market' : 'Basketball free agency', stories.join(' '));
  }
}
