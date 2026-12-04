import { recordNotice } from './eventNotices.ts';
import { hasMetPlayer, recordFirstMeeting } from './introductions.ts';
import { clamp } from './journal.ts';
import { allContacts, ensureNpc, isFamily, npcProfile, npcRandom, remember } from './npcs.ts';
import { contactIssue } from './interactions.ts';
import { relationshipMemory, successfulContact, takingSpace, trackConnection } from './relationships.ts';
import { findContact, isCurrentClassContact } from './school.ts';
import { availability } from './socialContext.ts';
import type { SocialEdge } from './localSocialTypes.ts';
import { isCurrentCoworker, isWorkContact } from './workplace.ts';
import type { Contact, Life } from './types.ts';

export const socialGraphLimit = 72;
export const socialArchiveLimit = 144;
export const countsTowardGraph = (edge: SocialEdge) => edge.state === undefined || edge.state === 'active' || edge.state === 'inactive' || edge.state === 'distant';
const canonical = (first: string, second: string): [string, string] => first < second ? [first, second] : [second, first];

function edgeStatus(edge: SocialEdge, state: NonNullable<SocialEdge['state']>, year: number) {
  if (edge.state === state) return;
  edge.state = state;
  edge.changed = year;
}

function makeEdgeRoom(edges: SocialEdge[], pair: readonly string[], year: number, replacing?: SocialEdge) {
  const active = edges.filter(countsTowardGraph);
  const toArchive = new Set<SocialEdge>();
  const candidates = active.filter((edge) => edge !== replacing && edge.last < year && (edge.state === 'inactive' || edge.state === 'distant' ||
    (edge.type === 'acquaintance' && year - edge.last >= 2)))
    .sort((a, b) => Number(!!a.significant) - Number(!!b.significant) || a.last - b.last || a.trust - b.trust || a.people.join('|').localeCompare(b.people.join('|')));
  for (const id of pair) {
    if (active.filter((edge) => edge.people.includes(id) && !toArchive.has(edge)).length < 4) continue;
    const victim = candidates.find((edge) => edge.people.includes(id) && !toArchive.has(edge));
    if (!victim) return false;
    toArchive.add(victim);
  }
  if (active.length - toArchive.size >= socialGraphLimit) {
    const victim = candidates.find((edge) => !toArchive.has(edge));
    if (!victim) return false;
    toArchive.add(victim);
  }
  if (!replacing && edges.length >= socialGraphLimit + socialArchiveLimit) {
    const discard = edges.findIndex((edge) => !countsTowardGraph(edge) && !edge.significant && edge.type === 'acquaintance' &&
      edge.memories.length <= 1 && year - edge.last >= 8);
    if (discard === -1) return false;
    edges.splice(discard, 1);
  }
  for (const edge of toArchive) edgeStatus(edge, 'archived', year);
  return true;
}

export function connectSocialPair(life: Life, a: Contact, b: Contact, setting: string, remote = false) {
  if (!a.alive || !b.alive || a.id === b.id || (!remote && a.city !== b.city) || a.health < 34 || b.health < 34) return;
  const [first, second] = canonical(a.id, b.id);
  const edges = life.social.graph ??= [];
  const profile = npcProfile(life, a);
  const other = npcProfile(life, b);
  const existing = edges.find(({ people }) => people[0] === first && people[1] === second);
  let edge = existing;
  const random = npcRandom(life, `social-edge:${first}:${second}`, life.year);
  if (!edge) {
    if (remote || !makeEdgeRoom(edges, [first, second], life.year)) return;
    const common = profile.interests.filter((interest) => other.interests.includes(interest)).length;
    edge = { people: [first, second], type: 'acquaintance', affection: 40, trust: 36, familiarity: 14, resentment: 0,
      compatibility: clamp(58 + common * 13 - Math.round(Math.abs(profile.traits.temperament - other.traits.temperament) / 3) +
        random.integer(-12, 12)), met: life.year, last: life.year,
      memories: [{ year: life.year, text: `${a.name} and ${b.name} met ${setting}.` }] };
    edges.push(edge);
    return;
  }
  if (edge.last >= life.year || edge.state === 'historical' || (remote && (edge.type === 'rival' || edge.state === 'former'))) return;
  if (!countsTowardGraph(edge) && !makeEdgeRoom(edges, [first, second], life.year, edge)) return;
  edgeStatus(edge, 'active', life.year);
  edge.last = life.year;
  edge.familiarity = clamp(edge.familiarity + 8);
  const warmth = edge.compatibility * .55 + (profile.traits.empathy + other.traits.empathy) * .19 -
    edge.resentment * .25 + random.integer(-29, 29);
  let memory: string | undefined;
  if (edge.type === 'rival' && warmth >= 48 && profile.traits.empathy + other.traits.empathy >= 90) {
    edge.resentment = clamp(edge.resentment - 28);
    edge.trust = clamp(edge.trust + 10);
    if (edge.resentment < 38) {
      edge.type = 'acquaintance';
      memory = `${a.name} and ${b.name} talked through their disagreement and reconciled.`;
    }
  } else if (warmth < 31) {
    edge.resentment = clamp(edge.resentment + 21);
    edge.trust = clamp(edge.trust - 12);
    edge.affection = clamp(edge.affection - 7);
    if (edge.resentment >= 48) edge.type = 'rival';
    memory = `${a.name} and ${b.name} disagreed ${setting}.`;
  } else if (warmth >= 44 && edge.type !== 'rival') {
    edge.trust = clamp(edge.trust + 8);
    edge.affection = clamp(edge.affection + 8);
    edge.resentment = clamp(edge.resentment - 5);
    const next = edge.familiarity >= 55 && edge.trust >= 62 && edge.affection >= 66 ? 'close' :
      edge.familiarity >= 29 && edge.trust >= 46 ? 'friend' : edge.type;
    if (next !== edge.type) {
      edge.type = next;
      memory = next === 'close' ? `${a.name} and ${b.name} had become close friends.` : `${a.name} and ${b.name} became friends.`;
    }
  }
  if (memory) {
    edge.significant = true;
    edge.memories = [...edge.memories.slice(0, 1), ...edge.memories.slice(1).slice(-3), { year: life.year, text: memory }];
  }
}

export function groupSocialLinks(life: Life, contacts: readonly Contact[], setting: string) {
  const participants = [...new Map(contacts.map((person) => [person.id, person])).values()].sort((a, b) => a.id.localeCompare(b.id));
  const edges = life.social.graph ?? [];
  const pairs = participants.flatMap((a, i) => participants.slice(i + 1).filter((b) => b.city === a.city).map((b) => {
    const existing = edges.find(({ people }) => people[0] === a.id && people[1] === b.id);
    const shared = npcProfile(life, a).interests.filter((interest) => npcProfile(life, b).interests.includes(interest)).length;
    const score = shared * 18 + (existing?.trust ?? 0) * .3 - (existing?.resentment ?? 0) * .5 +
      npcRandom(life, `group:${setting}:${a.id}:${b.id}`, life.year).integer(0, 25);
    return { a, b, score };
  })).sort((a, b) => b.score - a.score);
  const paired = new Set<string>();
  for (const { a, b } of pairs) {
    if (paired.has(a.id) || paired.has(b.id)) continue;
    connectSocialPair(life, a, b, setting);
    paired.add(a.id);
    paired.add(b.id);
    if (paired.size >= 6) break;
  }
}

export function advanceSocialGraph(life: Life) {
  if (life.character.age < 6) return;
  const contacts = allContacts(life);
  const known = new Map(contacts.map((person) => [person.id, person]));
  const residents = contacts.filter((person) => person.alive && person.city === life.character.city);
  for (const edge of life.social.graph ?? []) {
    const [first, second] = edge.people.map((id) => known.get(id));
    if (!first?.alive || !second?.alive) {
      edgeStatus(edge, 'historical', life.year);
      continue;
    }
    if (!countsTowardGraph(edge)) continue;
    const reserve = edge.type === 'close' ? 5 : edge.type === 'friend' ? 3 : 0;
    const quiet = life.year - edge.last;
    if (quiet >= 10 + reserve) edgeStatus(edge, edge.type === 'friend' || edge.type === 'close' ? 'former' : 'archived', life.year);
    else if (quiet >= 6 + reserve) edgeStatus(edge, 'distant', life.year);
    else if (quiet >= 3 + reserve) edgeStatus(edge, 'inactive', life.year);
    if (quiet >= 5 + reserve) edge.affection = clamp(edge.affection - 1);
  }
  const domains = [
    { label: 'through family', people: residents.filter((person) => isFamily(life, person.id)) },
    { label: 'at school', people: residents.filter((person) => 'stage' in person && isCurrentClassContact(life, person)) },
    { label: 'at work', people: residents.filter((person) => isWorkContact(person) && isCurrentCoworker(life, person)) },
    { label: 'around the neighborhood', people: residents.filter(({ id }) => id.startsWith('npc-venue-neighborhood-') &&
      !life.social.profiles[id]?.movedFrom) },
  ];
  for (const { label, people } of domains) {
    const direct = people.slice(0, 8);
    if (direct.length < 2) continue;
    const random = npcRandom(life, `social-circles:${label}`, life.year);
    const first = random.integer(0, direct.length - 1);
    const second = (first + random.integer(1, direct.length - 1)) % direct.length;
    connectSocialPair(life, direct[first]!, direct[second]!, label);
  }
  const active = (life.social.graph ?? []).filter((edge) => countsTowardGraph(edge) && edge.last < life.year && (edge.type === 'friend' || edge.type === 'close') &&
    npcRandom(life, `edge-contact:${edge.people.join(':')}`, life.year).next() < (edge.type === 'close' ? .28 : .12));
  active.sort((a, b) => a.last - b.last);
  for (const edge of active.slice(0, 4)) {
    const a = known.get(edge.people[0])!;
    const b = known.get(edge.people[1])!;
    connectSocialPair(life, a, b, a.city === b.city ? 'while catching up' : 'while catching up by phone', a.city !== b.city);
  }
}

export function possibleIntroduction(life: Life, through: Contact) {
  if (life.character.age < 3 || !('friend' in through) || !through.friend || npcProfile(life, through).formerFriend || contactIssue(life, through) ||
    takingSpace(life, through.id)) return undefined;
  return (life.social.graph ?? []).filter((edge) => countsTowardGraph(edge) && edge.people.includes(through.id) && (edge.type === 'friend' || edge.type === 'close'))
    .map(({ people }) => findContact(life, people.find((id) => id !== through.id)))
    .find((person) => person?.alive && person.city === life.character.city && !contactIssue(life, person, { allowUnmet: true }) &&
      'friend' in person && !person.friend && person.bond.familiarity < 36);
}

export function socialCircle(life: Life, person: Contact) {
  const connections: string[] = [];
  const roles: Record<SocialEdge['type'], string> = { acquaintance: 'acquaintance', friend: 'friend', close: 'close friend', rival: 'rival' };
  for (const { people, type, state } of life.social.graph ?? []) {
    if (!people.includes(person.id)) continue;
    const other = findContact(life, people.find((id) => id !== person.id));
    if (other) connections.push(`${other.name} · ${roles[type]}${state && state !== 'active' ? ` (${state})` : ''}`);
  }
  return connections.length ? [{ label: 'Social Circle', value: connections.join(', ') }] : [];
}

export function introductionIssue(life: Life, through: Contact) {
  if (life.pending || life.character.causeOfDeath) return 'Resolve the current life event first.';
  return possibleIntroduction(life, through) ? null : 'They have nobody new to introduce right now.';
}

export function introduceThroughFriend(life: Life, id: string) {
  const through = findContact(life, id);
  if (!through) return 'This person is unavailable.';
  const issue = introductionIssue(life, through);
  if (issue) return issue;
  const person = possibleIntroduction(life, through)!;
  const known = hasMetPlayer(life, person.id);
  const unavailable = availability(life, person, { key: 'friend-introduction', location: 'local', demanding: true });
  if (known || !unavailable) trackConnection(life, person.id, 'introduction');
  const story = unavailable ? `${through.name} offered to arrange a meeting with ${person.name}. ${unavailable.reason}` :
    known ? `${through.name} got me and ${person.name} together. The three of us stayed to catch up.` :
    `${through.name} introduced me to their friend ${person.name}. The three of us stayed to talk for a while.`;
  if (!unavailable) {
    const first = recordFirstMeeting(life, person, `Through my friend ${through.name}`);
    ensureNpc(life, person).introduced = true;
    person.bond.familiarity = clamp(person.bond.familiarity + 9);
    successfulContact(life, person);
    if (first) relationshipMemory(life, person.id, 'meeting', 3, true, { text: story, source: 'experienced' });
    remember(life, person, story);
  }
  recordNotice(life, 'community', unavailable ? 'Maybe Another Time' : known ? 'A Catch-Up' : 'An Introduction', story);
  return null;
}
