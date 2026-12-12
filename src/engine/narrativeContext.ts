import { gamesCatalog } from '../data/gamesCatalog.ts';
import { musicCatalog } from '../data/musicCatalog.ts';
import { sportsCatalog } from '../data/sportsCatalog.ts';
import { tvSeriesCatalog } from '../data/tvSeriesCatalog.ts';
import { cinemaCatalog, cinemaMinAge } from './cinema.ts';
import { familyRelation } from './kinship.ts';
import { hasMetPlayer } from './introductions.ts';
import { npcProfile, npcRandom } from './npcs.ts';
import { activeFor, relationshipIdleYears } from './relationships.ts';
import type { Contact, Life } from './types.ts';

export type LifeStage = 'infant' | 'child' | 'teen' | 'adult' | 'mature' | 'elder';

export function lifeStageOf(age: number): LifeStage {
  if (age <= 2) return 'infant';
  if (age <= 12) return 'child';
  if (age <= 17) return 'teen';
  if (age <= 44) return 'adult';
  if (age <= 64) return 'mature';
  return 'elder';
}

export function yearsKnown(life: Life, person: Contact): number | null {
  if (!hasMetPlayer(life, person.id)) return null;
  const profile = npcProfile(life, person);
  if (profile.unmet) return null;
  const earliestPossible = Math.max(life.character.birthYear, profile.born);
  const since = Math.max(earliestPossible, profile.firstMeeting?.year ?? profile.met);
  if (!Number.isFinite(since) || since > life.year) return null;
  return Math.max(0, life.year - since);
}

export function isFormerRomance(life: Life, personId: string) {
  return life.social.romances.some(
    (entry) => entry.person === personId && (entry.status === 'broken-up' || entry.status === 'divorced'),
  );
}

export function activeGrief(life: Life) {
  let highest = 0;
  for (const state of Object.values(life.social.relationships)) {
    const intensity = state.grief?.intensity ?? 0;
    if (intensity > highest) highest = intensity;
  }
  return highest;
}

export function relationshipDurationTier(life: Life, person: Contact): 'new' | 'growing' | 'long-term' | 'distant' | 'former' {
  const profile = npcProfile(life, person);
  if (profile.formerFriend || isFormerRomance(life, person.id)) return 'former';
  const idle = relationshipIdleYears(life, person);
  if (idle >= 3 && !activeFor(life, person.id)) return 'distant';
  const known = yearsKnown(life, person) ?? 0;
  const friendYears = profile.friendsSince !== null ? Math.max(0, life.year - profile.friendsSince) : 0;
  if (friendYears >= 8 || known >= 10 || person.bond.familiarity >= 75) return 'long-term';
  if (known >= 2 || person.bond.familiarity >= 35) return 'growing';
  return 'new';
}

export function familyRoleNoun(life: Life, person: Contact): string {
  const relation = familyRelation(life, person.id);
  if (person.role === 'Mother' || person.role === 'Father') return person.role.toLowerCase();
  if (relation === 'step-parent') return person.gender === 'woman' ? 'stepmother' : person.gender === 'man' ? 'stepfather' : 'step-parent';
  if (relation === 'child' || person.role === 'Child') return person.gender === 'woman' ? 'daughter' : person.gender === 'man' ? 'son' : 'child';
  if (relation === 'sibling' || person.role === 'Sibling') return person.gender === 'woman' ? 'sister' : person.gender === 'man' ? 'brother' : 'sibling';
  if (relation === 'half-sibling') return person.gender === 'woman' ? 'half-sister' : person.gender === 'man' ? 'half-brother' : 'half-sibling';
  if (relation === 'step-sibling') return person.gender === 'woman' ? 'stepsister' : person.gender === 'man' ? 'stepbrother' : 'step-sibling';
  if (relation === 'grandparent' || person.role === 'Grandparent') return person.gender === 'woman' ? 'grandmother' : person.gender === 'man' ? 'grandfather' : 'grandparent';
  return 'relative';
}

export type ConversationMediaRef =
  | { kind: 'film'; title: string; year: number }
  | { kind: 'song'; artist: string; title: string }
  | { kind: 'game'; title: string }
  | { kind: 'series'; title: string }
  | { kind: 'sport'; name: string; sport: string; refKind: 'team' | 'matchup' | 'competition' | 'athlete' | 'national-team' };

/**
 * Picks a historically valid, age-appropriate real-world reference from Mortal's
 * existing entertainment catalogs for natural conversation topics without ever
 * duplicating catalogs or claiming the player already watched/listened to it.
 */
export function pickConversationMedia(life: Life, person: Contact, salt: string): ConversationMediaRef | undefined {
  const minAge = Math.min(life.character.age, person.age);
  if (minAge < 8) return undefined;
  const year = life.year;
  const random = npcRandom(life, `conv-media:${person.id}:${salt}:${life.journal.length}`, year);
  const interests = new Set([...npcProfile(life, person).interests, ...life.skills.hobbies]);

  const bucketWeights: { kind: ConversationMediaRef['kind']; weight: number }[] = [
    { kind: 'film', weight: interests.has('film') || interests.has('acting') ? 3 : 2 },
    { kind: 'song', weight: interests.has('music') || interests.has('singing') || interests.has('guitar') || interests.has('piano') ? 3 : 2 },
    { kind: 'game', weight: interests.has('gaming') || minAge <= 35 ? 2 : 1 },
    { kind: 'series', weight: 2 },
    { kind: 'sport', weight: interests.has('football') || interests.has('basketball') || interests.has('tennis') || interests.has('running') ? 3 : 1 },
  ];

  const total = bucketWeights.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = random.next() * total;
  let picked: ConversationMediaRef['kind'] = 'film';
  for (const entry of bucketWeights) {
    roll -= entry.weight;
    if (roll <= 0) {
      picked = entry.kind;
      break;
    }
  }

  if (picked === 'film') {
    const films = cinemaCatalog.filter((item) => item.year <= year && minAge >= cinemaMinAge(item.id));
    if (films.length) {
      const film = films[random.integer(0, films.length - 1)]!;
      return { kind: 'film', title: film.title, year: film.year };
    }
  }

  if (picked === 'song') {
    const songs = musicCatalog.filter((item) => item.kind !== 'tradition' && item.year <= year && minAge >= item.minAge);
    if (songs.length) {
      const song = songs[random.integer(0, songs.length - 1)]!;
      return { kind: 'song', artist: song.artist, title: song.title };
    }
  }

  if (picked === 'game') {
    const games = gamesCatalog.filter((item) => item.year <= year && minAge >= item.minAge);
    if (games.length) {
      const game = games[random.integer(0, games.length - 1)]!;
      return { kind: 'game', title: game.title };
    }
  }

  if (picked === 'series') {
    const series = tvSeriesCatalog.filter((item) => item.year <= year && minAge >= item.minAge);
    if (series.length) {
      const show = series[random.integer(0, series.length - 1)]!;
      return { kind: 'series', title: show.title };
    }
  }

  const sports = sportsCatalog.filter((item) => item.since <= year && (item.activeTo === undefined || item.activeTo >= year - 20));
  if (sports.length) {
    const entry = sports[random.integer(0, sports.length - 1)]!;
    return { kind: 'sport', name: entry.name, sport: entry.sport, refKind: entry.kind };
  }
  return undefined;
}
