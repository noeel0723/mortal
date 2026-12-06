import { homeEntertainment, venueEntertainment } from '../data/entertainment.ts';
import { countryOf, isCity } from '../data/geography.ts';
import { cinemaListing } from '../engine/cinema.ts';
import { entertainmentItem } from '../engine/entertainment.ts';
import { entertainmentAttendance, entertainmentHistoryLimit, entertainmentOutcomes } from '../engine/entertainmentTypes.ts';
import type { EntertainmentReceipt } from '../engine/entertainmentTypes.ts';
import { historicalCountry } from '../engine/internationalWorld.ts';
import { recreationLimit } from '../engine/lifestyleState.ts';
import type { Life } from '../engine/types.ts';
import { cinemaFilms, wellbeingActivities } from '../engine/wellbeing.ts';

const integer = (value: unknown, minimum: number, maximum: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum && value <= maximum;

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
    return Object.hasOwn(homeEntertainment, detail.activity) &&
      [...(life.travel?.history ?? []), ...(life.travel?.active ? [life.travel.active] : [])]
        .some((trip) => trip.year === year && trip.destination.city === detail.city);
  };
  function feeFor(year: number, detail: Omit<EntertainmentReceipt, 'kind'>) {
    if (typeof detail.ref !== 'string' || typeof detail.activity !== 'string' || !integer(detail.sequence, 1, recreationLimit) ||
      !location(year, detail)) return undefined;
    const age = year - life.character.birthYear;
    if (detail.activity === 'cinema') {
      const film = cinemaListing(detail.ref);
      return age >= wellbeingActivities.movie.age && (film ? film.year <= year : Object.hasOwn(cinemaFilms, detail.ref)) ? 1 : undefined;
    }
    const item = entertainmentItem(life.seed, year, detail.city, detail.activity, detail.ref);
    return item && age >= item.age ? item.fee : undefined;
  }

  for (const [index, transaction] of life.transactions.entries()) {
    const detail = transaction.detail;
    if (detail?.kind !== 'entertainment') continue;
    const key = `${transaction.year}:${detail.sequence}`;
    if ((feeFor(transaction.year, detail) ?? 0) <= 0 || receipts.has(key) || transaction.category !== 'leisure' ||
      transaction.amount >= 0 || transaction.incomeSources !== undefined) return false;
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
      entry.activity !== receipt.detail.activity || entry.city !== receipt.detail.city : receipt !== undefined || entry.receipt !== undefined) return false;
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
