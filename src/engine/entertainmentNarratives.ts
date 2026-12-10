import { cinemaFilmMeta } from '../data/cinemaNarratives.ts';
import type { CinemaInterestGenre, CinemaNarrativeGenre, CinemaTag } from '../data/cinemaNarratives.ts';
import { documentaryCatalog } from '../data/documentaryCatalog.ts';
import type { DocumentaryGenre, DocumentaryReference, DocumentaryTag } from '../data/documentaryCatalog.ts';
import type { homeEntertainment } from '../data/entertainment.ts';
import { countryOf } from '../data/geography.ts';
import { gamesCatalog } from '../data/gamesCatalog.ts';
import type { GameGenre, GameReference, GameTag } from '../data/gamesCatalog.ts';
import { musicCatalog } from '../data/musicCatalog.ts';
import type { MusicGenre, MusicReference, MusicTag } from '../data/musicCatalog.ts';
import type { SkillId } from '../data/skills.ts';
import { sportsCatalog } from '../data/sportsCatalog.ts';
import type { SportGenre, SportReference } from '../data/sportsCatalog.ts';
import { tvSeriesCatalog } from '../data/tvSeriesCatalog.ts';
import type { SeriesGenre, SeriesTag, TvSeriesReference } from '../data/tvSeriesCatalog.ts';
import { cinemaCatalog, cinemaListing } from './cinema.ts';
import type { EntertainmentOutcome } from './entertainmentTypes.ts';
import { interestAffinity } from './interests.ts';
import type { skillRandom } from './skills.ts';
import type { Life } from './types.ts';

export type HomeMovieGenre = typeof homeEntertainment.movie[number][0];

type Rng = ReturnType<typeof skillRandom>;

const musicSkills: readonly SkillId[] = ['guitar', 'piano', 'violin', 'drums', 'singing'];
const filmSkills: readonly SkillId[] = ['acting', 'writing', 'photography', 'drawing', 'painting'];
const tacticalSkills: readonly SkillId[] = ['chess', 'programming', 'mathematics'];
const sportsSkills: readonly SkillId[] = ['football', 'basketball', 'volleyball', 'tennis', 'running'];

function recentJournalTexts(life: Life, limit = 24) {
  return life.journal.slice(-limit).map((entry) => entry.text);
}

function skillLevel(life: Life, ids: readonly SkillId[]) {
  let best = 0;
  for (const id of ids) {
    const proficiency = life.skills.entries[id]?.proficiency ?? 0;
    const hobbyBoost = life.skills.hobbies.includes(id) ? 15 : 0;
    best = Math.max(best, proficiency + hobbyBoost);
  }
  return best;
}

function isPinnedInterest(life: Life, id: string | undefined) {
  return Boolean(id && life.personalHobbies?.interests[id]?.pinned);
}

function previousOutcome(life: Life, activity: 'music' | 'games' | 'cinema') {
  return life.entertainment?.findLast((entry) => entry.activity === activity)?.outcome;
}

function pickWeighted<T>(items: readonly { item: T; weight: number }[], random: Rng): T {
  const positive = items.filter((entry) => entry.weight > 0);
  if (!positive.length) return items[0]!.item;
  const total = positive.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = random.next() * total;
  for (const entry of positive) {
    roll -= entry.weight;
    if (roll <= 0) return entry.item;
  }
  return positive[positive.length - 1]!.item;
}

function pickFreshLine(candidates: readonly string[], recent: readonly string[], random: Rng) {
  const recentSet = new Set(recent.slice(-14));
  const unseen = candidates.filter((line) => !recentSet.has(line));
  const pool = unseen.length ? unseen : candidates.filter((line) => line !== recent.at(-1));
  return random.pick(pool.length ? pool : candidates);
}

function possessive(name: string) {
  return name.endsWith('s') ? `${name}’` : `${name}’s`;
}

function musicTitlePhrase(ref: MusicReference) {
  if (ref.kind === 'tradition') return ref.title;
  return `${possessive(ref.artist)} “${ref.title}”`;
}

// ============================================================================
// 1. LISTENING TO MUSIC
// ============================================================================

const musicFallbackGenreNames: Record<MusicGenre, string> = {
  pop: 'pop',
  rock: 'rock',
  'hip-hop': 'hip-hop',
  classical: 'classical music',
  jazz: 'jazz',
  electronic: 'electronic music',
  'r-and-b': 'R&B',
  indie: 'indie music',
  country: 'country music',
  traditional: 'traditional folk music',
};

function selectMusicReference(life: Life, genre: MusicGenre, outcome: EntertainmentOutcome, random: Rng) {
  const age = life.character.age;
  const stress = life.character.attributes.stress;
  const currentCountry = countryOf(life.character.city);
  const homeCountry = life.character.nationality ?? life.character.birthCountryId ??
    (life.character.birthCity ? countryOf(life.character.birthCity) : currentCountry);

  let eligible = musicCatalog.filter(
    (entry) => entry.genres.includes(genre) && entry.year <= life.year && age >= entry.minAge,
  );

  if (genre === 'traditional') {
    const local = eligible.filter((entry) => entry.countries?.includes(currentCountry) || entry.countries?.includes(homeCountry));
    const universal = eligible.filter((entry) => !entry.countries?.length);
    if (local.length) eligible = [...local, ...universal];
  }

  if (!eligible.length) return undefined;

  const recent = recentJournalTexts(life, 20);
  const recent10 = recent.slice(-10).join('\n');
  const recent6 = recent.slice(-6).join('\n');

  const nonRepeat = eligible.filter((entry) => !recent10.includes(entry.title));
  const pool = nonRepeat.length ? nonRepeat : eligible.filter((entry) => !recent.slice(-2).join('\n').includes(entry.title));
  const candidates = pool.length ? pool : eligible;

  const hasMusicSkill = skillLevel(life, musicSkills) >= 35;
  const personality = life.character.personality;

  const weighted = candidates.map((entry) => {
    let weight = 10;
    if (recent6.includes(entry.artist)) weight *= 0.25;
    if (genre === 'traditional' && (entry.countries?.includes(currentCountry) || entry.countries?.includes(homeCountry))) {
      weight += 14;
    }
    if (stress >= 55 && (entry.tags.includes('chill') || entry.tags.includes('reflective') || entry.tags.includes('atmospheric'))) {
      weight += 5;
    }
    if (outcome === 'favorite' && (entry.tags.includes('emotional') || entry.tags.includes('upbeat') || entry.tags.includes('classic'))) {
      weight += 3;
    }
    if (hasMusicSkill && (entry.tags.includes('instrumental') || entry.tags.includes('guitar') || entry.tags.includes('production'))) {
      weight += 4;
    }
    if (personality === 'thoughtful' && (entry.tags.includes('reflective') || entry.tags.includes('lyric-driven'))) weight += 3;
    if (personality === 'outgoing' && (entry.tags.includes('upbeat') || entry.tags.includes('groove') || entry.tags.includes('energetic'))) weight += 3;
    if (age >= 50 && entry.tags.includes('classic')) weight += 3;
    return { item: entry, weight };
  });

  return pickWeighted(weighted, random);
}

function buildMusicCandidates(life: Life, genre: MusicGenre, ref: MusicReference, outcome: EntertainmentOutcome): string[] {
  const age = life.character.age;
  const stress = life.character.attributes.stress;
  const affinity = interestAffinity(life, `music:${genre}`);
  const pinned = isPinnedInterest(life, `music:${genre}`);
  const musician = skillLevel(life, musicSkills) >= 35;
  const prev = previousOutcome(life, 'music');
  const phrase = musicTitlePhrase(ref);
  const titleQuoted = ref.kind === 'tradition' ? ref.title : `“${ref.title}”`;
  const isChild = age < 13;
  const isOlder = age >= 55;
  const tags = new Set<MusicTag>(ref.tags);
  const lines: string[] = [];

  if (ref.custom?.[outcome]?.length && (!isChild || ref.minAge <= 10)) {
    lines.push(...ref.custom[outcome]!);
  }

  if (outcome === 'favorite') {
    if (ref.kind === 'song') {
      lines.push(
        `I played ${phrase} on repeat and caught myself humming the melody long after it ended.`,
        `${phrase} came on and hit the exact right note for my mood today.`,
        `I put on ${titleQuoted} by ${ref.artist} with my headphones on and tuned out everything else around me.`,
        `I listened to ${phrase} and ended up replaying it right away just to hear my favorite part again.`,
      );
    } else if (ref.kind === 'album') {
      lines.push(
        `I put on ${phrase} and listened straight through from the opening track without checking the clock.`,
        `I spent the afternoon with ${phrase} playing in my headphones, completely absorbed in every track.`,
        `I revisited ${titleQuoted} by ${ref.artist} and remembered all over again why it stands out so much.`,
        `I queued up ${phrase} expecting to hear a song or two, and ended up staying for the whole album.`,
      );
    } else if (ref.kind === 'piece') {
      lines.push(
        `I sat quietly and listened to ${phrase} from beginning to end, caught up in every shift in tempo.`,
        `I put on ${phrase} and let the phrasing fill the room until everything else faded into the background.`,
        `I listened to ${phrase} with my eyes closed for a while and felt genuinely moved by the arrangement.`,
      );
    } else {
      lines.push(
        `I spent the afternoon listening to ${ref.title}, drawn in by the warmth and rhythm of the instruments.`,
        `I put on ${ref.title} and felt an immediate, grounding sense of familiarity as the melodies unfolded.`,
        `I listened closely to ${ref.title} and appreciated every subtle transition in the ensemble.`,
      );
    }

    if (tags.has('guitar')) {
      lines.push(`I turned up ${phrase} and let the guitar lines carry the whole afternoon.`);
    }
    if (tags.has('groove') || tags.has('upbeat')) {
      lines.push(`${phrase} came on, and I couldn’t stop tapping my foot along to the rhythm.`);
    }
    if (tags.has('lyric-driven') || tags.has('storytelling')) {
      lines.push(`I listened closely to ${phrase}, catching small details in the songwriting I had missed before.`);
    }
    if (tags.has('atmospheric') || tags.has('reflective')) {
      lines.push(`I listened to ${phrase} while looking out the window and lost myself completely in the atmosphere.`);
    }
    if (musician) {
      lines.push(
        `Listening to ${phrase}, I found myself paying close attention to the arrangement and how every layer locked together.`,
        `I put on ${phrase} and couldn’t help admiring the musicianship and subtle production choices throughout.`,
      );
    }
    if (stress >= 55) {
      lines.push(`Putting on ${phrase} was the first thing all week that genuinely helped my shoulders drop.`);
    }
    if (pinned || (affinity !== undefined && affinity >= 70)) {
      lines.push(`I queued up ${phrase} and enjoyed every second—it reminded me why I keep coming back to this sound.`);
    }
    if (isChild) {
      lines.push(`I listened to ${phrase} and kept bouncing along to the beat the whole time.`);
    }
    if (isOlder && life.year - ref.year >= 25) {
      lines.push(`Hearing ${phrase} again brought back a rush of memories, and it sounded just as vivid as ever.`);
    }
  } else if (outcome === 'enjoyed') {
    if (ref.kind === 'song') {
      lines.push(
        `I listened to ${phrase} and found it lifted my spirits more than I expected.`,
        `I put on ${titleQuoted} by ${ref.artist} while taking a breather and enjoyed every minute of it.`,
        `I queued up ${phrase} and ended up listening to a few more tracks by ${ref.artist} right afterward.`,
      );
    } else if (ref.kind === 'album') {
      lines.push(
        `I spent some time with ${phrase} and discovered a couple of tracks I liked even more than the singles.`,
        `I played ${phrase} while unwinding and liked how smoothly one song flowed into the next.`,
        `I revisited ${titleQuoted} by ${ref.artist} and enjoyed settling into its familiar groove.`,
      );
    } else if (ref.kind === 'piece') {
      lines.push(
        `I put on ${phrase} for a calm stretch of the afternoon and felt noticeably more centered afterward.`,
        `I listened to ${phrase} while relaxing and admired how cleanly the melody carried the room.`,
      );
    } else {
      lines.push(
        `I put on ${ref.title} and enjoyed the steady, welcoming atmosphere it brought into the room.`,
        `I listened to ${ref.title} for a while and found the traditional instrumentation genuinely refreshing.`,
      );
    }

    if (tags.has('vocal')) {
      lines.push(`I played ${phrase} and was struck by how effortlessly the vocals carried the track.`);
    }
    if (tags.has('production')) {
      lines.push(`I listened to ${phrase} on headphones and picked up on neat production touches in the background.`);
    }
    if (stress >= 55) {
      lines.push(`I put on ${phrase} to step away from everything on my mind, and it gave me a welcome breather.`);
    }
    if (musician) {
      lines.push(`I listened to ${phrase} and found myself mentally tracing the tempo and chord progression.`);
    }
    if (prev === 'disappointed') {
      lines.push(`Putting on ${phrase} went much better than my last listening session—it actually clicked right away.`);
    }
    if (isChild) {
      lines.push(`I listened to ${phrase} and hummed along while drawing and relaxing.`);
    }
  } else if (outcome === 'quiet') {
    lines.push(
      `I let ${phrase} play softly in the background while I relaxed and barely noticed the time passing.`,
      `I put on ${phrase} for a quiet stretch—it kept me pleasant company without demanding much focus.`,
      `I listened to ${phrase} while staring out the window and let my thoughts wander for a bit.`,
      `I queued up ${phrase} for a low-key afternoon; it sounded nice, though nothing stood out dramatically.`,
    );
    if (stress >= 55) {
      lines.push(`I kept ${phrase} playing at a low volume just to take the edge off a busy mind.`);
    }
    if (ref.kind === 'album') {
      lines.push(`I made it through half of ${phrase} in the background before pausing to do something else.`);
    }
  } else {
    // disappointed
    lines.push(
      `I put on ${phrase}, but it just didn’t match my mood today, so I switched it off early.`,
      `I tried getting into ${phrase}, yet my attention kept drifting and I ended up skipping ahead.`,
      `I listened to part of ${phrase} before realizing I wasn’t really in the headspace for it today.`,
      `I gave ${phrase} a fair listen, though it felt repetitive today and I stopped halfway through.`,
    );
    if (affinity !== undefined && affinity < 40) {
      lines.push(`I put on ${phrase} to give it another chance, but it still wasn’t really my kind of sound.`);
    }
    if (tags.has('energetic')) {
      lines.push(`${phrase} felt a little too loud and intense for the mood I was in, so I turned it down and stopped.`);
    }
  }

  return lines;
}

export function buildMusicNarrative(life: Life, genre: MusicGenre, outcome: EntertainmentOutcome, random: Rng): string {
  const recent = recentJournalTexts(life, 20);
  const ref = selectMusicReference(life, genre, outcome, random);
  if (!ref) {
    const label = musicFallbackGenreNames[genre];
    const fallback: Record<EntertainmentOutcome, readonly string[]> = {
      favorite: [
        `I spent the afternoon immersed in ${label}, replaying a favorite track until the melody stuck in my head.`,
        `I put on a curated ${label} playlist with headphones on and completely lost track of the afternoon.`,
      ],
      enjoyed: [
        `I queued up some ${label} while unwinding and found a few tracks that noticeably lifted my mood.`,
        `I listened to a handful of ${label} recordings and enjoyed settling into the rhythm.`,
      ],
      quiet: [
        `I let some ${label} play softly in the background while I took a quiet breather.`,
        `I put on a gentle mix of ${label}—pleasant enough company for an unhurried hour.`,
      ],
      disappointed: [
        `I skipped through several ${label} tracks, but none of them matched my mood today.`,
        `I tried listening to ${label} for a while before realizing I wasn’t in the headspace for it.`,
      ],
    };
    return pickFreshLine(fallback[outcome], recent, random);
  }
  const candidates = buildMusicCandidates(life, genre, ref, outcome);
  return pickFreshLine(candidates, recent, random);
}

// ============================================================================
// 2. PLAYING VIDEO GAMES
// ============================================================================

const gameFallbackGenreNames: Record<GameGenre, string> = {
  puzzle: 'puzzle',
  adventure: 'adventure',
  racing: 'racing',
  sports: 'sports',
  simulation: 'simulation',
  sandbox: 'sandbox',
  'role-playing': 'role-playing',
  strategy: 'strategy',
  action: 'action',
  horror: 'horror',
};

function selectGameReference(life: Life, genre: GameGenre, outcome: EntertainmentOutcome, random: Rng) {
  const age = life.character.age;
  const eligible = gamesCatalog.filter(
    (entry) => entry.genres.includes(genre) && entry.year <= life.year && age >= entry.minAge,
  );
  if (!eligible.length) return undefined;

  const recent = recentJournalTexts(life, 20);
  const recent10 = recent.slice(-10).join('\n');
  const nonRepeat = eligible.filter((entry) => !recent10.includes(entry.title));
  const pool = nonRepeat.length ? nonRepeat : eligible.filter((entry) => !recent.slice(-2).join('\n').includes(entry.title));
  const candidates = pool.length ? pool : eligible;

  const stress = life.character.attributes.stress;
  const personality = life.character.personality;
  const skilledTactician = skillLevel(life, tacticalSkills) >= 35;

  const weighted = candidates.map((entry) => {
    let weight = 10;
    if (stress >= 55 && (entry.tags.includes('farming') || entry.tags.includes('life-sim') || entry.tags.includes('building'))) {
      weight += 5;
    }
    if (skilledTactician && (entry.tags.includes('tactics') || entry.tags.includes('puzzle-logic') || entry.tags.includes('grand-strategy'))) {
      weight += 4;
    }
    if (personality === 'thoughtful' && (entry.tags.includes('story') || entry.tags.includes('choices') || entry.tags.includes('puzzle-logic'))) {
      weight += 3;
    }
    if (personality === 'outgoing' && entry.mode !== 'single') weight += 3;
    if (outcome === 'favorite' && entry.custom?.favorite?.length) weight += 2;
    return { item: entry, weight };
  });

  return pickWeighted(weighted, random);
}

function buildGameCandidates(life: Life, genre: GameGenre, game: GameReference, outcome: EntertainmentOutcome): string[] {
  const age = life.character.age;
  const stress = life.character.attributes.stress;
  const affinity = interestAffinity(life, `games:${genre}`);
  const tacticalSkill = skillLevel(life, tacticalSkills);
  const sportSkill = skillLevel(life, sportsSkills);
  const isSkilled = tacticalSkill >= 40 || (genre === 'sports' && sportSkill >= 40) || (affinity !== undefined && affinity >= 70);
  const prev = previousOutcome(life, 'games');
  const isChild = age < 13;
  const canMulti = game.mode === 'multi' || game.mode === 'both';
  const tags = new Set<GameTag>(game.tags);
  const lines: string[] = [];

  if (game.custom?.[outcome]?.length) {
    lines.push(...game.custom[outcome]!);
  }

  if (outcome === 'favorite') {
    if (tags.has('boss')) {
      lines.push(`I played ${game.title} and finally beat a tough boss that had been blocking my progress.`);
    }
    if (tags.has('story')) {
      lines.push(
        `I got completely hooked on the storyline in ${game.title} and hit a twist I genuinely didn’t see coming.`,
        `I played ${game.title} for a couple of hours and stayed completely wrapped up in its characters and story.`,
      );
    }
    if (tags.has('open-world')) {
      lines.push(`I explored a brand-new region in ${game.title} and completely lost track of time following side discoveries.`);
    }
    if (tags.has('combat') || tags.has('combo')) {
      lines.push(`Everything finally clicked with the combat timing in ${game.title}, making every encounter feel effortless.`);
    }
    if (tags.has('shooter') && canMulti) {
      lines.push(`I locked in during a tense match of ${game.title} and swung the final round our way.`);
    }
    if (tags.has('fighter') && canMulti) {
      lines.push(`I read my opponent’s habits in ${game.title} and took a tight final round.`);
    }
    if (tags.has('building') || tags.has('city-builder') || tags.has('life-sim')) {
      lines.push(`I got completely carried away designing and refining my layout in ${game.title}—it turned out better than I pictured.`);
    }
    if (tags.has('farming')) {
      lines.push(`I spent a wonderfully relaxing session expanding my farm and planning the next season in ${game.title}.`);
    }
    if (tags.has('puzzle-logic')) {
      lines.push(`I cracked a stubborn puzzle in ${game.title} that had stumped me earlier, and the solution felt ridiculously satisfying.`);
    }
    if (tags.has('track-racing') || tags.has('open-road')) {
      lines.push(`I strung together a clean final lap in ${game.title} and took first place by a fraction of a second.`);
    }
    if (tags.has('team-sport')) {
      lines.push(`I pulled off a late comeback in ${game.title} and sealed the win right before the final whistle.`);
    }
    if (tags.has('tactics') || tags.has('grand-strategy')) {
      lines.push(`My long-term strategy in ${game.title} paid off cleanly, turning a tight situation into a decisive win.`);
    }
    if (tags.has('psychological-horror') || tags.has('jump-scare') || tags.has('hide-and-seek')) {
      lines.push(`I pushed through a nerve-racking chapter of ${game.title} with my heart pounding the entire way.`);
    }
    if (isSkilled) {
      lines.push(`I felt completely in sync with ${game.title}’s mechanics today and pulled off one of my cleanest runs yet.`);
    }
    if (isChild) {
      lines.push(`I had a blast playing ${game.title} and cleared a tricky part I couldn’t beat before.`);
    }
  } else if (outcome === 'enjoyed') {
    lines.push(
      `I spent a fun stretch playing ${game.title}, making steady progress through a couple of missions.`,
      `I loaded up ${game.title} to unwind and quickly got absorbed in how smoothly the mechanics fit together.`,
    );
    if (tags.has('open-world') || tags.has('survival')) {
      lines.push(`I wandered off the beaten path in ${game.title} and stumbled across a hidden spot I hadn’t seen before.`);
    }
    if (tags.has('story') || tags.has('choices')) {
      lines.push(`I played through a compelling chapter of ${game.title} and left eager to see where the story heads next.`);
    }
    if (canMulti) {
      lines.push(`I played a few lively online matches of ${game.title} and came away with a couple of solid wins.`);
    }
    if (tags.has('building') || tags.has('farming') || tags.has('life-sim')) {
      lines.push(`I tinkered away at my setup in ${game.title} and enjoyed watching everything slowly come together.`);
    }
    if (tags.has('puzzle-logic')) {
      lines.push(`I worked through a handful of clever stages in ${game.title}—just tricky enough to keep me grinning.`);
    }
    if (tags.has('track-racing') || tags.has('open-road')) {
      lines.push(`I ran a few clean races in ${game.title} and finally started getting a real feel for the handling.`);
    }
    if (tags.has('team-sport')) {
      lines.push(`I played a couple of close, back-and-forth matches in ${game.title} and had a great time.`);
    }
    if (tags.has('psychological-horror') || tags.has('jump-scare') || tags.has('hide-and-seek')) {
      lines.push(`I crept through a tense section of ${game.title}—creepy enough to keep my palms sweaty without making me quit.`);
    }
    if (stress >= 55) {
      lines.push(`Getting absorbed in ${game.title} for a bit was an easy way to switch my brain off from everything else.`);
    }
    if (prev === 'disappointed') {
      lines.push(`Returning to ${game.title} with a fresh head paid off—I finally got past the stretch that annoyed me last time.`);
    }
  } else if (outcome === 'quiet') {
    lines.push(
      `I played ${game.title} at an unhurried pace for a while before saving and calling it a day.`,
      `I messed around with a few side tasks in ${game.title} without worrying too much about making big progress.`,
      `I spent a relaxed hour learning a few more mechanics in ${game.title} and testing out different approaches.`,
    );
    if (tags.has('open-world') || tags.has('building') || tags.has('farming')) {
      lines.push(`I wandered around ${game.title} gathering supplies and taking in the scenery without much of a plan.`);
    }
    if (canMulti) {
      lines.push(`I played a couple of casual matches in ${game.title} to pass the time and logged off afterward.`);
    }
  } else {
    // disappointed
    lines.push(
      `I hit a frustrating wall in ${game.title} and decided to step away before I got any more annoyed.`,
      `I tried getting into ${game.title}, but it didn’t quite live up to what I expected and I closed it early.`,
    );
    if (tags.has('boss') || tags.has('combat') || tags.has('survival')) {
      lines.push(`I kept mistiming the same encounter in ${game.title} and finally put the controller down for a break.`);
    }
    if (canMulti) {
      lines.push(`I ran into a rough losing streak playing ${game.title} online and decided it was better to log off.`);
    }
    if (tags.has('puzzle-logic') || tags.has('tactics')) {
      lines.push(`I stared at the same stubborn section in ${game.title} until my focus ran out and gave it a rest.`);
    }
    if (tags.has('track-racing') || tags.has('open-road')) {
      lines.push(`I kept botching the same corners in ${game.title} and decided to quit while I was behind.`);
    }
    if (tags.has('team-sport')) {
      lines.push(`Nothing went my way on the scoreboard in ${game.title}, so I turned it off after a couple of rough losses.`);
    }
    if (tags.has('building') || tags.has('city-builder')) {
      lines.push(`My latest layout in ${game.title} turned into a complete mess, so I closed the game and left it for another day.`);
    }
    if (tags.has('psychological-horror') || tags.has('jump-scare') || tags.has('hide-and-seek')) {
      lines.push(`One sudden scare too many in ${game.title} convinced me to turn the lights back on and call it a night.`);
    }
    if (affinity !== undefined && affinity < 40) {
      lines.push(`I gave ${game.title} a fair try, though this style of game just doesn’t seem to click with me.`);
    }
  }

  return lines;
}

export function buildGameNarrative(life: Life, genre: GameGenre, outcome: EntertainmentOutcome, random: Rng): string {
  const recent = recentJournalTexts(life, 20);
  const game = selectGameReference(life, genre, outcome, random);
  if (!game) {
    const label = gameFallbackGenreNames[genre];
    const fallback: Record<EntertainmentOutcome, readonly string[]> = {
      favorite: [`I got completely absorbed in a ${label} game and cleared a tough stretch I had been stuck on.`],
      enjoyed: [`I played a ${label} game for a couple of hours and left in a lighter mood.`],
      quiet: [`I spent a relaxed hour messing around with a ${label} game before saving and quitting.`],
      disappointed: [`After a frustrating stretch in a ${label} game, I put it down and took a break.`],
    };
    return pickFreshLine(fallback[outcome], recent, random);
  }
  const candidates = buildGameCandidates(life, genre, game, outcome);
  return pickFreshLine(candidates, recent, random);
}

// ============================================================================
// 3. WATCHING MOVIES AT THE CINEMA
// ============================================================================

function cinemaOpening(
  title: string,
  venue: string,
  lifeYear: number,
  releaseYear: number | undefined,
  random: Rng,
) {
  const filmAge = releaseYear !== undefined ? lifeYear - releaseYear : 0;
  if (filmAge >= 25) {
    return random.pick([
      `I saw ${title} at a classic film screening at ${venue}.`,
      `I caught a special revival screening of ${title} at ${venue}.`,
      `I went to ${venue} for a classic screening of ${title} on the big screen.`,
      `I watched ${title} during a special anniversary screening at ${venue}.`,
    ]);
  }
  if (filmAge >= 2) {
    return random.pick([
      `I caught a special screening of ${title} at ${venue}.`,
      `I saw ${title} during a returning screening at ${venue}.`,
      `I went to ${venue} to watch ${title} back on the big screen.`,
      `I caught a re-release screening of ${title} at ${venue}.`,
    ]);
  }
  return random.pick([
    `I watched ${title} at ${venue}.`,
    `I saw ${title} on the big screen at ${venue}.`,
    `I went to ${venue} to catch a screening of ${title}.`,
    `I settled in at ${venue} to watch ${title}.`,
  ]);
}

function genreReactions(
  genre: CinemaNarrativeGenre | undefined,
  outcome: EntertainmentOutcome,
  tags: ReadonlySet<CinemaTag>,
  director: string | undefined,
  isFilmBuff: boolean,
  isChild: boolean,
  stress: number,
  affinity: number | undefined,
): string[] {
  const lines: string[] = [];

  if (outcome === 'favorite') {
    switch (genre) {
      case 'action':
        lines.push(
          'The action choreography was razor-sharp, and the pace never let up for a second.',
          'The stunts and sound design on the big screen kept me locked in from the opening scene.',
          'I left the theater buzzing from how well-crafted the set pieces were.',
        );
        break;
      case 'drama':
        lines.push(
          'The final stretch left me sitting in quiet awe as the credits rolled.',
          'The performances felt so grounded and raw that I stayed thinking about the characters all evening.',
          'Its emotional weight crept up on me and hit far harder than I expected.',
        );
        break;
      case 'comedy':
        lines.push(
          'Half the theater was laughing right along with me—my cheeks actually hurt by the credits.',
          'The comedic timing was spotless, and a few scenes caught me completely off guard.',
          'I walked out grinning; it was the hardest I’ve laughed at a movie in a long time.',
        );
        break;
      case 'romance':
        lines.push(
          'The chemistry between the leads felt effortless, and the final scenes lingered with me all the way home.',
          'I was surprised by how deeply the story moved me before the credits even started.',
          'Its warmth and bittersweet moments stayed with me long after leaving the theater.',
        );
        break;
      case 'horror':
        lines.push(
          'I walked out of the cinema feeling genuinely unsettled, still jumping at shadows on the way home.',
          'The tension never really let up, and every quiet moment had the whole room holding its breath.',
          'Its eerie atmosphere worked far better than cheap scares and stuck with me all night.',
        );
        break;
      case 'thriller':
        lines.push(
          'The suspense coiled tighter with every scene, keeping me completely glued to the screen.',
          'I barely blinked during the final act—every turn landed like a punch.',
          'The tension stayed so sharp that I didn’t realize how tightly I was gripping the armrest.',
        );
        break;
      case 'science-fiction':
        lines.push(
          'Seeing a world built on that scale on the big screen completely pulled me in.',
          'I spent the whole trip home turning over its ideas and imagining what came next.',
          'Its mix of big concepts and human emotion made the hours fly right by.',
        );
        break;
      case 'animation':
        lines.push(
          'The animation style was bursting with personality, and the story had far more heart than I expected.',
          'I left the theater smiling—every frame looked like it had been crafted with real care.',
          'I was genuinely surprised by how emotional an animated film could feel on the big screen.',
        );
        break;
      case 'crime':
        lines.push(
          'The writing and performances were magnetic—every conversation felt loaded with tension.',
          'Its gripping pacing and sharp character work held the entire theater spellbound.',
          'It felt like watching a masterclass in tension, atmosphere, and character drama.',
        );
        break;
      case 'mystery':
        lines.push(
          'Trying to piece the clues together kept me hooked, and the payoff tied everything up brilliantly.',
          'Every small detail ended up mattering, and I walked out wanting to rewatch it right away.',
          'The twists kept me guessing all the way through without ever feeling unfair.',
        );
        break;
      case 'fantasy':
        lines.push(
          'The sense of wonder and scale on the big screen swept me completely away.',
          'The world felt so alive and rich that stepping back into the lobby felt jarring.',
          'The sweeping score and adventure left me feeling genuinely inspired.',
        );
        break;
      case 'documentary':
        lines.push(
          'Real life turned out to be far more gripping than fiction—I walked out seeing the subject in a new light.',
          'I stayed in my seat through the credits, still absorbing everything it had shown.',
          'It was deeply moving and left me eager to learn more once I got home.',
        );
        break;
      default:
        lines.push(
          'I stayed thinking about the ending long after the theater lights came back up.',
          'A couple of scenes hit far harder than I expected, and the whole theater went dead quiet.',
          'It was one of those rare screenings where you completely forget the outside world for two hours.',
        );
    }

    if (tags.has('cinematography') || isFilmBuff) {
      lines.push(
        director
          ? `I was captivated by ${possessive(director)} framing and cinematography—every shot looked deliberate.`
          : 'I was captivated by the cinematography and how every shot carried the mood of the scene.',
      );
    }
    if (tags.has('soundtrack')) {
      lines.push('The soundtrack swelled through the theater speakers and elevated every major moment.');
    }
    if (tags.has('acting')) {
      lines.push('The lead performance was extraordinary and carried the emotional core of the entire film.');
    }
    if (isChild) {
      lines.push('It was so exciting on the giant screen that I couldn’t stop talking about my favorite scene afterward.');
    }
  } else if (outcome === 'enjoyed') {
    switch (genre) {
      case 'action':
        lines.push('The set pieces were punchy and kept the whole screening moving at a brisk clip.');
        break;
      case 'comedy':
        lines.push('It landed plenty of genuine laughs and made for a cheerful couple of hours.');
        break;
      case 'horror':
        lines.push('It delivered a solid mix of tension and well-timed scares without overstaying its welcome.');
        break;
      case 'romance':
        lines.push('Its warmth and charm won me over quickly, leaving me in a lighter mood afterward.');
        break;
      case 'science-fiction':
        lines.push('Its visuals and world-building were easy to get lost in for a couple of hours.');
        break;
      case 'animation':
        lines.push('The expressive visuals and playful humor made it an easy, uplifting watch.');
        break;
      case 'mystery':
      case 'thriller':
        lines.push('The steady stream of clues and twists kept me guessing right up to the final reel.');
        break;
      case 'documentary':
        lines.push('The storytelling made the subject genuinely engaging and gave me plenty to think about.');
        break;
      default:
        lines.push('The story pulled me in cleanly, and I left glad I had picked this screening.');
    }
    lines.push(
      'I enjoyed the screening more than I expected and walked out feeling refreshed.',
      'It was an easy, engrossing couple of hours to lose myself in on the big screen.',
    );
    if (tags.has('soundtrack')) {
      lines.push('The score stood out right away—I already made a mental note to look up the soundtrack later.');
    }
    if (isFilmBuff && director) {
      lines.push(`You could feel ${possessive(director)} steady hand in the pacing and framing throughout.`);
    }
    if (stress >= 55) {
      lines.push('Sitting in a dark theater for two hours gave me a welcome break from everything on my mind.');
    }
  } else if (outcome === 'quiet') {
    lines.push(
      'It was a pleasant change of pace, even if it didn’t leave a lasting mark afterward.',
      'I watched it all the way through and admired parts of it, though I walked out feeling fairly neutral.',
      'A few moments stood out, yet the middle stretch drifted a bit before wrapping up.',
      'It passed the afternoon comfortably enough without quite matching the hype I’d heard.',
    );
    if (tags.has('slow-burn')) {
      lines.push('The pacing was noticeably slower than I had expected, though the atmosphere was well put together.');
    }
    if (genre === 'comedy') {
      lines.push('A couple of jokes landed nicely, even if the rest of the film felt fairly predictable.');
    }
    if (genre === 'horror') {
      lines.push('It was atmospheric enough, though a few scares didn’t quite catch me off guard.');
    }
  } else {
    // disappointed
    lines.push(
      'My expectations might have been set too high—I struggled to connect with the story and characters.',
      'The pacing dragged in the second half, and I caught myself checking how much time was left.',
      'By the time the credits rolled, I realized it just wasn’t to my taste and wished I’d picked something else.',
    );
    if (genre === 'horror') {
      lines.push('It was supposed to be terrifying, yet half the audience kept laughing at the jump scares.');
    } else if (genre === 'comedy') {
      lines.push('Most of the jokes fell flat in the room, and the silence between punchlines got awkward.');
    } else if (genre === 'action') {
      lines.push('The spectacle felt noisy without giving me much reason to care about who came out on top.');
    } else if (genre === 'drama' || genre === 'romance') {
      lines.push('It looked promising on paper, yet I struggled to connect with the characters from the start.');
    }
    if (affinity !== undefined && affinity < 40) {
      lines.push('I thought seeing it in a theater might win me over, but this kind of movie still isn’t really for me.');
    }
  }

  return lines;
}

export function buildCinemaNarrative(
  life: Life,
  filmId: string,
  title: string,
  releaseYear: number | undefined,
  venue: string,
  outcome: EntertainmentOutcome,
  random: Rng,
  fallbackGenre?: string,
): string {
  const recent = recentJournalTexts(life, 20);
  const meta = Object.hasOwn(cinemaFilmMeta, filmId) ? cinemaFilmMeta[filmId] : undefined;
  const genre = meta?.narrativeGenre ?? (fallbackGenre as CinemaNarrativeGenre | undefined);
  const tags = new Set<CinemaTag>(meta?.tags ?? []);
  const primaryInterest = meta?.genres[0] ? `movie:${meta.genres[0]}` : fallbackGenre ? `movie:${fallbackGenre}` : undefined;
  const affinity = interestAffinity(life, primaryInterest);
  const isFilmBuff = skillLevel(life, filmSkills) >= 35 || isPinnedInterest(life, primaryInterest) || (affinity !== undefined && affinity >= 70);
  const isChild = life.character.age < 13;
  const stress = life.character.attributes.stress;

  const opening = cinemaOpening(title, venue, life.year, releaseYear, random);
  const reactions = [
    ...(meta?.custom?.[outcome] ?? []),
    ...genreReactions(genre, outcome, tags, meta?.director, isFilmBuff, isChild, stress, affinity),
  ];

  const candidates = reactions.map((reaction) => `${opening} ${reaction}`);
  return pickFreshLine(candidates, recent, random);
}

// ============================================================================
// 4. WATCH A MOVIE (AT HOME — REUSES cinemaCatalog.json + cinemaFilmMeta)
// ============================================================================

const homePlace = (life: Life) =>
  life.travel?.active ? 'where I was staying' : life.property.residence === 'family' ? 'at the family home' : 'at home';

const homeMovieFallbackLabels: Record<HomeMovieGenre, string> = {
  animation: 'animated',
  adventure: 'adventure',
  comedy: 'comedy',
  action: 'action',
  drama: 'drama',
  mystery: 'mystery',
  romance: 'romance',
  'science-fiction': 'science fiction',
  horror: 'horror',
};

function selectHomeMovie(life: Life, genre: HomeMovieGenre, outcome: EntertainmentOutcome, random: Rng) {
  const age = life.character.age;
  // Conservative age filtering: only select films with verified genre + minAge metadata.
  const eligible = cinemaCatalog.flatMap((film) => {
    const meta = Object.hasOwn(cinemaFilmMeta, film.id) ? cinemaFilmMeta[film.id] : undefined;
    if (!meta || !meta.genres.includes(genre as CinemaInterestGenre)) return [];
    if (film.year > life.year || age < meta.minAge) return [];
    return [{ film, meta }];
  });
  if (!eligible.length) return undefined;

  const recent = recentJournalTexts(life, 24);
  const recent12 = recent.slice(-12).join('\n');
  const nonRepeat = eligible.filter(({ film }) => !recent12.includes(film.title));
  const pool = nonRepeat.length ? nonRepeat : eligible.filter(({ film }) => !recent.slice(-2).join('\n').includes(film.title));
  const candidates = pool.length ? pool : eligible;

  const stress = life.character.attributes.stress;
  const isFilmBuff = skillLevel(life, filmSkills) >= 35;

  const weighted = candidates.map((entry) => {
    let weight = 10;
    if (entry.meta.homeCustom?.[outcome]?.length) weight += 4;
    if (stress >= 55 && (entry.meta.tags.includes('crowd-laugh') || entry.meta.tags.includes('animated-craft'))) weight += 4;
    if (isFilmBuff && (entry.meta.tags.includes('cinematography') || entry.meta.tags.includes('acting'))) weight += 3;
    if (age < 12 && entry.meta.minAge <= 6) weight += 6;
    return { item: entry, weight };
  });

  return pickWeighted(weighted, random);
}

function homeMovieReactions(
  genre: HomeMovieGenre,
  title: string,
  place: string,
  outcome: EntertainmentOutcome,
  tags: ReadonlySet<CinemaTag>,
  director: string | undefined,
  isFilmBuff: boolean,
  isChild: boolean,
  stress: number,
  affinity: number | undefined,
): string[] {
  const lines: string[] = [];

  if (outcome === 'favorite') {
    switch (genre) {
      case 'animation':
        lines.push(
          `I watched ${title} ${place} and was charmed by how much warmth and craft went into every scene.`,
          `I put on ${title} and was surprised by how genuinely moving an animated story could feel.`,
          `I settled in ${place} with ${title} and grinned through nearly the entire runtime.`,
        );
        break;
      case 'adventure':
        lines.push(
          `I spent the afternoon watching ${title} ${place} and got completely swept up in its sense of adventure.`,
          `I put on ${title} and didn’t reach for my phone once—the journey pulled me straight in.`,
          `I watched ${title} ${place} and felt a genuine rush of excitement all the way to the finale.`,
        );
        break;
      case 'comedy':
        lines.push(
          `I watched ${title} ${place} and ended up laughing far harder than I expected.`,
          `I put on ${title}, and its sharp jokes turned my entire evening around.`,
          `I watched ${title} ${place}—several scenes caught me completely off guard and left me grinning.`,
        );
        break;
      case 'action':
        lines.push(
          `I put on ${title} ${place} and got completely locked into its tight pacing and action choreography.`,
          `I watched ${title} and barely got a moment to catch my breath before the credits rolled.`,
          `I settled in with ${title} ${place}, impressed by how cleanly every set piece built on the last.`,
        );
        break;
      case 'drama':
        lines.push(
          `I watched ${title} ${place} and sat quietly for a minute after the credits rolled, still thinking about it.`,
          `I spent the evening watching ${title}; its grounded performances and quieter moments stayed with me afterward.`,
          `I watched ${title} ${place} and found its emotional core hitting far harder than I expected.`,
        );
        break;
      case 'mystery':
        lines.push(
          `I watched ${title} ${place} and spent the whole evening trying to connect every clue before the reveal.`,
          `I put on ${title} and immediately started replaying earlier scenes in my head once the truth came out.`,
          `I watched ${title} ${place}—every twist felt earned and kept me guessing right to the end.`,
        );
        break;
      case 'romance':
        lines.push(
          `I watched ${title} ${place} and found myself completely invested in the chemistry between the leads.`,
          `I spent the evening watching ${title}, lingering on its bittersweet moments long after it finished.`,
          `I put on ${title} ${place} and was surprised by how warmly the story stayed with me afterward.`,
        );
        break;
      case 'science-fiction':
        lines.push(
          `I watched ${title} ${place} and spent the rest of the evening turning over its ideas.`,
          `I put on ${title} and became completely absorbed by the world it built and the questions it raised.`,
          `I watched ${title} ${place}, fascinated by how effortlessly it balanced big concepts with human stakes.`,
        );
        break;
      case 'horror':
        lines.push(
          `I watched ${title} ${place} with the lights dimmed—the quiet afterward felt strangely tense.`,
          `I put on ${title} ${place} and kept checking the hallway long after the credits ended.`,
          `I watched ${title}; its creeping atmosphere got under my skin far more than cheap scares ever could.`,
        );
        break;
    }
    if (tags.has('soundtrack')) {
      lines.push(`I put on ${title} ${place} and caught myself humming its soundtrack long after the credits rolled.`);
    }
    if (tags.has('cinematography') || isFilmBuff) {
      lines.push(
        director
          ? `I watched ${title} ${place} and admired ${possessive(director)} eye for framing, pacing, and visual storytelling.`
          : `I watched ${title} ${place} and found myself admiring the cinematography and pacing throughout.`,
      );
    }
    if (tags.has('acting')) {
      lines.push(`I watched ${title} ${place} and was blown away by the lead performance carrying every quiet beat.`);
    }
    if (isChild) {
      lines.push(`I watched ${title} ${place} and loved it so much I wanted to tell everyone about my favorite part.`);
    }
  } else if (outcome === 'enjoyed') {
    lines.push(
      `I watched ${title} ${place} and enjoyed how smoothly the story drew me in.`,
      `I put on ${title} to unwind ${place} and ended up enjoying it more than I expected.`,
      `I settled in ${place} for ${title}—it made for a genuinely engaging couple of hours.`,
    );
    if (tags.has('soundtrack')) {
      lines.push(`I watched ${title} ${place} and liked both the story and its memorable score.`);
    }
    if (stress >= 55) {
      lines.push(`Putting on ${title} ${place} gave me a welcome couple of hours away from everything on my mind.`);
    }
    if (director && isFilmBuff) {
      lines.push(`I watched ${title} ${place} and appreciated ${possessive(director)} steady storytelling from start to finish.`);
    }
  } else if (outcome === 'quiet') {
    lines.push(
      `I put on ${title} during a quiet evening ${place}. Parts of it held my attention, though I wasn’t deeply invested.`,
      `I watched ${title} ${place} at a relaxed pace; it was pleasant company without leaving a lasting impression.`,
      `I left ${title} playing ${place} while unwinding—well made enough, though it felt fairly low-key today.`,
    );
    if (tags.has('slow-burn')) {
      lines.push(`I watched ${title} ${place}; its deliberate pace matched a quiet mood, even if nothing hit too hard.`);
    }
  } else {
    // disappointed
    lines.push(
      `I watched ${title} ${place}, but its pacing dragged and I struggled to connect with the characters.`,
      `I put on ${title} ${place} with high hopes, yet it wasn’t really what I was in the mood for today.`,
      `I tried getting into ${title} ${place}, only to catch myself checking how much time was left halfway through.`,
    );
    if (genre === 'horror') {
      lines.push(`I put on ${title} ${place} expecting real tension, yet it felt more predictable than frightening.`);
    } else if (genre === 'comedy') {
      lines.push(`I watched ${title} ${place}, though most of the jokes fell flat for me today.`);
    }
    if (affinity !== undefined && affinity < 40) {
      lines.push(`I gave ${title} a fair try ${place}, though this kind of film still isn’t really my taste.`);
    }
  }

  return lines;
}

export function buildHomeMovieNarrative(life: Life, genre: HomeMovieGenre, outcome: EntertainmentOutcome, random: Rng): string {
  const recent = recentJournalTexts(life, 20);
  const place = homePlace(life);
  const pick = selectHomeMovie(life, genre, outcome, random);
  if (!pick) {
    const label = homeMovieFallbackLabels[genre];
    const art = /^[aeiou]/.test(label) ? 'an' : 'a';
    const fallback: Record<EntertainmentOutcome, readonly string[]> = {
      favorite: [`I watched ${art} ${label} film ${place}, and the ending stayed with me long after the credits rolled.`],
      enjoyed: [`I put on ${art} ${label} movie ${place} and got easily caught up in the story.`],
      quiet: [`I watched ${art} ${label} film ${place}—pleasant enough company for a quiet evening.`],
      disappointed: [`I put on ${art} ${label} movie ${place}, but it never quite clicked with my mood.`],
    };
    return pickFreshLine(fallback[outcome], recent, random);
  }

  const { film, meta } = pick;
  const affinity = interestAffinity(life, `movie:${genre}`);
  const isFilmBuff = skillLevel(life, filmSkills) >= 35 || isPinnedInterest(life, `movie:${genre}`) || (affinity !== undefined && affinity >= 70);
  const isChild = life.character.age < 13;
  const stress = life.character.attributes.stress;
  const tags = new Set<CinemaTag>(meta.tags);

  const candidates = [
    ...(meta.homeCustom?.[outcome] ?? []),
    ...homeMovieReactions(genre, film.title, place, outcome, tags, meta.director, isFilmBuff, isChild, stress, affinity),
  ];
  return pickFreshLine(candidates, recent, random);
}

// ============================================================================
// 5. WATCH A TV SERIES
// ============================================================================

const seriesFallbackLabels: Record<SeriesGenre, string> = {
  animation: 'animated series',
  comedy: 'comedy series',
  drama: 'drama series',
  mystery: 'mystery series',
  reality: 'reality show',
};

function selectTvSeries(life: Life, genre: SeriesGenre, outcome: EntertainmentOutcome, random: Rng) {
  const age = life.character.age;
  const eligible = tvSeriesCatalog.filter(
    (entry) => entry.genres.includes(genre) && entry.year <= life.year && age >= entry.minAge,
  );
  if (!eligible.length) return undefined;

  const recent = recentJournalTexts(life, 24);
  const recent12 = recent.slice(-12).join('\n');
  const nonRepeat = eligible.filter((entry) => !recent12.includes(entry.title));
  const pool = nonRepeat.length ? nonRepeat : eligible.filter((entry) => !recent.slice(-2).join('\n').includes(entry.title));
  const candidates = pool.length ? pool : eligible;

  const stress = life.character.attributes.stress;
  const personality = life.character.personality;

  const weighted = candidates.map((entry) => {
    let weight = 10;
    if (entry.custom?.[outcome]?.length) weight += 4;
    if (stress >= 55 && (entry.tags.includes('comfort') || entry.tags.includes('humor'))) weight += 5;
    if (personality === 'thoughtful' && (entry.tags.includes('character-arc') || entry.tags.includes('mystery-clues'))) weight += 3;
    if (personality === 'curious' && (entry.tags.includes('investigation') || entry.tags.includes('world-building'))) weight += 3;
    if (age < 12 && entry.minAge <= 6) weight += 6;
    return { item: entry, weight };
  });

  return pickWeighted(weighted, random);
}

function seriesCandidates(life: Life, genre: SeriesGenre, series: TvSeriesReference, outcome: EntertainmentOutcome): string[] {
  const place = homePlace(life);
  const stress = life.character.attributes.stress;
  const affinity = interestAffinity(life, `series:${genre}`);
  const isChild = life.character.age < 13;
  const tags = new Set<SeriesTag>(series.tags);
  const lines: string[] = [];

  if (series.custom?.[outcome]?.length) {
    lines.push(...series.custom[outcome]!);
  }

  if (outcome === 'favorite') {
    lines.push(
      `I watched a few episodes of ${series.title} ${place} and found it almost impossible to stop after just one.`,
      `I spent the evening caught up in ${series.title}—the pacing and characters completely pulled me in.`,
    );
    if (tags.has('character-arc')) {
      lines.push(`I watched ${series.title} and grew surprisingly invested in how its characters evolved over a couple of episodes.`);
    }
    if (tags.has('chemistry')) {
      lines.push(`I put on ${series.title} and loved the effortless chemistry between the cast from start to finish.`);
    }
    if (tags.has('cliffhanger')) {
      lines.push(`An unexpected cliffhanger in ${series.title} left me immediately wanting to queue up another episode.`);
    }
    if (tags.has('humor')) {
      lines.push(`I watched a couple of episodes of ${series.title} and laughed out loud more times than I could count.`);
    }
    if (tags.has('mystery-clues') || tags.has('investigation')) {
      lines.push(`I watched ${series.title} and spent the whole episode piecing clues together and second-guessing every suspect.`);
    }
    if (tags.has('competition')) {
      lines.push(`I got completely wrapped up in ${series.title}, rooting for my favorite contestant through every challenge.`);
    }
    if (tags.has('comfort')) {
      lines.push(`I revisited ${series.title} ${place}, and its warm, familiar rhythm made the whole evening feel brighter.`);
    }
    if (tags.has('intense')) {
      lines.push(`I watched ${series.title} with my full attention—the tension barely eased up for a second.`);
    }
    if (isChild) {
      lines.push(`I watched ${series.title} ${place} and wished the episode didn’t have to end so soon.`);
    }
  } else if (outcome === 'enjoyed') {
    lines.push(
      `I caught an episode of ${series.title} ${place} and enjoyed seeing where the story went next.`,
      `I watched a couple of episodes of ${series.title}—a few strong character moments flew right by.`,
      `I put on ${series.title} to unwind ${place} and left looking forward to watching more later.`,
    );
    if (tags.has('humor') || tags.has('comfort')) {
      lines.push(`Putting on ${series.title} gave me a few easy laughs and lifted my mood right away.`);
    }
    if (tags.has('competition')) {
      lines.push(`I watched an episode of ${series.title} and had fun guessing who would come out ahead in the challenge.`);
    }
    if (stress >= 55) {
      lines.push(`Catching up on ${series.title} ${place} was an easy, welcome distraction from a busy mind.`);
    }
  } else if (outcome === 'quiet') {
    lines.push(
      `I put on an episode of ${series.title} in the background ${place} while relaxing for an hour.`,
      `I watched one episode of ${series.title}—pleasant enough company for a quiet evening, even if nothing major stood out.`,
      `I revisited a familiar episode of ${series.title} ${place} just to unwind without thinking too hard.`,
    );
    if (tags.has('competition')) {
      lines.push(`I caught part of ${series.title} while relaxing, though I didn’t get too invested in who won the round.`);
    }
  } else {
    // disappointed
    lines.push(
      `I watched an episode of ${series.title} ${place}, but the writing felt flat today and I turned it off early.`,
      `I tried getting into ${series.title}, yet the pacing dragged and my interest drifted halfway through.`,
      `I put on ${series.title} hoping to unwind, only to realize I wasn’t really feeling the show today.`,
    );
    if (tags.has('humor')) {
      lines.push(`I watched an episode of ${series.title}, though most of the jokes didn’t quite land for me today.`);
    }
    if (affinity !== undefined && affinity < 40) {
      lines.push(`I gave ${series.title} a chance ${place}, but this kind of series just doesn’t seem to click with me.`);
    }
  }

  return lines;
}

export function buildSeriesNarrative(life: Life, genre: SeriesGenre, outcome: EntertainmentOutcome, random: Rng): string {
  const recent = recentJournalTexts(life, 20);
  const series = selectTvSeries(life, genre, outcome, random);
  if (!series) {
    const label = seriesFallbackLabels[genre];
    const art = /^[aeiou]/.test(label) ? 'an' : 'a';
    const place = homePlace(life);
    const fallback: Record<EntertainmentOutcome, readonly string[]> = {
      favorite: [`I watched a few episodes of ${art} ${label} ${place} and found it hard not to queue up another.`],
      enjoyed: [`I caught up on ${art} ${label} ${place} and enjoyed how quickly the characters grew on me.`],
      quiet: [`I left ${art} ${label} playing ${place} as easy background company for a quiet evening.`],
      disappointed: [`I tried watching ${art} ${label} ${place}, but lost interest and switched it off early.`],
    };
    return pickFreshLine(fallback[outcome], recent, random);
  }
  return pickFreshLine(seriesCandidates(life, genre, series, outcome), recent, random);
}

// ============================================================================
// 6. WATCH A DOCUMENTARY (REUSES cinemaCatalog.json VIA cinemaId WHEN PRESENT)
// ============================================================================

type ResolvedDocumentary = DocumentaryReference & { resolvedTitle: string; resolvedYear: number };

function resolveDocumentary(doc: DocumentaryReference): ResolvedDocumentary | undefined {
  if (doc.cinemaId) {
    const film = cinemaListing(doc.cinemaId);
    if (!film) return undefined;
    return { ...doc, resolvedTitle: film.title, resolvedYear: film.year };
  }
  if (!doc.title || doc.year === undefined) return undefined;
  return { ...doc, resolvedTitle: doc.title, resolvedYear: doc.year };
}

function selectDocumentary(life: Life, genre: DocumentaryGenre, outcome: EntertainmentOutcome, random: Rng) {
  const age = life.character.age;
  const eligible = documentaryCatalog.flatMap((entry) => {
    if (!entry.genres.includes(genre) || age < entry.minAge) return [];
    const resolved = resolveDocumentary(entry);
    if (!resolved || resolved.resolvedYear > life.year) return [];
    return [resolved];
  });
  if (!eligible.length) return undefined;

  const recent = recentJournalTexts(life, 24);
  const recent12 = recent.slice(-12).join('\n');
  const nonRepeat = eligible.filter((entry) => !recent12.includes(entry.resolvedTitle));
  const pool = nonRepeat.length ? nonRepeat : eligible.filter((entry) => !recent.slice(-2).join('\n').includes(entry.resolvedTitle));
  const candidates = pool.length ? pool : eligible;

  const smarts = life.character.attributes.smarts;
  const weighted = candidates.map((entry) => {
    let weight = 10;
    if (entry.custom?.[outcome]?.length) weight += 4;
    if (smarts >= 70 && entry.tags.includes('dense')) weight += 3;
    if (age < 12 && entry.minAge <= 7) weight += 5;
    return { item: entry, weight };
  });

  return pickWeighted(weighted, random);
}

function documentaryCandidates(life: Life, genre: DocumentaryGenre, doc: ResolvedDocumentary, outcome: EntertainmentOutcome): string[] {
  const place = homePlace(life);
  const title = doc.resolvedTitle;
  const subjectInterest = interestAffinity(life, `subject:${genre}`);
  const docInterest = interestAffinity(life, 'movie:documentary');
  const enthusiastic = (subjectInterest !== undefined && subjectInterest >= 65) || (docInterest !== undefined && docInterest >= 65);
  const tags = new Set<DocumentaryTag>(doc.tags);
  const lines: string[] = [];

  if (doc.custom?.[outcome]?.length) {
    lines.push(...doc.custom[outcome]!);
  }

  if (outcome === 'favorite') {
    lines.push(
      `I watched ${title} ${place} and came away seeing the subject in a completely different light.`,
      `I spent the afternoon watching ${title}—it was so gripping that I immediately wanted to read more afterward.`,
    );
    if (tags.has('wildlife') || tags.has('ocean')) {
      lines.push(`I watched ${title} ${place} and was genuinely stunned by the patience and artistry behind the wildlife footage.`);
    }
    if (tags.has('environment')) {
      lines.push(`Watching ${title} left me thinking much more carefully about how interconnected and fragile the natural world is.`);
    }
    if (tags.has('space') || tags.has('physics')) {
      lines.push(`I watched ${title} ${place} and felt a real sense of awe at how much human curiosity has uncovered.`);
    }
    if (tags.has('technology') || tags.has('biology')) {
      lines.push(`I put on ${title} and loved how clearly it explained ideas I had only vaguely understood before.`);
    }
    if (tags.has('archival-footage')) {
      lines.push(`I watched ${title} ${place} and was struck by how immediate and human the archival footage made the past feel.`);
    }
    if (tags.has('war-history') || tags.has('social-history')) {
      lines.push(`Watching ${title} challenged several assumptions I had held and made the history feel deeply personal.`);
    }
    if (tags.has('emotional')) {
      lines.push(`I watched ${title} ${place} and didn’t expect a documentary to move me as much as it did.`);
    }
    if (enthusiastic) {
      lines.push(`I put on ${title} ${place} and soaked up every detail—it reminded me why I love diving into this topic.`);
    }
  } else if (outcome === 'enjoyed') {
    lines.push(
      `I watched ${title} ${place} and picked up a handful of fascinating details I hadn’t known before.`,
      `I put on ${title} and appreciated how clearly the storytelling broke down a complex subject.`,
      `I spent a rewarding hour watching ${title} ${place}, leaving curious to look into the topic further.`,
    );
    if (tags.has('wildlife') || tags.has('ocean')) {
      lines.push(`I watched ${title} ${place} and admired the breathtaking camera work from start to finish.`);
    }
    if (tags.has('space') || tags.has('physics')) {
      lines.push(`I watched ${title} and enjoyed stretching my brain around its scientific ideas.`);
    }
    if (tags.has('war-history') || tags.has('social-history') || tags.has('art-history')) {
      lines.push(`I watched ${title} ${place} and came away with a richer appreciation for the era it explored.`);
    }
  } else if (outcome === 'quiet') {
    lines.push(
      `I watched ${title} ${place} during a quiet afternoon—informative enough without pulling me in completely.`,
      `I let ${title} play while relaxing ${place} and picked up a couple of interesting facts along the way.`,
      `I caught part of ${title} ${place}; it was well put together, even if I watched it at a relaxed pace.`,
    );
    if (tags.has('dense')) {
      lines.push(`I watched ${title} ${place}; parts of it were dense to follow, though a few ideas still stuck with me.`);
    }
  } else {
    // disappointed
    lines.push(
      `I put on ${title} ${place}, but the narration felt slow and my attention wandered before it really got going.`,
      `I tried watching ${title} ${place}, yet it felt drier than I expected and I switched it off early.`,
    );
    if (tags.has('dense')) {
      lines.push(`I watched part of ${title} ${place}, but struggled to keep up with the technical concepts and gave it a rest.`);
    } else {
      lines.push(`I gave ${title} a fair try ${place}, though I wasn’t really in the right headspace to focus on it today.`);
    }
  }

  return lines;
}

export function buildDocumentaryNarrative(life: Life, genre: DocumentaryGenre, outcome: EntertainmentOutcome, random: Rng): string {
  const recent = recentJournalTexts(life, 20);
  const doc = selectDocumentary(life, genre, outcome, random);
  if (!doc) {
    const place = homePlace(life);
    const fallback: Record<EntertainmentOutcome, readonly string[]> = {
      favorite: [`I watched a ${genre} documentary ${place} that completely reshaped how I looked at the subject.`],
      enjoyed: [`I put on a ${genre} documentary ${place} and picked up several intriguing facts.`],
      quiet: [`I watched a ${genre} documentary ${place} for a quiet, moderately informative hour.`],
      disappointed: [`I tried watching a ${genre} documentary ${place}, but the slow presentation lost my attention.`],
    };
    return pickFreshLine(fallback[outcome], recent, random);
  }
  return pickFreshLine(documentaryCandidates(life, genre, doc, outcome), recent, random);
}

// ============================================================================
// 7. WATCH A SPORTS MATCH (STRICT SPORT VOCAB + ACTIVE/RETIRED ACCURACY)
// ============================================================================

function selectSportReference(life: Life, sport: SportGenre, random: Rng) {
  const currentCountry = countryOf(life.character.city);
  const homeCountry = life.character.nationality ?? life.character.birthCountryId ??
    (life.character.birthCity ? countryOf(life.character.birthCity) : currentCountry);

  const eligible = sportsCatalog.filter((entry) => {
    if (entry.sport !== sport || life.year < entry.since) return false;
    if (entry.kind === 'national-team') {
      return Boolean(entry.countries?.includes(currentCountry) || entry.countries?.includes(homeCountry));
    }
    return true;
  });
  if (!eligible.length) return undefined;

  const recent = recentJournalTexts(life, 24);
  const recent10 = recent.slice(-10).join('\n');
  const nonRepeat = eligible.filter((entry) => !recent10.includes(entry.name));
  const pool = nonRepeat.length ? nonRepeat : eligible.filter((entry) => !recent.slice(-2).join('\n').includes(entry.name));
  const candidates = pool.length ? pool : eligible;

  const weighted = candidates.map((entry) => {
    let weight = 10;
    const retired = entry.activeTo !== undefined && life.year > entry.activeTo;
    if (entry.kind === 'national-team') weight += 5;
    if (entry.kind === 'matchup') weight += 3;
    // Live active athletes/teams appear slightly more often than archived classics.
    if (retired) weight *= 0.65;
    return { item: entry, weight };
  });

  return pickWeighted(weighted, random);
}

function footballCandidates(
  ref: SportReference,
  outcome: EntertainmentOutcome,
  archived: boolean,
  place: string,
  tacticalEye: boolean,
): string[] {
  const { name, kind, detail } = ref;
  const lines: string[] = [];

  if (outcome === 'favorite') {
    if (kind === 'matchup') {
      lines.push(
        `I watched ${name} ${place} and barely looked away during the tense midfield battles and late chances.`,
        `I tuned into ${name}; the back-and-forth counter-attacks and dramatic saves kept me on the edge of my seat.`,
      );
    } else if (kind === 'national-team') {
      lines.push(
        `I watched a match featuring ${name} and found myself cheering at every promising attack.`,
        `I tuned in to watch ${name}—every save and last-ditch tackle in the closing minutes had my heart racing.`,
      );
    } else if (kind === 'team') {
      lines.push(
        detail
          ? `I tuned into a ${name} match and got completely caught up in the roaring atmosphere at ${detail}.`
          : `I watched a ${name} match ${place} and loved the sharp passing and relentless attacking pace.`,
        `I watched ${name} play through a dramatic finish with crisp goals and desperate saves at both ends.`,
      );
    } else {
      lines.push(
        `I watched a ${name} knockout clash ${place}—the tension heading into extra time made it impossible to relax.`,
        `I tuned into a thrilling ${name} match where sharp possession play and clinical finishing stole the show.`,
      );
    }
    if (tacticalEye) {
      lines.push(`Watching ${name} ${place}, I got hooked on the pressing shapes, defensive rotations, and midfield positioning.`);
    }
  } else if (outcome === 'enjoyed') {
    if (kind === 'matchup') {
      lines.push(`I caught ${name} ${place} and enjoyed a lively contest full of good chances and sharp goalkeeping.`);
    } else if (kind === 'national-team') {
      lines.push(`I watched ${name} play ${place} and enjoyed following the energy and teamwork throughout the match.`);
    } else if (kind === 'team') {
      lines.push(`I tuned into a ${name} match ${place} and enjoyed watching how smoothly they moved the ball in possession.`);
    } else {
      lines.push(`I caught a ${name} broadcast ${place} and enjoyed following the end-to-end action.`);
    }
    lines.push(`It was a fun match to follow, with enough sharp saves and attacking spells to keep things lively.`);
  } else if (outcome === 'quiet') {
    lines.push(
      kind === 'competition'
        ? `I left a ${name} match playing in the background ${place} while relaxing, glancing up whenever the crowd roared.`
        : `I caught the second half of ${kind === 'team' ? `a ${name} match` : name} ${place} without getting too invested.`,
      `I watched some football ${place}—solid defensive play from both sides, though it stayed pretty low-key.`,
    );
  } else {
    lines.push(
      kind === 'team'
        ? `I caught a ${name} match ${place}, but the sluggish performance left me more frustrated than entertained.`
        : `I watched ${kind === 'competition' ? `a ${name} match` : name} ${place}, but neither side found much rhythm and the match dragged.`,
      `Too many misplaced passes and almost no clear shots on goal made it a tough match to stick with.`,
    );
  }

  return archived ? lines.map((line) => line.replace(/^I (watched|tuned into|caught)/, 'I watched a classic replay of')) : lines;
}

function basketballCandidates(
  ref: SportReference,
  outcome: EntertainmentOutcome,
  archived: boolean,
  place: string,
  tacticalEye: boolean,
): string[] {
  const { name, kind, detail } = ref;
  const lines: string[] = [];

  if (kind === 'athlete') {
    if (archived) {
      if (outcome === 'favorite') {
        lines.push(
          detail
            ? `I watched a classic ${detail} game featuring ${name} and immediately understood why fans still talk about that era.`
            : `I watched archived highlights of ${name} and was blown away by the footwork, poise, and shot-making.`,
          `I put on a classic broadcast featuring ${name} ${place} and got completely absorbed in every clutch possession.`,
        );
      } else if (outcome === 'enjoyed') {
        lines.push(`I watched an archived game featuring ${name} ${place} and admired how effortlessly they read the floor.`);
      } else if (outcome === 'quiet') {
        lines.push(`I put on some classic ${name} replay footage in the background ${place} for a relaxed hour.`);
      } else {
        lines.push(`I turned on an archived ${name} game ${place}, though the broadcast felt slow today and I tuned out early.`);
      }
      return lines;
    }

    if (outcome === 'favorite') {
      lines.push(
        `I watched ${name} take over down the stretch—every pull-up jumper and crisp assist kept me glued to the screen.`,
        `I tuned in to watch ${name} ${place} and couldn’t believe the shot-making and court vision in the closing minutes.`,
      );
    } else if (outcome === 'enjoyed') {
      lines.push(`I watched ${name} play ${place} and enjoyed seeing their scoring touch and passing in rhythm.`);
    } else if (outcome === 'quiet') {
      lines.push(`I caught part of ${name}’s game ${place} while unwinding, catching a few nice plays along the way.`);
    } else {
      lines.push(`I tuned in to watch ${name} ${place}, but a cold shooting night and sluggish pace made it hard to stay engaged.`);
    }
    return lines;
  }

  if (outcome === 'favorite') {
    if (kind === 'team') {
      lines.push(
        `I watched ${name} ${place} and was impressed by the ball movement and spacing behind their three-point looks.`,
        `I tuned into ${name} and got completely absorbed by the back-and-forth scoring runs and tense closing possessions.`,
      );
    } else {
      lines.push(
        `I caught an ${name} broadcast ${place}—the closing possessions and overtime pressure were electric.`,
        `I watched an ${name} game right down to the wire, with huge rebounds and clutch buckets on every trip.`,
      );
    }
    if (tacticalEye) {
      lines.push(`Watching ${kind === 'team' ? name : `the ${name} broadcast`} ${place}, I got hooked on the pick-and-roll reads and defensive switches.`);
    }
  } else if (outcome === 'enjoyed') {
    lines.push(
      kind === 'team'
        ? `I watched ${name} ${place} and enjoyed a lively game with plenty of crisp assists and fast-break dunks.`
        : `I caught an ${name} game ${place} and enjoyed the brisk pace and steady back-and-forth scoring.`,
    );
  } else if (outcome === 'quiet') {
    lines.push(
      kind === 'team'
        ? `I left ${name} playing in the background ${place} and caught the final quarter while relaxing.`
        : `I watched part of an ${name} broadcast ${place} without getting too worked up about the scoreboard.`,
    );
  } else {
    lines.push(
      kind === 'team'
        ? `I watched ${name} ${place}, but the game turned completely one-sided by the third quarter and I lost interest.`
        : `I tuned into an ${name} game ${place}, yet bricked jumpers and constant stoppages slowed the pace to a crawl.`,
    );
  }

  return lines;
}

function tennisCandidates(
  ref: SportReference,
  outcome: EntertainmentOutcome,
  archived: boolean,
  place: string,
  tacticalEye: boolean,
): string[] {
  const { name, kind, detail } = ref;
  const lines: string[] = [];

  if (kind === 'matchup') {
    if (outcome === 'favorite') {
      lines.push(
        archived
          ? `I watched a classic archived match between ${name} and was mesmerized by their contrasting playing styles.`
          : `I watched ${name} battle through long, gripping rallies and tense tie-breaks ${place}.`,
      );
    } else if (outcome === 'enjoyed') {
      lines.push(
        archived
          ? `I revisited an archived match between ${name} ${place} and enjoyed every sharp exchange at the net.`
          : `I watched ${name} trade big serves and deep baseline rallies ${place}.`,
      );
    } else if (outcome === 'quiet') {
      lines.push(`I left ${archived ? 'a classic replay of ' : ''}${name} playing ${place} for a calm afternoon watch.`);
    } else {
      lines.push(`I put on ${archived ? 'a replay of ' : ''}${name} ${place}, though I wasn’t quite in the mood for a long match today.`);
    }
    return lines;
  }

  if (kind === 'athlete') {
    if (archived) {
      if (outcome === 'favorite') {
        lines.push(
          `I watched ${name} in an archived match ${place} and marveled at the precision and power behind their serves.`,
          `I put on classic match footage of ${name} and got hooked on their composure on every break point.`,
        );
      } else if (outcome === 'enjoyed') {
        lines.push(`I watched an archived broadcast featuring ${name} ${place} and enjoyed seeing their signature strokes again.`);
      } else if (outcome === 'quiet') {
        lines.push(`I caught a couple of archived sets featuring ${name} ${place} while relaxing.`);
      } else {
        lines.push(`I started watching an archived match with ${name} ${place}, but my focus drifted before the second set ended.`);
      }
      return lines;
    }

    if (outcome === 'favorite') {
      lines.push(
        `I watched ${name} battle through a thrilling tie-break ${place}—their court coverage and fearless returns were electric.`,
        `I tuned in to watch ${name} ${place} and stayed glued to every tense break point in the deciding set.`,
      );
    } else if (outcome === 'enjoyed') {
      lines.push(`I watched ${name} play ${place} and enjoyed the sharp serves and clean baseline rallies.`);
    } else if (outcome === 'quiet') {
      lines.push(`I watched a set of ${name}’s match ${place} at a relaxed pace before getting up to do other things.`);
    } else {
      lines.push(`I caught ${name}’s match ${place}, but too many unforced errors kept it from ever catching fire.`);
    }
    return lines;
  }

  // Tournament
  if (outcome === 'favorite') {
    lines.push(
      `I tuned into ${name} ${place} and became completely absorbed in the long baseline rallies and tense break points.`,
      detail
        ? `I watched ${name} on ${detail} ${place}—a razor-close tie-break kept me locked in right to match point.`
        : `I watched ${name} ${place} and loved how fiercely every service game was contested.`,
    );
    if (tacticalEye) {
      lines.push(`Watching ${name} ${place}, I paid close attention to serve placement, footwork, and how both players handled break points.`);
    }
  } else if (outcome === 'enjoyed') {
    lines.push(`I caught a few sets of ${name} ${place} and enjoyed the rhythm of the rallies and clean winners.`);
  } else if (outcome === 'quiet') {
    lines.push(`I left ${name} on in the background ${place}, tuning in whenever a set grew close.`);
  } else {
    lines.push(`I watched part of ${name} ${place}, but a lopsided straight-sets match made it hard to stay interested.`);
  }

  return lines;
}

function motorsportCandidates(
  ref: SportReference,
  outcome: EntertainmentOutcome,
  archived: boolean,
  place: string,
  tacticalEye: boolean,
): string[] {
  const { name, kind, detail } = ref;
  const lines: string[] = [];

  if (kind === 'athlete') {
    if (archived) {
      if (outcome === 'favorite') {
        lines.push(
          `I watched an archived ${detail ?? 'motorsport'} race featuring ${name} and was fascinated by their relentless lap-by-lap consistency.`,
          `I put on classic footage of ${name} ${place} and marveled at their precision braking and fearless overtakes.`,
        );
      } else if (outcome === 'enjoyed') {
        lines.push(`I watched an archived race with ${name} ${place} and enjoyed revisiting their race craft through the tight corners.`);
      } else if (outcome === 'quiet') {
        lines.push(`I caught some archived ${detail ?? 'racing'} highlights featuring ${name} ${place} while unwinding.`);
      } else {
        lines.push(`I started watching an archived race featuring ${name} ${place}, though I drifted off midway through the stint.`);
      }
      return lines;
    }

    if (outcome === 'favorite') {
      lines.push(
        `I watched ${name} slice through the field in ${detail ?? 'the race'}—their late-braking overtakes and tire management were gripping.`,
        `I tuned in to follow ${name} ${place} and stayed glued to the timing tower through a thrilling fight for the podium.`,
      );
    } else if (outcome === 'enjoyed') {
      lines.push(`I watched ${name} race in ${detail ?? 'motorsport'} ${place} and enjoyed their sharp qualifying pace and clean overtakes.`);
    } else if (outcome === 'quiet') {
      lines.push(`I caught part of ${name}’s race ${place} while relaxing, glancing up for the pit-stop window.`);
    } else {
      lines.push(`I tuned in to watch ${name} ${place}, but a quiet processional stint left very little on-track action.`);
    }
    return lines;
  }

  const namedEvent = ref.id.endsWith('-gp') || ref.id === 'le-mans' || ref.id === 'indy-500';
  const broadcastLabel = kind === 'team' ? `${name}’s race` : namedEvent ? `the ${name}` : `a ${name} broadcast`;

  if (outcome === 'favorite') {
    if (ref.id === 'monaco-gp') {
      lines.push(`I tuned into the Monaco Grand Prix ${place} and was amazed by how little room the drivers had for error between the barriers.`);
    } else if (ref.id === 'le-mans') {
      lines.push(`I caught a stretch of the 24 Hours of Le Mans ${place} and got fascinated by the endurance strategy and night stints.`);
    } else if (ref.id === 'motogp') {
      lines.push(`I watched MotoGP ${place} and found the wheel-to-wheel battles through every tight corner thrilling.`);
    } else if (kind === 'team') {
      lines.push(`I followed ${name}’s race ${place}—their bold pit-stop call and late-stint race pace kept the podium fight alive to the checkered flag.`);
    } else if (namedEvent) {
      lines.push(
        `I watched the ${name} ${place} and got hooked on the shifting tire strategies and late-lap overtakes.`,
        `I tuned into the ${name} ${place}—the razor-thin margins and tense pit stops made every lap feel crucial.`,
      );
    } else {
      lines.push(
        `I watched a ${name} race ${place} and found myself hooked on the shifting tire strategies and late-lap overtakes.`,
        `I tuned into ${name} ${place}—the close qualifying margins and tense pit stops made every lap feel crucial.`,
      );
    }
    if (tacticalEye) {
      lines.push(`Watching ${namedEvent ? `the ${name}` : name} ${place}, I got absorbed in tracking tire degradation, undercut timing, and sector-by-sector race pace.`);
    }
  } else if (outcome === 'enjoyed') {
    lines.push(
      kind === 'team'
        ? `I watched ${name} compete ${place} and enjoyed a lively race with a handful of clean overtakes.`
        : `I caught ${broadcastLabel} ${place} and enjoyed following the pit stops and midfield battles.`,
    );
  } else if (outcome === 'quiet') {
    lines.push(
      `I left ${namedEvent ? `the ${name}` : kind === 'team' ? `${name}’s race` : name} playing in the background ${place} and checked back in for the closing laps.`,
    );
  } else {
    lines.push(
      `I watched ${broadcastLabel} ${place}, but once the gaps opened up there were barely any overtakes and I tuned out.`,
    );
  }

  return lines;
}

export function buildSportsNarrative(life: Life, sport: SportGenre, outcome: EntertainmentOutcome, random: Rng): string {
  const recent = recentJournalTexts(life, 20);
  const place = homePlace(life);
  const ref = selectSportReference(life, sport, random);
  if (!ref) {
    const fallback: Record<EntertainmentOutcome, readonly string[]> = {
      favorite: [`I watched a ${sport} broadcast ${place} that went right down to the wire and had me on the edge of my seat.`],
      enjoyed: [`I tuned into a ${sport} event ${place} and enjoyed a lively, competitive contest.`],
      quiet: [`I kept a ${sport} broadcast on in the background ${place} for a relaxed afternoon.`],
      disappointed: [`I watched a ${sport} broadcast ${place}, but the contest turned one-sided and I tuned out early.`],
    };
    return pickFreshLine(fallback[outcome], recent, random);
  }

  const archived = ref.activeTo !== undefined && life.year > ref.activeTo;
  const sportInterest = interestAffinity(life, `sports:${sport}`);
  const relevantSkill = sport === 'football' || sport === 'basketball' || sport === 'tennis'
    ? skillLevel(life, [sport])
    : skillLevel(life, sportsSkills);
  const tacticalEye = relevantSkill >= 35 || (sportInterest !== undefined && sportInterest >= 65) || isPinnedInterest(life, `sports:${sport}`);

  let candidates: string[];
  switch (sport) {
    case 'football':
      candidates = footballCandidates(ref, outcome, archived, place, tacticalEye);
      break;
    case 'basketball':
      candidates = basketballCandidates(ref, outcome, archived, place, tacticalEye);
      break;
    case 'tennis':
      candidates = tennisCandidates(ref, outcome, archived, place, tacticalEye);
      break;
    case 'motorsport':
      candidates = motorsportCandidates(ref, outcome, archived, place, tacticalEye);
      break;
  }

  return pickFreshLine(candidates, recent, random);
}
