import { cinemaFilmMeta } from '../data/cinemaNarratives.ts';
import type { CinemaNarrativeGenre, CinemaTag } from '../data/cinemaNarratives.ts';
import { countryOf } from '../data/geography.ts';
import { gamesCatalog } from '../data/gamesCatalog.ts';
import type { GameGenre, GameReference, GameTag } from '../data/gamesCatalog.ts';
import { musicCatalog } from '../data/musicCatalog.ts';
import type { MusicGenre, MusicReference, MusicTag } from '../data/musicCatalog.ts';
import type { SkillId } from '../data/skills.ts';
import type { EntertainmentOutcome } from './entertainmentTypes.ts';
import { interestAffinity } from './interests.ts';
import type { skillRandom } from './skills.ts';
import type { Life } from './types.ts';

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
