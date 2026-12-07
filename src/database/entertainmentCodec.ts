import { homeEntertainment, venueEntertainment } from '../data/entertainment.ts';
import { countryOf, isCity } from '../data/geography.ts';
import { books } from '../data/localSocial.ts';
import { isSkillId, skills } from '../data/skills.ts';
import { cinemaListing } from '../engine/cinema.ts';
import { entertainmentItem } from '../engine/entertainment.ts';
import { entertainmentAttendance, entertainmentHistoryLimit, entertainmentOutcomes, unspecifiedScreening } from '../engine/entertainmentTypes.ts';
import type { EntertainmentReceipt, RecreationGuest, RecreationParty } from '../engine/entertainmentTypes.ts';
import { historicalCountry } from '../engine/internationalWorld.ts';
import { recreationLimit } from '../engine/lifestyleState.ts';
import type { Life } from '../engine/types.ts';
import { cinemaFilms, wellbeingActivities } from '../engine/wellbeing.ts';

const integer = (value: unknown, minimum: number, maximum: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum;
export const validRecreationGuest = (guest: RecreationGuest): boolean => !!guest && typeof guest === 'object' &&
  typeof guest.id === 'string' && guest.id.length > 0 && guest.id.length <= 180 && guest.id !== 'self' &&
  typeof guest.name === 'string' && guest.name.trim().length > 0 && guest.name.length <= 180 && integer(guest.age, 0, 125);

function sameParty(left?: RecreationParty, right?: RecreationParty) {
  if (!left || !right) return left === right;
  return left.mode === right.mode && left.cost === right.cost && left.unitPrice === right.unitPrice &&
    left.guests.length === right.guests.length && left.guests.every((guest, index) => {
      const other = right.guests[index];
      return guest.id === other?.id && guest.name === other.name && guest.age === other.age;
    });
}

export function validateEntertainment(life: Life) {
  const history = life.entertainment === undefined ? [] : life.entertainment;
  if (!Array.isArray(history) || history.length > entertainmentHistoryLimit) return false;
  const receipts = new Map<string, { index: number; detail: EntertainmentReceipt }>();
  const paidEvents = new Set<string>();
  const location = (year: number, detail: Pick<EntertainmentReceipt, 'activity' | 'city'>) => {
    if (!isCity(detail.city)) return false;
    const country = countryOf(detail.city);
    if (historicalCountry(life, year) === country ||
      life.international?.moves.some((move) => move.year === year && countryOf(move.origin) === country)) return true;
    return (Object.hasOwn(homeEntertainment, detail.activity) || detail.activity === 'books' || detail.activity === 'shared-hobby') &&
      [...(life.travel?.history ?? []), ...(life.travel?.active ? [life.travel.active] : [])]
        .some((trip) => trip.year === year && trip.destination.city === detail.city);
  };
  function feeFor(year: number, detail: Omit<EntertainmentReceipt, 'kind'>) {
    if (typeof detail.ref !== 'string' || typeof detail.activity !== 'string' || !integer(detail.sequence, 1, recreationLimit) ||
      !location(year, detail)) return undefined;
    const age = year - life.character.birthYear;
    const { party } = detail;
    let base: number | undefined;
    let minimum = 0;
    if (detail.activity === 'cinema') {
      const film = cinemaListing(detail.ref);
      minimum = wellbeingActivities.movie.age;
      if (film ? film.year <= year : party ? party.mode === 'partner' && detail.ref === unspecifiedScreening :
        Object.hasOwn(cinemaFilms, detail.ref)) base = 1;
    } else if (detail.activity === 'books' && party && Object.hasOwn(books, detail.ref)) {
      base = 0;
      minimum = 5;
    } else if (detail.activity === 'shared-hobby' && party && isSkillId(detail.ref) && party.guests?.length === 1) {
      base = 0;
      minimum = skills[detail.ref].age;
    } else if (detail.activity !== 'books' && detail.activity !== 'shared-hobby') {
      const item = entertainmentItem(life.seed, year, detail.city, detail.activity, detail.ref);
      if (item) {
        base = item.fee;
        minimum = item.age;
      }
    }
    if (base === undefined || age < minimum) return undefined;
    if (party === undefined) return base;
    if (!party || !Array.isArray(party.guests) || party.guests.length < 1 || party.guests.length > 3 ||
      new Set(party.guests.map((guest) => guest?.id)).size !== party.guests.length ||
      !party.guests.every((guest) => validRecreationGuest(guest) && guest.age >= minimum &&
        (year < life.year || Object.hasOwn(life.social.profiles, guest.id))) ||
      !integer(party.cost, 0, base > 0 ? Number.MAX_SAFE_INTEGER : 0)) return undefined;
    if (party.mode === 'partner') return detail.activity === 'cinema' && party.guests.length === 1 &&
      party.unitPrice === undefined && age >= 18 && party.guests[0]!.age >= 18 && party.cost >= 1 ? party.cost : undefined;
    if (party.mode !== 'social' && party.mode !== 'family') return undefined;
    if (!integer(party.unitPrice, base > 0 ? 1 : 0, base > 0 ? Number.MAX_SAFE_INTEGER : 0)) return undefined;
    if (party.unitPrice === 0) return party.cost === 0 ? 0 : undefined;
    return party.cost <= party.unitPrice * (party.guests.length + 1) && party.cost % party.unitPrice === 0 ? party.cost : undefined;
  }

  for (const [index, transaction] of life.transactions.entries()) {
    const detail = transaction.detail;
    if (detail?.kind !== 'entertainment') continue;
    const key = `${transaction.year}:${detail.sequence}`;
    if ((feeFor(transaction.year, detail) ?? 0) <= 0 || receipts.has(key) || transaction.category !== 'leisure' ||
      transaction.amount >= 0 || transaction.incomeSources !== undefined ||
      (detail.party !== undefined && transaction.amount !== -detail.party.cost)) return false;
    if (detail.activity !== 'cinema' && paidEvents.has(detail.ref)) return false;
    if (detail.activity !== 'cinema') paidEvents.add(detail.ref);
    receipts.set(key, { index, detail });
  }

  const markers = life.usedActions.filter((entry) => entry.startsWith(entertainmentAttendance));
  const current = life.lifestyle?.current;
  const currentSequence = current?.recreation ?? current?.leisure ?? 0;
  if (markers.length > currentSequence || new Set(markers).size !== markers.length ||
    markers.some((marker) => !history.some(({ year, ref, activity }) => year === life.year &&
      Object.hasOwn(venueEntertainment, activity) && marker === entertainmentAttendance + ref))) return false;
  let year = life.character.birthYear;
  let sequence = 0;
  const events = new Set<string>();
  for (const entry of history) {
    if (!entry || typeof entry !== 'object' || !integer(entry.year, year, life.year) ||
      (entry.year === year && entry.sequence <= sequence) || !entertainmentOutcomes.includes(entry.outcome)) return false;
    const fee = feeFor(entry.year, entry);
    if (fee === undefined || (entry.year === life.year && entry.sequence > currentSequence)) return false;
    if (Object.hasOwn(venueEntertainment, entry.activity)) {
      if (events.has(entry.ref)) return false;
      events.add(entry.ref);
    }
    const key = `${entry.year}:${entry.sequence}`;
    const receipt = receipts.get(key);
    if (fee > 0 ? !receipt || entry.receipt !== receipt.index || entry.ref !== receipt.detail.ref ||
      entry.activity !== receipt.detail.activity || entry.city !== receipt.detail.city || !sameParty(entry.party, receipt.detail.party) :
      receipt !== undefined || entry.receipt !== undefined) return false;
    receipts.delete(key);
    year = entry.year;
    sequence = entry.sequence;
  }
  if (!receipts.size) return true;
  const oldest = history[0];
  return history.length === entertainmentHistoryLimit && !!oldest && [...receipts.values()].every(({ index, detail }) => {
    const { year } = life.transactions[index]!;
    return year < oldest.year || year === oldest.year && detail.sequence < oldest.sequence;
  });
}
