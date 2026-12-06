import { worldForCity } from './internationalWorld.ts';
import entries from '../data/cinemaCatalog.json' with { type: 'json' };
import { localExpense } from './pricing.ts';
import { skillRandom } from './skills.ts';
import type { City, Life } from './types.ts';
import { homeEntertainment } from '../data/entertainment.ts';
import { skillLimits } from './skillTypes.ts';

export const cinemaCatalog = entries;
const byId = new Map(entries.map((film) => [film.id, film]));
type CinemaGenre = typeof homeEntertainment.movie[number][0];
const verifiedGenres: Readonly<Partial<Record<string, readonly CinemaGenre[]>>> = {
  '12-angry-men': ['drama'], '2001-a-space-odyssey': ['science-fiction'], alien: ['science-fiction', 'horror'],
  casablanca: ['drama', 'romance'], psycho: ['horror'], 'spirited-away': ['animation', 'adventure'],
  'the-godfather': ['drama'], 'the-matrix': ['action', 'science-fiction'],
};
export const cinemaGenreLabel = (id: CinemaGenre) => homeEntertainment.movie.find(([key]) => key === id)![1];
export const cinemaInterests = (id: string) => {
  const verified = Object.hasOwn(verifiedGenres, id) ? verifiedGenres[id] : undefined;
  return verified?.map((genre) => `movie:${genre}`) ?? [];
};
const showings = [{ label: 'Matinee', price: 500 }, { label: 'Evening screening', price: 625 }, { label: 'Weekend screening', price: 750 }] as const;

export function cinemaParticipationIssue(life: Life) {
  const solo = life.skills.annual.lifestyle.movie ?? 0;
  const shared = life.entertainment?.filter(({ year, activity, party }) => year === life.year && activity === 'cinema' && !!party).length ?? 0;
  return solo + shared >= skillLimits.lifestyleBenefits ? 'You’ve used this year’s cinema visits.' : null;
}

export function cinemaListing(id: string) {
  const film = byId.get(id);
  if (!film) return undefined;
  const showing = showings[skillRandom(0, `showing:${id}`).integer(0, showings.length - 1)]!;
  return { ...film, genres: Object.hasOwn(verifiedGenres, id) ? verifiedGenres[id] : undefined, showing: showing.label, price: showing.price };
}

export function cinemaReleaseLabel(year: number, release: number) {
  const age = year - release;
  return age <= 1 ? 'New release' : age >= 30 ? 'Classic screening' : 'Returning screening';
}

export function screeningPrice(life: Life, id: string, city: City = life.character.city, seats = 1) {
  const film = cinemaListing(id);
  return film ? localExpense(worldForCity(life, city), city, film.price * seats) : 0;
}

export function cinemaRotation(life: Life, round: number, context = 'solo') {
  const available = entries.filter((film) => film.year <= life.year);
  const random = skillRandom(life.seed, `cinema:${life.year}:${context}`);
  for (let i = available.length - 1; i > 0; i--) {
    const j = random.integer(0, i);
    [available[i], available[j]] = [available[j]!, available[i]!];
  }
  return Array.from({ length: Math.min(6, available.length) }, (_, i) =>
    cinemaListing(available[(round * 6 + i) % available.length]!.id)!);
}
