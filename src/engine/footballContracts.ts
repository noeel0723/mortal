import { clubPositionNeed, countryFootballLeagues, footballClub, footballLeague, footballPositions } from '../data/footballWorld.ts';
import type { FootballClub } from '../data/footballWorld.ts';
import { countryIds, countryOf } from '../data/geography.ts';
import { professionalSports } from '../data/professionalSports.ts';
import { recordNotice } from './eventNotices.ts';
import { footballContractPosition, footballPlayerProfile, footballPrime } from './footballPerformance.ts';
import { hasMoveDecision, requiresEvidence } from './immigrationEvidence.ts';
import { destinationWorld } from './internationalWorld.ts';
import { emigrationQuote } from './migration.ts';
import { clamp } from './journal.ts';
import { indexedCents, residentEarningsFactor } from './pricing.ts';
import { skillRandom } from './skills.ts';
import { currentSportsContract, footballMarketLimit, footballOfferId, squadRoles } from './sportsTypes.ts';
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

export function foreignFootballMove(life: Life, club: FootballClub, releasingContract?: number, members: string[] = []) {
  const application = life.international?.applications.findLast((entry) => entry.city === club.city &&
    entry.origin === countryOf(life.character.city) && hasMoveDecision(entry) &&
    entry.pathway !== 'employment' && entry.pathway !== 'education' && !requiresEvidence(entry));
  const quote = application && emigrationQuote(life, application, members, [], undefined, releasingContract);
  return { application, quote, issue: quote ? quote.issue :
    'An approved returning, independent, or family residence application for this city is required. Apply through International Relocation.' };
}

export function openFootballMarket(life: Life, availability: SportsAvailability) {
  const career = life.sports;
  if (!career || career.market?.year === life.year) return;
  delete career.market;
  const season = career.seasons.at(-1);
  const source = career.contracts.at(-1);
  if (!source || !season?.football || season.year !== life.year - 1 || season.contractStart !== source.start ||
    career.retired || career.offer || life.career.retiredYear !== null || life.character.causeOfDeath) return;
  const active = currentSportsContract(life);
  const expired = source.ended?.reason === 'expired' && source.ended.year === life.year;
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
    const group = footballPositions[position].group;
    const judgment = profile.overall * .46 + recent * .28 + stats.reputation * .17 + daysPlayed * 7 +
      Math.min(5, career.seasons.length) + (life.character.attributes.health - 60) * .06 -
      Math.max(0, life.character.age - 30) * 1.0;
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
      const releaseAgreed = !active || edge + random.integer(-4, 8) >= 2 + Math.max(0, source.end - life.year - 1) * 5;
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
  const latest = career.seasons.at(-1);
  const active = currentSportsContract(life);
  const profile = footballPlayerProfile(life, { ...offer });
  const marketInterest = 'interest' in offer ? Number(offer.interest) : offer.performance;
  const leverage = profile.overall * .30 + profile.reputation * .22 + (latest?.football?.rating ?? offer.performance) * .22 +
    marketInterest * .20 + Math.min(6, career.seasons.length) + (active ? 4 : 0);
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
