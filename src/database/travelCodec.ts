import { cityIdFor, countryOf, isCity } from '../data/geography.ts';
import { vacationRoute } from '../data/travelRoutes.ts';
import { characterName } from '../engine/personNames.ts';
import { accommodationTiers, companionGroups, companionLimit, flightClasses, travelEvent, tripLimit, vacationBookingLabel,
  vacationDurations, vacationExtrasLabel, vacationScenarios, vacationTransport } from '../engine/travelTypes.ts';
import type { Contact, Life } from '../engine/types.ts';

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const integer = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const oneOf = (value: unknown, options: readonly (string | number)[]) =>
  options.some((option) => option === value);
const text = (value: unknown, max: number) => typeof value === 'string' && !!value.trim() && value.length <= max;

function location(value: unknown) {
  if (!record(value) || !isCity(value.city)) return;
  const city = value.city;
  if (value.cityId === cityIdFor(city) && value.countryId === countryOf(city)) return city;
}

export function validateTravel(life: Life, contacts: readonly Contact[]) {
  const state: unknown = life.travel;
  const home = life.character.city;
  const known = new Set(contacts.map(({ id }) => id));
  const tripById = new Map<string, { year: number; city: typeof home }>();
  const receipts = new Map(life.transactions.filter(({ label }) =>
    label.startsWith('Vacation booking · vacation-') || label.startsWith('Vacation expenses · vacation-'))
    .map((item) => [item.label, { item, count: 0 }]));
  for (const receipt of life.transactions) {
    const tally = receipts.get(receipt.label);
    if (tally) tally.count++;
  }
  function consume(label: string, amount: number, year: number, medical = false) {
    const found = receipts.get(label);
    if (!amount) return !found;
    if (!found || found.count !== 1 || found.item.amount !== -amount || found.item.year !== year ||
      found.item.category !== (medical ? 'medical' : 'travel')) return false;
    return receipts.delete(label);
  }

  if (state === undefined && life.pending === travelEvent) return false;
  if (state !== undefined) {
    if (!record(state) || !Array.isArray(state.history) || (state.active !== undefined) !== (life.pending === travelEvent)) return false;
    const passport = state.passport;
    const birth = life.character.birthCity;
    const nationality = life.character.nationality ?? countryOf(birth);
    if (passport !== undefined && (!record(passport) || !text(passport.fullName, 250) || passport.birthCity !== birth ||
      passport.nationality !== nationality || !integer(passport.issued, life.character.birthYear, life.year) ||
      !integer(passport.expires, passport.issued + 1, passport.issued + 20))) return false;

    let previousYear = 0;
    let count = 0;
    const trips: unknown[] = state.active === undefined ? state.history : [...state.history, state.active];
    for (const [index, trip] of trips.entries()) {
      if (!record(trip) || !integer(trip.year, life.character.birthYear, life.year) || trip.year < previousYear ||
        trip.age !== trip.year - life.character.birthYear || !oneOf(trip.scenario, vacationScenarios)) return false;
      count = trip.year === previousYear ? count + 1 : 1;
      previousYear = trip.year;
      const id = `vacation-${trip.year}-${count}`;
      if (count > tripLimit || trip.id !== id) return false;
      const active = index === state.history.length;
      const origin = location(trip.origin);
      const city = location(trip.destination);
      if (!origin || !city || origin === city || countryOf(origin) !== countryOf(home) ||
        trip.status !== (active ? 'active' : 'completed') || active && (origin !== home || trip.year !== life.year) ||
        active && countryOf(city) !== countryOf(home) && (!record(passport) || !integer(passport.expires, life.year + 1) ||
          passport.fullName !== characterName(life.character))) return false;

      const { plan, market, cost, companions, playerPaid } = trip;
      if (!record(plan) || !oneOf(plan.transport, vacationTransport) ||
        active && !oneOf(plan.transport, vacationRoute(origin, city).options) ||
        (plan.transport === 'flight' ? !oneOf(plan.flightClass, flightClasses) : plan.flightClass !== undefined) ||
        !oneOf(plan.accommodation, accommodationTiers) || !oneOf(plan.days, vacationDurations) || !oneOf(plan.group, companionGroups) ||
        !oneOf(plan.payment, ['split', 'sponsor']) || !record(market) || !integer(market.cost, 1) || !integer(market.priceIndex, 1) ||
        !integer(market.medicalIndex, 1) || !integer(market.qualityOfLife, 0, 100) || !record(cost) ||
        !integer(cost.transport, 1) || !integer(cost.lodging, 1) || !integer(cost.daily, 1) || !integer(cost.fees, 1) ||
        !integer(cost.total, 1) || cost.total !== cost.transport + cost.lodging + cost.daily + cost.fees ||
        !integer(playerPaid, 1, cost.total) || !Array.isArray(companions) || companions.length > companionLimit ||
        (plan.group === 'solo') !== (companions.length === 0) || plan.group === 'partner' && companions.length !== 1) return false;
      const share = plan.payment === 'split' ? Math.floor(cost.total / (companions.length + 1)) : 0;
      const companionsSeen = new Set<string>();
      for (const traveler of companions as unknown[]) {
        if (!record(traveler) || typeof traveler.id !== 'string' || !known.has(traveler.id) || companionsSeen.has(traveler.id) ||
          !text(traveler.name, 250) || traveler.contribution !== share) return false;
        companionsSeen.add(traveler.id);
      }
      if (playerPaid + share * companions.length !== cost.total || !consume(vacationBookingLabel(id), playerPaid, trip.year)) return false;
      if (!active && (!text(trip.experience, 1000) || !integer(trip.extras, 0) ||
        !consume(vacationExtrasLabel(id), trip.extras, trip.year, trip.scenario === 'accident' || trip.scenario === 'illness'))) return false;
      if (!active) tripById.set(id, { year: trip.year, city });
    }
  }

  return !receipts.size && contacts.every((person) => {
    const firstMeeting = life.social.profiles[person.id]?.firstMeeting;
    const place = firstMeeting?.place;
    if (place?.kind !== 'travel') return countryOf(home) === countryOf(person.city);
    const trip = tripById.get(place.tripId);
    return trip?.year === firstMeeting?.year && trip?.city === place.city && person.birthCity === place.city &&
      person.id === `npc-travel-${place.cityId}` && countryOf(person.city) === place.countryId;
  });
}
