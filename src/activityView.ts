import { dayTrip, dayTripIssue } from './engine/lifestyle.ts';
import { skillLimits } from './engine/skillTypes.ts';
import { cinemaQuote, exerciseDetail, wellbeingActivities, wellbeingIssue } from './engine/wellbeing.ts';
import { cinemaGenreLabel, cinemaReleaseLabel, cinemaRotation } from './engine/cinema.ts';
import { recreationSequence } from './engine/lifestyleProgress.ts';
import type { WellbeingId } from './engine/wellbeing.ts';
import type { Action, Life } from './engine/types.ts';
import type { Emoji } from './theme/tokens.ts';
import { money } from './i18n/en.ts';

export type ActivityControl = { label: string; icon: Emoji; detail?: string; issue: string | null; action: Action };

export function mindAndBodyActivities(life: Life): ActivityControl[] {
  return (Object.keys(wellbeingActivities) as WellbeingId[]).filter((id) => id !== 'movie').map((id) => {
    const { label, icon, detail } = wellbeingActivities[id];
    return { label, icon, detail: id === 'exercise' ? exerciseDetail(life) : detail, issue: wellbeingIssue(life, id),
      action: id === 'walk' || id === 'rest' ? { type: 'activity', activity: id } : { type: 'lifestyle', activity: id } };
  });
}

export function cinemaOptions(life: Life, round = 0): (ActivityControl & { id: string; price: number })[] {
  return cinemaRotation(life, round).map(({ id, title, year, showing, genres }) => {
    const price = cinemaQuote(life, id);
    const issue = wellbeingIssue(life, 'movie', id);
    const detail = [year, genres?.map(cinemaGenreLabel).join(' / '), cinemaReleaseLabel(life.year, year), showing, money(price)].filter(Boolean).join(' · ');
    return { id, price, label: title, icon: 'cinema', detail,
      issue, action: { type: 'lifestyle', activity: 'movie', film: id, ticket: price, sequence: recreationSequence(life) } };
  });
}

export function travelActivities(life: Life): ActivityControl[] {
  const { label, icon, cost, description } = dayTrip;
  const tapered = (life.skills.annual.lifestyle['day-trip'] ?? 0) >= skillLimits.lifestyleBenefits;
  return [{ label, icon, detail: tapered ? 'No more benefits this year' : `${description} · ${money(cost)}`,
    issue: dayTripIssue(life), action: { type: 'lifestyle', activity: 'day-trip' } }];
}
