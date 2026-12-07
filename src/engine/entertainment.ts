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

type OutcomeLines = readonly [readonly string[], readonly string[], readonly string[], readonly string[]];

const followups: Record<EntertainmentActivity, OutcomeLines> = {
  movie: [
    ['The ending stayed with me long after the credits.', 'It was the kind of film I wanted to talk about right away.', 'A couple of scenes hit much harder than I expected.'],
    ['I got caught up in the story.', 'It kept my attention from start to finish.', 'It turned into a really enjoyable watch.'],
    ['It made for a quiet evening.', 'It was pleasant enough while it was on.', 'It passed the time without leaving a strong impression.'],
    ['The story never found its footing for me.', 'I kept checking how much was left.', 'It wasn’t really what I was in the mood for.'],
  ],
  series: [
    ['I kept thinking about the last episode.', 'It was hard not to queue up another episode right away.', 'The finale landed better than I had hoped.'],
    ['I looked forward to seeing what happened next.', 'The characters grew on me quickly.', 'A few episodes flew by without me noticing.'],
    ['It was an easy way to pass the time.', 'It made for good background company.', 'It held my attention well enough for a quiet night.'],
    ['I lost interest and turned it off.', 'The pacing dragged and I gave up halfway through.', 'It never quite clicked with me.'],
  ],
  documentary: [
    ['One detail made me see the subject differently.', 'I came away wanting to read more about the topic.', 'It was far more gripping than I expected.'],
    ['I came away curious about the subject.', 'It gave me a few interesting things to think over.', 'The storytelling made the subject easy to follow.'],
    ['It was a pleasant way to spend the afternoon.', 'It was informative enough for a quiet hour.', 'I learned a couple of small facts and moved on.'],
    ['I struggled to stay interested in the presentation.', 'My attention drifted before it got going.', 'It felt drier than I had expected.'],
  ],
  sports: [
    ['A late play had me on the edge of my seat.', 'The finish was tense right down to the final moments.', 'It turned into a classic back-and-forth contest.'],
    ['The match kept me entertained.', 'There were enough big moments to keep it lively.', 'It was a fun game to follow.'],
    ['I watched for a while without getting too invested.', 'It was nice to have on in the background.', 'I caught the second half and called it a day.'],
    ['The match was one-sided and became hard to watch.', 'The pace slowed to a crawl and I tuned out.', 'Neither side seemed to find much rhythm.'],
  ],
  games: [
    ['I finally figured out a tricky part that had been holding me up.', 'Everything clicked and the session flew by.', 'It was easily the best run I’ve had in a while.'],
    ['I got into a rhythm and enjoyed the session.', 'It was a fun way to unwind for a bit.', 'I made steady progress and left in a good mood.'],
    ['I played at my own pace for a while.', 'It was a relaxed, low-stakes session.', 'I messed around for a bit before saving and quitting.'],
    ['After a rough stretch, I put the game down.', 'Nothing seemed to go my way, so I stepped away.', 'I wasn’t really feeling it and closed it early.'],
  ],
  music: [
    ['I found a passage I wanted to hear again.', 'A couple of tracks hit the exact right mood.', 'I ended up listening straight through without checking the clock.'],
    ['The music helped me settle into the afternoon.', 'It was an easy, uplifting listen.', 'It lifted my mood more than I expected.'],
    ['I let the music play in the background.', 'It filled the room nicely while I relaxed.', 'It was pleasant enough without demanding much attention.'],
    ['The sound just didn’t fit my mood.', 'I skipped through a few tracks and switched it off.', 'Nothing really landed today, so I stopped listening.'],
  ],
  concert: [
    ['The live sound made the whole room feel different.', 'The crowd’s energy carried the entire set.', 'It was one of those performances you remember for a long time.'],
    ['I enjoyed hearing the set live.', 'The atmosphere made the evening feel special.', 'The band sounded sharp and kept the crowd engaged.'],
    ['I listened from the back and kept the outing short.', 'It was a nice night out, even if the set felt brief.', 'I took in a few songs and headed home early.'],
    ['I had trouble hearing clearly from my spot.', 'The crowd felt cramped and it was hard to settle in.', 'The sound mix felt off and I left before the encore.'],
  ],
  museum: [
    ['An exhibit made me stop and look twice.', 'One gallery held my attention far longer than I planned.', 'I left feeling genuinely inspired by what was on display.'],
    ['I found a few pieces worth spending time with.', 'The layout made it an easy, rewarding visit.', 'A couple of displays gave me plenty to think about.'],
    ['I wandered through at my own pace.', 'It was a calm way to spend part of the afternoon.', 'I took a slow loop through the main rooms and headed out.'],
    ['The exhibition was smaller than I had expected.', 'The rooms were crowded and hard to enjoy properly.', 'Nothing on display quite grabbed me today.'],
  ],
  'local-event': [
    ['I found a part of the program I was glad I stayed for.', 'The neighborhood energy made the whole outing feel lively.', 'It turned out to be much more memorable than I expected.'],
    ['I enjoyed spending time around the neighborhood.', 'There was plenty to take in and a warm atmosphere.', 'It was a cheerful change of scenery.'],
    ['I walked around briefly and took in the scene.', 'It was pleasant to browse for a little while.', 'I did a quick loop and headed back home.'],
    ['The outing felt busier than I was in the mood for.', 'The lines dragged on and I called it an early day.', 'It was louder and less organized than I expected.'],
  ],
};
const outcomeOrder = ['favorite', 'enjoyed', 'quiet', 'disappointed'] as const;
export const recreationOutcome = (score: number): EntertainmentOutcome => score >= 72 ? 'favorite' : score >= 54 ? 'enjoyed' : score >= 33 ? 'quiet' : 'disappointed';

const gameScenes: Readonly<Partial<Record<string, OutcomeLines>>> = {
  puzzle: [
    ['I solved a puzzle that had stumped me for a while.', 'Everything finally clicked together on a tough board.'],
    ['I worked out a satisfying solution.', 'A few clever rounds kept my mind engaged.'],
    ['I worked through a few puzzles at my own pace.', 'I did a couple of easy boards to unwind.'],
    ['After getting stuck again, I put the puzzle down.', 'I hit a wall on the same level and walked away.'],
  ],
  sports: [
    ['I clinched a close match right at the end.', 'A late comeback made the whole session worth it.'],
    ['I enjoyed a couple of close matches.', 'The games stayed competitive and fun.'],
    ['I played a short casual match.', 'I ran through a quick exhibition game to pass the time.'],
    ['I lost a few matches and decided to take a break.', 'Nothing went right on the scoreboard, so I called it quits.'],
  ],
  racing: [
    ['I finally beat a difficult race.', 'I nailed the final lap and took first by a hair.'],
    ['I found a course I enjoyed.', 'A few clean laps got me into a nice rhythm.'],
    ['I played a few casual races.', 'I took a couple of relaxed laps without worrying about times.'],
    ['I kept missing turns and decided to stop.', 'After another messy crash, I put the controller down.'],
  ],
  'role-playing': [
    ['One choice in the story stuck with me.', 'A twist in the quest completely pulled me in.'],
    ['I got absorbed in the characters and the story.', 'Exploring a new area made the hours fly by.'],
    ['I spent some time exploring at my own pace.', 'I cleared a few side errands and saved my progress.'],
    ['The story dragged and I lost interest.', 'I got tired of backtracking and closed the game.'],
  ],
  sandbox: [
    ['I got carried away building something I was proud of.', 'A rough idea turned into my favorite build yet.'],
    ['I enjoyed building at my own pace.', 'Tinkering with a new layout was genuinely relaxing.'],
    ['I explored without much of a plan.', 'I gathered a few materials and wandered around for a bit.'],
    ['My build kept going wrong and I moved on.', 'Nothing lined up the way I pictured, so I gave it a rest.'],
  ],
};
const article = (text: string) => /^[aeiou]/.test(text) ? 'an' : 'a';

function introduction(life: Life, activity: EntertainmentActivity, option: EntertainmentOption, random: ReturnType<typeof skillRandom>) {
  const place = life.travel?.active ? 'where I was staying' : life.property.residence === 'family' ? 'at the family home' : 'at home';
  const content = option.theme.toLowerCase();
  switch (activity) {
    case 'movie': {
      const kind = option.ref === 'animation' ? 'an animated' : `${article(content)} ${content}`;
      return random.pick([`I watched ${kind} movie ${place}.`, `I put on ${kind} film ${place}.`, `I settled in for ${kind} movie ${place}.`]);
    }
    case 'series': return random.pick([`I watched ${article(content)} ${content} ${place}.`, `I caught up on ${article(content)} ${content} ${place}.`]);
    case 'documentary': return random.pick([`I watched a documentary about ${content} ${place}.`, `I put on a ${content} documentary ${place}.`]);
    case 'sports': return random.pick([`I watched a ${content} event ${place}.`, `I tuned into ${article(content)} ${content} broadcast ${place}.`]);
    case 'games': return random.pick([`I spent some time with ${article(content)} ${content} game.`, `I loaded up ${article(content)} ${content} game for a while.`]);
    case 'music': return random.pick([`I listened to some ${content}.`, `I put on some ${content} and took a breather.`]);
    default: return random.pick([`I went to ${option.title} at ${option.venue!} in ${option.city}.`, `I stopped by ${option.title} at ${option.venue!}.`]);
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
  const gain = grade === 0 ? Math.ceil(3 * benefit) : grade === 1 ? Math.ceil(2 * benefit) : grade === 3 ? (benefit > 0 ? -1 : 0) : 0;
  const relief = grade < 2 ? -Math.ceil((action.activity === 'music' ? 3 : 2) * benefit) : grade === 3 && !option.venue && benefit > 0 ? 1 : 0;
  const learning = benefit === 1 && grade === 0 && (action.activity === 'documentary' || action.activity === 'museum') && random.next() < .35;
  const detail: EntertainmentReceipt = { kind: 'entertainment', activity: action.activity, ref: option.ref, city: option.city, sequence };
  const story = action.activity === 'games' ? gameScenes[option.ref] ?? followups.games : followups[action.activity];
  const line = random.pick(story[grade]);
  const open = introduction(life, action.activity, option, random);
  const text = random.next() < .36 ? `${line} ${open}` : `${open} ${line}`;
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
