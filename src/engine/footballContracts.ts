import { clubPositionNeed, countryFootballLeagues, footballClub, footballLeague, footballPositions } from '../data/footballWorld.ts';
import type { FootballClub } from '../data/footballWorld.ts';
import { countryIds, countryOf } from '../data/geography.ts';
import { professionalSports } from '../data/professionalSports.ts';
import { recordNotice } from './eventNotices.ts';
import { footballContractPosition, footballPlayerProfile, footballPrime } from './footballPerformance.ts';
import { hasMoveDecision, requiresEvidence } from './immigrationEvidence.ts';
import { destinationWorld } from './internationalWorld.ts';
import { emigrationQuote } from './migration.ts';
import { immigrationReceipt } from './migrationTypes.ts';
import type { ImmigrationApplication } from './migrationTypes.ts';
import { clamp, postTransaction } from './journal.ts';
import { indexedCents, residentEarningsFactor } from './pricing.ts';
import { internationalState, isCitizen } from './residency.ts';
import { skillRandom } from './skills.ts';
import { currentSportContract, currentSportsContract, footballMarketLimit, footballOfferId, isSportRetired, squadRoles } from './sportsTypes.ts';
import type { FootballMarketOffer, FootballNegotiation, SportsAvailability, SportsCareer, SportsOffer } from './sportsTypes.ts';
import type { Life } from './types.ts';
import { money } from '../i18n/en.ts';

const football = professionalSports.football;
const { minYears, maxYears, years: standardYears } = football.contract;
const bounded = (value: number) => Math.max(0, Math.min(1, value));
export const footballContractDurations = Array.from({ length: maxYears - minYears + 1 }, (_, index) => minYears + index);
export const footballOfferRevision = (offer: SportsOffer) => offer.negotiated ? 1 as const : 0 as const;

export function footballSalaryRange(life: Life, club: FootballClub) {
  const world = countryOf(life.character.city) === club.country ? life.world : destinationWorld(life, club.country);
  const regional = residentEarningsFactor(world, club.city);
  return { min: indexedCents(club.salary.min, regional), max: indexedCents(club.salary.max, regional) };
}

function offerTerms(life: Life, club: FootballClub, score: number) {
  const { min, max } = footballSalaryRange(life, club);
  const career = life.sports;
  const reputation = career?.professional?.reputation ?? 20;
  const caps = career?.national?.seasons.reduce((sum, row) => sum + row.records.reduce((total, entry) => total + entry.appearances, 0), 0) ?? 0;
  const standing = Math.min(.18, Math.max(0, (reputation - 45) * .0025) + Math.min(.06, caps * .003) + Math.min(.05, (career?.seasons.length ?? 0) * .008));
  const share = bounded((score - 40) / 52 + standing);
  const peak = footballPrime(life).to;
  const years = life.character.age >= peak + 4 || score < 54 ? minYears : score >= 76 && life.character.age <= peak ? maxYears : standardYears;
  return { end: life.year + years, salary: Math.round(min + (max - min) * share) };
}

const clubPermitFee = 100;

export function foreignFootballMove(life: Life, club: FootballClub, releasingContract?: number, members: string[] = []) {
  const origin = countryOf(life.character.city);
  const existing = life.international?.applications.findLast((entry) => entry.city === club.city &&
    entry.origin === origin && hasMoveDecision(entry) &&
    entry.pathway !== 'education' && !requiresEvidence(entry));
  if (existing) {
    const quote = emigrationQuote(life, existing, members, [], undefined, releasingContract);
    return { application: existing, quote, sponsored: false as const, issue: quote.issue };
  }
  const preview: ImmigrationApplication = {
    id: `immigration-${life.year}-${(life.international?.applications.length ?? 0) + 1}`,
    city: club.city,
    pathway: isCitizen(life, club.country) ? 'returning' : 'employment',
    origin,
    year: life.year,
    fee: clubPermitFee,
    status: 'approved',
    decisionYear: life.year,
  };
  const quote = emigrationQuote(life, preview, members, [], undefined, releasingContract);
  const fundsIssue = !quote.issue && life.character.bank < quote.total + clubPermitFee
    ? 'Your balance does not cover the club-sponsored relocation and permit processing fee.'
    : null;
  return { application: undefined, quote, sponsored: true as const, issue: quote.issue ?? fundsIssue };
}

export function grantClubWorkPermit(life: Life, club: FootballClub) {
  const state = internationalState(life);
  const id = `immigration-${life.year}-${state.applications.length + 1}`;
  const entry: ImmigrationApplication = {
    id,
    city: club.city,
    pathway: isCitizen(life, club.country) ? 'returning' : 'employment',
    origin: countryOf(life.character.city),
    year: life.year,
    fee: clubPermitFee,
    status: 'approved',
    decisionYear: life.year,
  };
  state.applications.push(entry);
  postTransaction(life, immigrationReceipt(id), -clubPermitFee, 'travel');
  return entry;
}

export function footballTransferRequestIssue(life: Life, participationIssue?: string | null) {
  if (life.character.causeOfDeath || life.pending || life.notices.length || life.sports?.offer) return 'Finish the current event first.';
  const contract = currentSportContract(life, 'football');
  if (!contract) return 'You need an active football contract.';
  if (isSportRetired(life, 'football')) return 'You have retired from football.';
  if (life.sports?.football?.transferRequestYear === life.year) return 'You already submitted a transfer request this year.';
  return participationIssue ?? null;
}

export function performFootballTransferRequest(life: Life, participationIssue?: string | null) {
  const issue = footballTransferRequestIssue(life, participationIssue);
  if (issue) return issue;
  const career = life.sports!;
  const contract = currentSportContract(life, 'football')!;
  const club = footballClub(contract.organization)!;
  const footballState = career.football ??= {};
  footballState.transferRequestYear = life.year;
  const profile = footballPlayerProfile(life, contract, 'available');
  const position = footballContractPosition(life, contract);
  const group = footballPositions[position].group;

  if (career.professional?.manager && career.professional.manager.contractStart === contract.start) {
    career.professional.manager = {
      ...career.professional.manager,
      trust: Math.round(clamp(career.professional.manager.trust - (profile.reputation >= 65 ? 2 : 4))),
    };
  }

  const lastSeason = career.seasons.findLast((s) => !s.basketball);
  const hasCompletedSeason = lastSeason?.football && lastSeason.year === life.year - 1 && lastSeason.contractStart === contract.start;
  const existing = career.market?.year === life.year ? career.market : { year: life.year, offers: [], interest: [] };
  const currentTransfers = existing.offers.filter((offer) => offer.kind === 'transfer').length;
  const taken = new Set(existing.offers.map((offer) => offer.organization));
  const home = countryOf(life.character.city);
  const caps = career.national?.seasons.reduce((sum, row) => sum + row.records.reduce((total, entry) => total + entry.appearances, 0), 0) ?? 0;
  const allowForeign = profile.overall >= 65 && (profile.reputation >= 42 || caps >= 5);
  const pool = (allowForeign ? countryIds : [home]).flatMap(countryFootballLeagues).flatMap((league) => league.clubs);

  const suitors = pool.flatMap((id) => {
    if (id === club.id || taken.has(id)) return [];
    const candidate = footballClub(id)!;
    const isForeign = candidate.country !== home;
    const fit = clubPositionNeed(id, life.year) === group ? 5 : 0;
    const random = skillRandom(life.seed, `football-transfer-req:${life.year}:${id}`);
    const edge = profile.overall * .50 + profile.reputation * .22 + contract.performance * .24 + fit -
      candidate.difficulty - (isForeign ? 8 : 0) + random.integer(-8, 8);
    if (edge < -6) return [];
    return [{ club: candidate, score: Math.round(clamp(62 + edge)) }];
  }).sort((a, b) => b.score - a.score || a.club.id.localeCompare(b.club.id));

  if (suitors.length && hasCompletedSeason && contract.start < life.year &&
      currentTransfers < 2 && existing.offers.length < footballMarketLimit) {
    const chosen = suitors[0]!;
    const terms = offerTerms(life, chosen.club, chosen.score);
    const offer: FootballMarketOffer = {
      id: footballOfferId(chosen.club.id, life.year),
      kind: 'transfer',
      sourceStart: contract.start,
      release: true,
      sport: 'football',
      organization: chosen.club.id,
      start: life.year,
      ...terms,
      position,
      performance: lastSeason.performance,
      renewal: false,
      interest: chosen.score,
    };
    career.market = {
      ...existing,
      offers: [...existing.offers, offer],
      interest: existing.interest.filter((item) => item.organization !== chosen.club.id),
    };
    recordNotice(
      life,
      'career',
      'Transfer opportunity opened',
      `${club.name} agreed to listen to transfer offers, and ${chosen.club.name} (${chosen.club.city}) submitted a formal bid.`,
    );
    return null;
  }

  recordNotice(
    life,
    'career',
    'Transfer request noted',
    `${club.name} noted my transfer request and will entertain bids when the next transfer window opens.`,
  );
  return null;
}

export function openFootballMarket(life: Life, availability: SportsAvailability) {
  const career = life.sports;
  if (!career || career.market?.year === life.year) return;
  delete career.market;
  const season = career.seasons.findLast((s) => !s.basketball);
  const source = career.contracts.findLast((c) => c.sport === 'football');
  if (!source || !season?.football || season.year !== life.year - 1 || season.contractStart !== source.start ||
    isSportRetired(life, 'football') || career.offer || life.career.retiredYear !== null || life.character.causeOfDeath) return;
  const activeAny = currentSportsContract(life);
  if (activeAny && activeAny.sport !== 'football') return;
  const active = currentSportContract(life, 'football');
  const expired = !active && source.ended?.reason === 'expired' && source.ended.year === life.year;
  if (!active && !expired) return;
  const previous = footballClub(source.organization)!;
  if (previous.city !== life.character.city) return;

  const stats = season.football;
  const profile = footballPlayerProfile(life, source, availability);
  const position = footballContractPosition(life, source);
  const offers: FootballMarketOffer[] = [];
  const interest: NonNullable<SportsCareer['market']>['interest'] = [];
  const stories: string[] = [];
  const makeOffer = (club: FootballClub, kind: FootballMarketOffer['kind'], score: number): FootballMarketOffer => ({
    id: footballOfferId(club.id, life.year), kind, sourceStart: source.start, release: kind === 'transfer' && !!active,
    sport: 'football', organization: club.id, start: life.year, ...offerTerms(life, club, score),
    position, performance: season.performance, renewal: kind === 'renewal', interest: Math.round(clamp(score)),
  });
  const daysPlayed = stats.appearances / stats.fixtures;
  const recent = stats.rating ?? (season.availability === 'medical' ? season.performance - 6 : season.performance - 16);

  if (expired) {
    const renewalScore = profile.overall * .31 + stats.trust * .25 + stats.reputation * .12 + recent * .23 +
      squadRoles.indexOf(stats.nextRole) * 2.5 + daysPlayed * 4 - Math.max(0, life.character.age - 31) * .85 -
      (availability === 'medical' ? 7 : 0);
    const random = skillRandom(life.seed, `football-renewal:${source.organization}:${life.year}`);
    if (availability !== 'unavailable' && season.availability !== 'unavailable' &&
        renewalScore + random.integer(-5, 5) >= previous.difficulty - 6) {
      const offer = makeOffer(previous, 'renewal', renewalScore);
      offers.push(offer);
      stories.push(`${previous.name} offered me a new ${offer.end - offer.start}-year contract worth ${money(offer.salary)} a year.`);
    } else {
      stories.push(`My contract with ${previous.name} expired without a renewal offer.`);
    }
  }

  if (availability === 'available' && season.availability === 'available' && stats.appearances > 0) {
    const requestedTransfer = !!active && career.football?.transferRequestYear === life.year - 1;
    const footballSeasonsCount = career.seasons.filter((s) => !s.basketball).length;
    const group = footballPositions[position].group;
    const judgment = profile.overall * .46 + recent * .28 + stats.reputation * .17 + daysPlayed * 7 +
      Math.min(5, footballSeasonsCount) + (life.character.attributes.health - 60) * .06 -
      Math.max(0, life.character.age - 30) * 1.0 + (requestedTransfer ? 5 : 0);
    const home = countryOf(life.character.city);
    const caps = career.national?.seasons.reduce((sum, row) => sum + row.records.reduce((total, entry) => total + entry.appearances, 0), 0) ?? 0;
    const international = profile.overall >= 67 && (stats.reputation >= 45 || caps >= 8);
    const countries = international ? countryIds : [home];
    const candidates = countries.flatMap(countryFootballLeagues).flatMap((league) => league.clubs).flatMap((id) => {
      if (id === previous.id) return [];
      const club = footballClub(id)!;
      const foreign = club.country !== home;
      const random = skillRandom(life.seed, `football-transfer:${life.year}:${source.start}:${id}`);
      const fit = clubPositionNeed(id, life.year) === group ? 4 : 0;
      const upward = Math.max(0, previous.level - club.level) * 4;
      const edge = judgment - club.difficulty + fit - upward + random.integer(-9, 8) -
        (foreign ? 13 + (footballLeague(club.league)!.reputation - 54) * .07 - Math.min(6, caps / 5) : 0);
      const score = Math.round(clamp(61 + edge));
      if (edge < -10 || random.next() > .50) return [];
      // The destination must secure a release when seasons remain on the signed contract.
      const releaseAgreed = !active || edge + random.integer(-4, 8) >= (requestedTransfer ? -1 : 2 + Math.max(0, source.end - life.year - 1) * 5);
      const formal = edge >= 1 && releaseAgreed && random.next() < bounded(.40 + edge * .026);
      return [{ club, score, formal, foreign }];
    }).sort((a, b) => b.score - a.score || a.club.id.localeCompare(b.club.id));
    let transfers = 0;
    let foreignOffers = 0;
    for (const candidate of candidates) {
      if (candidate.formal && transfers < 2 && offers.length < footballMarketLimit && (!candidate.foreign || !foreignOffers)) {
        offers.push(makeOffer(candidate.club, 'transfer', candidate.score));
        transfers++;
        if (candidate.foreign) foreignOffers++;
      } else if (interest.length < footballMarketLimit) {
        interest.push({ organization: candidate.club.id, score: candidate.score });
      }
    }
    if (transfers) {
      const destinations = offers.filter((offer) => offer.kind === 'transfer').map((offer) => footballClub(offer.organization)!.name);
      stories.push(`${destinations.join(' and ')} ${destinations.length === 1 ? 'made me a contract offer' : 'made me contract offers'} for the coming season.`);
    }
  }
  if (offers.length || interest.length) career.market = { year: life.year, offers, interest };
  if (stories.length) recordNotice(life, 'career', 'Football contract window', stories.join(' '));
}

export function negotiateFootballTerms<T extends SportsOffer>(life: Life, offer: T, demand: FootballNegotiation) {
  if (offer.sport !== 'football') return { issue: 'Contract negotiation is not available for this offer.' };
  if (offer.negotiated) return { issue: 'You already negotiated this offer.' };
  const duration = offer.end - offer.start;
  if (demand.request !== 'salary' && (demand.request !== 'duration' ||
    !footballContractDurations.includes(demand.years) || demand.years === duration)) {
    return { issue: 'Choose a different supported contract length.' };
  }
  const club = footballClub(offer.organization)!;
  const { max } = footballSalaryRange(life, club);
  const career = life.sports!;
  const latest = career.seasons.findLast((s) => !s.basketball);
  const active = currentSportContract(life, 'football');
  const profile = footballPlayerProfile(life, { ...offer });
  const marketInterest = 'interest' in offer ? Number(offer.interest) : offer.performance;
  const footballSeasonsCount = career.seasons.filter((s) => !s.basketball).length;
  const leverage = profile.overall * .30 + profile.reputation * .22 + (latest?.football?.rating ?? offer.performance) * .22 +
    marketInterest * .20 + Math.min(6, footballSeasonsCount) + (active ? 4 : 0);
  const room = Math.max(0, max - offer.salary);
  const threshold = demand.request === 'salary' ? 64 - 12 * bounded(room / Math.max(1, offer.salary * .18)) :
    56 + (demand.years > duration ? Math.max(0, life.character.age - 30) * 1.4 : 4);
  const random = skillRandom(life.seed, `football-negotiate:${footballOfferId(club.id, offer.start)}`);
  const result = leverage + random.integer(-15, 15) - threshold;
  if (result < -24 && random.next() < .35) {
    recordNotice(life, 'career', 'Offer withdrawn', `${club.name} withdrew its contract offer after I asked for different terms.`);
    return { withdrew: true };
  }
  const revised = { ...offer, negotiated: true as const };
  if (demand.request === 'salary' && room > 0 && result >= -5) {
    revised.salary = Math.min(max, offer.salary + Math.max(1, Math.round(offer.salary * (result >= 8 ? .10 : .04))));
  } else if (demand.request === 'duration' && result >= 3) {
    revised.end = offer.start + demand.years;
  }
  const changed = revised.salary !== offer.salary || revised.end !== offer.end;
  recordNotice(life, 'career', changed ? 'Contract terms improved' : 'Offer terms held',
    changed ? `${club.name} revised its offer to ${revised.end - revised.start} years at ${money(revised.salary)} per year.` :
      `${club.name} kept its original terms of ${duration} years at ${money(offer.salary)} per year.`);
  return { revised };
}
