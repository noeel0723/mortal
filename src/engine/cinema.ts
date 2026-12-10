import { worldForCity } from './internationalWorld.ts';
import entries from '../data/cinemaCatalog.json' with { type: 'json' };
import { cinemaFilmMeta } from '../data/cinemaNarratives.ts';
import type { CinemaInterestGenre } from '../data/cinemaNarratives.ts';
import { localExpense } from './pricing.ts';
import { skillRandom } from './skills.ts';
import type { City, Life } from './types.ts';
import { homeEntertainment } from '../data/entertainment.ts';
import { leisureBudgetIssue } from './lifestyleProgress.ts';

export const cinemaCatalog = entries;
const byId = new Map(entries.map((film) => [film.id, film]));
export const cinemaGenreLabel = (id: CinemaInterestGenre) =>
  id === 'documentary' ? 'Documentary' : homeEntertainment.movie.find(([key]) => key === id)![1];
export const cinemaInterests = (id: string) => {
  const meta = Object.hasOwn(cinemaFilmMeta, id) ? cinemaFilmMeta[id] : undefined;
  return meta?.genres.map((genre) => `movie:${genre}`) ?? [];
};
export const cinemaMinAge = (id: string) => (Object.hasOwn(cinemaFilmMeta, id) ? cinemaFilmMeta[id]?.minAge : undefined) ?? 8;
const showings = [{ label: 'Matinee', price: 500 }, { label: 'Evening screening', price: 625 }, { label: 'Weekend screening', price: 750 }] as const;

export function cinemaParticipationIssue(life: Life) {
  return leisureBudgetIssue(life);
}

export function cinemaListing(id: string) {
  const film = byId.get(id);
  if (!film) return undefined;
  const showing = showings[skillRandom(0, `showing:${id}`).integer(0, showings.length - 1)]!;
  const meta = Object.hasOwn(cinemaFilmMeta, id) ? cinemaFilmMeta[id] : undefined;
  return { ...film, genres: meta?.genres, showing: showing.label, price: showing.price };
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
  const available = entries.filter((film) => film.year <= life.year && life.character.age >= cinemaMinAge(film.id));
  const random = skillRandom(life.seed, `cinema:${life.year}:${context}`);
  for (let i = available.length - 1; i > 0; i--) {
    const j = random.integer(0, i);
    [available[i], available[j]] = [available[j]!, available[i]!];
  }
  return Array.from({ length: Math.min(6, available.length) }, (_, i) =>
    cinemaListing(available[(round * 6 + i) % available.length]!.id)!);
}
