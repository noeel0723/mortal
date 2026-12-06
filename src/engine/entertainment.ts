import { entertainmentTitles, homeEntertainment, venueEntertainment } from '../data/entertainment.ts';
import { entertainmentInterest } from '../data/interests.ts';
import type { EntertainmentActivity, HomeEntertainment, VenueEntertainment } from '../data/entertainment.ts';
import { cityIdFor, cityInfo, countryOf } from '../data/geography.ts';
import type { City, CountryId } from '../data/geography.ts';
import { venueFor } from '../data/localVenues.ts';
import { money } from '../i18n/en.ts';
import { entertainmentAttendance, entertainmentHistoryLimit } from './entertainmentTypes.ts';
import type { EntertainmentAction, EntertainmentExperience, EntertainmentOutcome, EntertainmentReceipt } from './entertainmentTypes.ts';
import { enqueueNotice, resultMeter } from './eventNotices.ts';
import { mostSevereIllness } from './healthTypes.ts';
import { worldForCity } from './internationalWorld.ts';
import { discoverInterest, interestModifier, noteEntertainmentMilestones } from './interests.ts';
import { record } from './journal.ts';
import { supervisedNightlifeIssue } from './legalStatus.ts';
import { leisureBudgetIssue, recreationSequence, useLeisureAllowance } from './lifestyleProgress.ts';
import { lifestyleReadiness } from './lifestyleState.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { openingIssue, skillRandom } from './skills.ts';
import type { Category, Effect, Life } from './types.ts';

type HomeOption = readonly [id: string, title: string, minimumAge: number];
type VenueOption = readonly [id: string, title: string, minimumAge: number, fee: number];
export type EntertainmentOption = { ref: string; title: string; age: number; city: City; price: number; theme: string; venue?: string; late?: boolean };

const ensemble: Partial<Record<CountryId, string>> = {
  jp: 'Ongakudan', id: 'Ruang Nada', kr: 'Sori', fr: 'Ensemble', de: 'Klangkollektiv', it: 'Quartetto', cn: 'Yuètuan',
};
const theaters: Partial<Record<CountryId, string>> = {
  jp: 'Eiga-kan', id: 'Bioskop', kr: 'Yeonghwagwan', fr: 'Cinéma', de: 'Kino', it: 'Cinema', cn: 'Diànyǐngyuàn',
};

export function cinemaVenue(city: City) {
  const { identity, countryId } = cityInfo(city);
  return `${identity} ${theaters[countryId] ?? 'Cinema'}`;
}

export function entertainmentLocationIssue(life: Life, exertion?: number) {
  const opening = openingIssue(life);
  if (opening) return opening;
  if (activePrison(life)) return 'Use the recreation options inside the facility.';
  if (exertion === undefined) return null;
  if (life.travel?.active) return 'Available in your home city after the trip.';
  if (life.character.attributes.health < 26) return 'Choose something at home while you recover.';
  if (exertion >= 10 && mostSevereIllness(life.illnesses.filter(({ status }) => status !== 'remission' && status !== 'managed'))?.level === 'severe') {
    return 'Choose a quieter activity while you recover.';
  }
  return medicalMobilityIssue(life, exertion) ?? null;
}

export const entertainmentCity = (life: Life) => life.travel?.active?.destination.city ?? life.character.city;

function localOptions(seed: number, year: number, city: City, activity: VenueEntertainment) {
  const rows: readonly VenueOption[] = venueEntertainment[activity];
  const cityId = cityIdFor(city);
  const random = skillRandom(seed, `recreation:${activity}:${cityId}:${year}`);
  const ordered = rows.map((entry) => ({ entry, rank: random.next() })).sort((a, b) => a.rank - b.rank).map(({ entry }) => entry);
  const free = ordered.find((row) => row[3] === 0);
  const first = free ?? ordered[0]!;
  const second = ordered.find((row) => row !== first)!;
  const { identity, countryId } = cityInfo(city);
  const venue = venueFor(city, 'community').name;
  return [first, second].map(([id, theme, age, fee]) => ({
    ref: `${activity}:${year}:${cityId}:${id}`, age, fee, theme, city, venue,
    title: activity === 'concert' ? `${identity} ${ensemble[countryId] ?? 'Sessions'} · ${theme}` :
      activity === 'museum' ? `${theme} Exhibition` : `${identity} ${theme}`,
    late: activity === 'concert' && id === 'electronic',
  }));
}

export function entertainmentItem(seed: number, year: number, city: City, activity: EntertainmentActivity, ref: string) {
  if (Object.hasOwn(venueEntertainment, activity)) return localOptions(seed, year, city, activity as VenueEntertainment).find((row) => row.ref === ref);
  if (!Object.hasOwn(homeEntertainment, activity)) return undefined;
  const rows: readonly HomeOption[] = homeEntertainment[activity as HomeEntertainment];
  const item = rows.find(([id]) => id === ref);
  return item && { ref, title: item[1], age: item[2], fee: 0, theme: item[1], city, venue: undefined, late: false };
}

export function entertainmentOptions(life: Life, activity: EntertainmentActivity): EntertainmentOption[] {
  if (life.character.causeOfDeath) return [];
  if (Object.hasOwn(venueEntertainment, activity)) {
    const { city } = life.character;
    const market = worldForCity(life, city);
    return localOptions(life.seed, life.year, city, activity as VenueEntertainment)
      .map(({ fee, ...item }) => ({ ...item, price: fee ? Math.max(1, localExpense(market, city, fee)) : 0 }));
  }
  if (!Object.hasOwn(homeEntertainment, activity)) return [];
  const rows: readonly HomeOption[] = homeEntertainment[activity as HomeEntertainment];
  return rows.map(([ref, title, age]) => ({ ref, title, age, theme: title, city: entertainmentCity(life), price: 0 }));
}

export function entertainmentIssue(life: Life, activity: EntertainmentActivity, option: EntertainmentOption, checkBalance = true) {
  const mobility = option.venue ? activity === 'concert' || activity === 'local-event' ? 12 : 5 : undefined;
  const issue = entertainmentLocationIssue(life, mobility) ?? leisureBudgetIssue(life);
  if (issue) return issue;
  if (life.character.age < option.age) return `Available from age ${option.age}.`;
  const parole = option.late ? supervisedNightlifeIssue(life) : undefined;
  if (parole) return parole;
  if (option.venue && (life.usedActions.includes(entertainmentAttendance + option.ref) ||
    life.entertainment?.some((entry) => entry.year === life.year && entry.ref === option.ref))) {
    return 'You already attended this event.';
  }
  if (checkBalance && life.character.bank < option.price) return `You need ${money(option.price)} for admission.`;
  return null;
}

const followups: Record<EntertainmentActivity, readonly [string, string, string, string]> = {
  movie: ['The ending stayed with me long after the credits.', 'I got caught up in the story.', 'It made for a quiet evening.', 'The story never found its footing for me.'],
  series: ['I kept thinking about the last episode.', 'I looked forward to seeing what happened next.', 'It was an easy way to pass the time.', 'I lost interest and turned it off.'],
  documentary: ['One detail made me see the subject differently.', 'I came away curious about the subject.', 'It was a pleasant way to spend the afternoon.', 'I struggled to stay interested in the presentation.'],
  sports: ['A late play had me on the edge of my seat.', 'The match kept me entertained.', 'I watched for a while without getting too invested.', 'The match was one-sided and became hard to watch.'],
  games: ['I finally figured out a tricky part that had been holding me up.', 'I got into a rhythm and enjoyed the session.', 'I played at my own pace for a while.', 'After a rough stretch, I put the game down.'],
  music: ['I found a passage I wanted to hear again.', 'The music helped me settle into the afternoon.', 'I let the music play in the background.', 'The sound just didn’t fit my mood.'],
  concert: ['The live sound made the whole room feel different.', 'I enjoyed hearing the set live.', 'I listened from the back and kept the outing short.', 'I had trouble hearing clearly from my spot.'],
  museum: ['An exhibit made me stop and look twice.', 'I found a few pieces worth spending time with.', 'I wandered through at my own pace.', 'The exhibition was smaller than I had expected.'],
  'local-event': ['I found a part of the program I was glad I stayed for.', 'I enjoyed spending time around the neighborhood.', 'I walked around briefly and took in the scene.', 'The outing felt busier than I was in the mood for.'],
};
const outcomeOrder = ['favorite', 'enjoyed', 'quiet', 'disappointed'] as const;
export const recreationOutcome = (score: number): EntertainmentOutcome => score >= 72 ? 'favorite' : score >= 54 ? 'enjoyed' : score >= 33 ? 'quiet' : 'disappointed';

const gameScenes: Readonly<Partial<Record<string, readonly [string, string, string, string]>>> = {
  puzzle: ['I solved a puzzle that had stumped me for a while.', 'I worked out a satisfying solution.', 'I worked through a few puzzles at my own pace.', 'After getting stuck again, I put the puzzle down.'],
  sports: ['I clinched a close match right at the end.', 'I enjoyed a couple of close matches.', 'I played a short casual match.', 'I lost a few matches and decided to take a break.'],
  racing: ['I finally beat a difficult race.', 'I found a course I enjoyed.', 'I played a few casual races.', 'I kept missing turns and decided to stop.'],
  'role-playing': ['One choice in the story stuck with me.', 'I got absorbed in the characters and the story.', 'I spent some time exploring at my own pace.', 'The story dragged and I lost interest.'],
  sandbox: ['I got carried away building something I was proud of.', 'I enjoyed building at my own pace.', 'I explored without much of a plan.', 'My build kept going wrong and I moved on.'],
};
const article = (text: string) => /^[aeiou]/.test(text) ? 'an' : 'a';

function introduction(life: Life, activity: EntertainmentActivity, option: EntertainmentOption) {
  const place = life.travel?.active ? 'where I was staying' : life.property.residence === 'family' ? 'at the family home' : 'at home';
  const content = option.theme.toLowerCase();
  switch (activity) {
    case 'movie': return `I watched ${option.ref === 'animation' ? 'an animated' : `${article(content)} ${content}`} movie ${place}.`;
    case 'series': return `I watched ${article(content)} ${content} ${place}.`;
    case 'documentary': return `I watched a documentary about ${content} ${place}.`;
    case 'sports': return `I watched a ${content} event ${place}.`;
    case 'games': return `I spent some time with ${article(content)} ${content} game.`;
    case 'music': return `I listened to some ${content}.`;
    default: return `I went to ${option.title} at ${option.venue!} in ${option.city}.`;
  }
}

export function rememberEntertainment(life: Life, detail: EntertainmentReceipt, outcome: EntertainmentOutcome, receipt?: number) {
  const { kind: _, ...entry } = detail;
  const experience: EntertainmentExperience = { ...entry, year: life.year, outcome, ...(receipt !== undefined && { receipt }) };
  life.entertainment = [...(life.entertainment ?? []).slice(-(entertainmentHistoryLimit - 1)), experience];
}

export function recordEntertainment(life: Life, category: Category, title: string, story: string, detail: EntertainmentReceipt,
  outcome: EntertainmentOutcome, cost: number, effects: Effect) {
  const before = life.character.attributes.happiness;
  if (Object.hasOwn(venueEntertainment, detail.activity)) life.usedActions.push(entertainmentAttendance + detail.ref);
  record(life, category, story, { ...effects, bank: -cost }, 'leisure', undefined, cost > 0 ? detail : undefined);
  const receipt = cost > 0 ? life.transactions.length - 1 : undefined;
  rememberEntertainment(life, detail, outcome, receipt);
  const notice = enqueueNotice(life, title, resultMeter('Happiness', before, life.character.attributes.happiness));
  noteEntertainmentMilestones(life, detail.activity, receipt);
  return notice;
}

export function performEntertainment(life: Life, action: EntertainmentAction) {
  const option = entertainmentOptions(life, action.activity).find(({ ref }) => ref === action.ref);
  if (!option) return 'Choose something from the current listings.';
  const issue = entertainmentIssue(life, action.activity, option);
  if (issue) return issue;
  if (action.expectedPrice !== option.price) return 'The quote has changed. Review the updated price.';
  if (action.sequence !== recreationSequence(life)) return 'Choose the activity again to start a new session.';
  const { sequence, benefit } = useLeisureAllowance(life, option.price);
  const { happiness, health, stress } = life.character.attributes;
  const random = skillRandom(life.seed, `leisure:${life.year}:${action.activity}:${option.ref}:${sequence}`);
  const interest = entertainmentInterest(action.activity, option.ref);
  const score = 53 + interestModifier(life, [interest]) + (happiness - 50) / 8 - stress / (option.venue ? 10 : 15) - Math.max(0, 45 - health) / 6 +
    lifestyleReadiness(life) - Math.min(sequence - 1, 6) * 3 + random.integer(-26, 26);
  const grade = random.next() < .05 ? 3 : score >= 69 ? 0 : score >= 51 ? 1 : score >= 32 ? 2 : 3;
  const gain = grade === 0 ? Math.ceil(3 * benefit) : grade === 1 ? Math.ceil(2 * benefit) : grade === 3 ? -1 : 0;
  const relief = grade < 2 ? -Math.ceil((action.activity === 'music' ? 3 : 2) * benefit) : grade === 3 && !option.venue ? 1 : 0;
  const learning = benefit === 1 && grade === 0 && (action.activity === 'documentary' || action.activity === 'museum') && random.next() < .35;
  const detail: EntertainmentReceipt = { kind: 'entertainment', activity: action.activity, ref: option.ref, city: option.city, sequence };
  const story = action.activity === 'games' ? gameScenes[option.ref] ?? followups.games : followups[action.activity];
  const open = introduction(life, action.activity, option);
  const text = random.next() < .36 ? `${story[grade]} ${open}` : `${open} ${story[grade]}`;
  recordEntertainment(life, 'life', entertainmentTitles[action.activity], text, detail, outcomeOrder[grade], option.price,
    { happiness: gain, stress: relief, energy: !option.venue && grade < 2 && benefit > 0 ? 2 : 0, smarts: Number(learning) });
  discoverInterest(life, interest, outcomeOrder[grade], option.ref);
  return null;
}

export function legacyEntertainmentAction(life: Life, activity: 'music' | 'games' | 'museum'): EntertainmentAction | undefined {
  const options = entertainmentOptions(life, activity);
  const option = options.find(({ ref }) => ref === (activity === 'music' ? 'pop' : 'puzzle')) ??
    options.find((item) => !entertainmentIssue(life, activity, item)) ?? options[0];
  return option && { type: 'entertainment', activity, ref: option.ref, expectedPrice: option.price,
    sequence: recreationSequence(life) };
}
