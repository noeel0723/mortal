import { dayTrip, dayTripIssue } from './engine/lifestyle.ts';
import { skillLimits } from './engine/skillTypes.ts';
import { cinemaFilms, cinemaQuote, exerciseDetail, wellbeingActivities, wellbeingIssue } from './engine/wellbeing.ts';
import type { CinemaFilm, WellbeingId } from './engine/wellbeing.ts';
import type { Action, Life } from './engine/types.ts';
import type { Emoji } from './theme/tokens.ts';
import { money } from './i18n/en.ts';

export type ActivityControl = { label: string; icon: Emoji; detail?: string; issue: string | null; action: Action };

export const opensCinema = (item: ActivityControl) => item.action.type === 'lifestyle' && item.action.activity === 'movie' && item.action.film === undefined;

export function mindAndBodyActivities(life: Life): ActivityControl[] {
  return (Object.keys(wellbeingActivities) as WellbeingId[]).map((id) => {
    const { label, icon, detail } = wellbeingActivities[id];
    return { label, icon, detail: id === 'exercise' ? exerciseDetail(life) : detail, issue: wellbeingIssue(life, id),
      action: id === 'walk' || id === 'rest' ? { type: 'activity', activity: id } : { type: 'lifestyle', activity: id } };
  });
}

export function cinemaOptions(life: Life): ActivityControl[] {
  return (Object.keys(cinemaFilms) as CinemaFilm[]).map((film) => {
    const { title, genre, showing } = cinemaFilms[film];
    const price = money(cinemaQuote(life, film));
    const issue = wellbeingIssue(life, 'movie', film);
    return { label: title, icon: 'cinema', detail: `${genre} · ${showing} · ${price}`, issue, action: { type: 'lifestyle', activity: 'movie', film } };
  });
}

export function travelActivities(life: Life): ActivityControl[] {
  const { label, icon, cost, description } = dayTrip;
  const tapered = (life.skills.annual.lifestyle['day-trip'] ?? 0) >= skillLimits.lifestyleBenefits;
  return [{ label, icon, detail: tapered ? 'No more benefits this year' : `${description} · ${money(cost)}`,
    issue: dayTripIssue(life), action: { type: 'lifestyle', activity: 'day-trip' } }];
}
