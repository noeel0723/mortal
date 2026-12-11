import { recordNotice } from './eventNotices.ts';
import { relationshipResult, relationshipSnapshot, socialMood } from './activityEffects.ts';
import { sharedHobbies } from './hobbies.ts';
import { allContacts, ensureNpc, isFamily, npcProfile, npcRandom, remember } from './npcs.ts';
import { clamp, record } from './journal.ts';
import { activeFor, communicationEnded, lastSuccessfulContact, relationshipGrace, relationshipMemory, relationshipState, stateFor, successfulContact, takingSpace, trackConnection, visibleConcerns } from './relationships.ts';
import { friendshipStory } from './relationshipStories.ts';
import { availability } from './socialContext.ts';
import { canMakeFriend } from './workplace.ts';
import type { FriendshipStage } from './localSocialTypes.ts';
import type { Contact, Life } from './types.ts';

export const friendshipLabels: Record<FriendshipStage, string> = {
  acquaintance: 'Acquaintance', casual: 'Casual Friend', friend: 'Friend', close: 'Close Friend', best: 'Best Friend',
  distant: 'Distant Friend', estranged: 'Estranged Friend', former: 'Former Friend',
};

export function friendshipStage(life: Life, person: Contact): FriendshipStage {
  const profile = npcProfile(life, person);
  if (profile.formerFriend) return 'former';
  if (!('friend' in person) || !person.friend) return 'acquaintance';
  const breakup = life.social.romances.find(({ person: id }) => id === person.id)?.ended;
  if (breakup != null && (profile.friendsSince ?? -1) < breakup && !relationshipState(life, person.id)?.memories.some(({ kind, year, text }) =>
    kind === 'reconciliation' && year >= breakup && !!text && /(?:rebuild|another chance).*friendship|friendship.*another chance/i.test(text))) return 'former';
  if (profile.friendship) return profile.friendship.stage;
  const years = life.year - profile.met;
  const score = person.bond.affection * .52 + person.bond.trust * .35 + profile.traits.loyalty * .13;
  if (years >= 4 && score >= 80 && profile.memories.length >= 4) return 'best';
  if (years >= 2 && score >= 66 && profile.memories.length >= 2) return 'close';
  return 'friend';
}

export function friendshipWillingness(life: Life, person: Contact) {
  const { affection, trust, respect, familiarity, compatibility, resentment } = person.bond;
  const profile = npcProfile(life, person);
  return affection * .18 + trust * .22 + respect * .13 + familiarity * .16 + compatibility * .15 +
    profile.traits.empathy * .09 + profile.traits.sociability * .07 + Math.min(15, sharedHobbies(life, person).length * 6) -
    resentment * .55 + Math.min(12, (profile.friendship?.experiences ?? 0) * 2) + rememberedSupport(life, person.id) * .45;
}

export function rememberedSupport(life: Life, id: string) {
  const state = relationshipState(life, id);
  return Math.min(18, (state?.memories ?? []).reduce((sum, { kind, impact, source, activity }) =>
    sum + (source !== 'reported' && kind === 'support' && activity !== 'social-friend-aid' && activity !== 'ask-advice' && impact > 0 ? impact : 0), 0));
}

export function friendshipResponse(life: Life, person: Contact) {
  const before = relationshipSnapshot(life, person);
  const issue = availability(life, person, { key: 'friendship', location: 'remote' });
  const score = friendshipWillingness(life, person);
  const disposition = npcRandom(life, `friendship-willingness:${person.id}`, life.year).integer(-16, 16);
  const profile = ensureNpc(life, person);
  const repeated = profile.friendship?.offered === life.year;
  const former = friendshipStage(life, person) === 'former';
  const strained = former && (person.bond.resentment >= 45 || profile.friendship?.reason === 'conflict' &&
    ((profile.friendship.recovery ?? 0) < 2 || visibleConcerns(life, person.id).some(({ severity }) => severity >= 35)));
  trackConnection(life, person.id, 'friendship');
  const accepted = !issue && !repeated && !strained && score + disposition >= 47;
  if (accepted) {
    acceptFriendship(life, person);
    return;
  }
  const stage = former && !profile.formerFriend ? 'friend' : friendshipStage(life, person);
  profile.friendship = { ...(profile.friendship ?? { stage, changed: life.year, experiences: 0 }), offered: life.year };
  const text = issue ? `${person.name} said this wasn’t a good time. ${issue.reason}` : score >= 35 ?
    `${person.name} wanted to stay acquaintances for now. We agreed to keep getting to know each other.` :
    `${person.name} said they didn’t feel ready for a friendship. I respected their answer.`;
  if (!issue && !repeated) remember(life, person, text);
  recordNotice(life, 'community', issue ? 'Maybe Another Time' : 'A Friendship Offer', text).relationships = [relationshipResult(life, person, before)];
}

export function acceptFriendship(life: Life, person: Contact, earned = false) {
  if (!('friend' in person)) return;
  const before = relationshipSnapshot(life, person);
  const profile = ensureNpc(life, person);
  const experiences = profile.friendship?.experiences ?? 0;
  const returning = friendshipStage(life, person) === 'former';
  if (returning) profile.friendsSince = life.year;
  person.friend = true;
  profile.formerFriend = false;
  const state = relationshipState(life, person.id);
  if (state) delete state.archived;
  profile.friendsSince ??= life.year;
  profile.friendship = { stage: 'casual', experiences, changed: life.year, last: life.year };
  const story = returning ? `${person.name} and I agreed to give our friendship another chance.` :
    earned ? `After getting to know each other over time, ${person.name} and I became friends.` :
    `${friendshipStory(life, person)} We both wanted to stay in touch.`;
  successfulContact(life, person);
  relationshipMemory(life, person.id, returning ? 'reconciliation' : 'meeting', 5, true, { text: story, source: 'experienced' });
  remember(life, person, story);
  const notice = recordNotice(life, 'community', returning ? 'A Friendship Rebuilt' : 'A New Friend', story,
    earned || returning ? undefined : socialMood(life, 5));
  notice.relationships = [relationshipResult(life, person, before)];
}

export function friendshipExperience(life: Life, person: Contact, quality: number) {
  if (!('friend' in person) || !person.alive || communicationEnded(life, person.id) ||
    (quality < .60 && quality > -.35) || isFamily(life, person.id) || activeFor(life, person.id) ||
    person.role === 'Teacher' || person.role === 'Professor') return;
  const profile = ensureNpc(life, person);
  const stage = friendshipStage(life, person);
  const current = profile.friendship ?? { stage: stage === 'former' && !profile.formerFriend ? 'friend' as const : stage,
    experiences: person.friend ? Math.min(4, profile.memories.length) : 0, changed: life.year };
  if (quality < 0) {
    if (person.friend && current.last !== life.year) profile.friendship = { ...current, strain: Math.min(8, (current.strain ?? 0) + 1), recovery: 0, last: life.year };
    return;
  }
  if (stage === 'former' || stage === 'estranged' || stage === 'distant') {
    if (current.lastRecovery === life.year || takingSpace(life, person.id)) return;
    const recovery = Math.min(4, (current.recovery ?? 0) + 1);
    const serious = stage === 'estranged' || current.reason === 'conflict';
    const repaired = !visibleConcerns(life, person.id).some(({ severity }) => severity >= 35) && person.bond.resentment < 40;
    const easy = stage === 'distant' && !serious && person.bond.trust >= 58 && person.bond.resentment < 25;
    if (recovery >= (serious ? 3 : easy ? 1 : 2) && (life.year > current.changed || easy) && repaired && person.bond.trust >= (serious ? 42 : 33)) {
      if (stage === 'former') {
        acceptFriendship(life, person, true);
        return;
      }
      const healthy = easy && current.experiences >= 4 && person.bond.trust >= 66 && person.bond.respect >= 48;
      profile.friendship = { stage: easy ? healthy ? 'close' : 'friend' : 'casual', experiences: current.experiences, changed: life.year, last: life.year };
      const story = `${person.name} and I started to rebuild our friendship after making time for each other again.`;
      relationshipMemory(life, person.id, 'reconciliation', 10, true, { text: story, source: 'experienced' });
      remember(life, person, story);
      recordNotice(life, 'community', 'A Friendship Rebuilt', story);
    } else profile.friendship = { ...current, recovery, lastRecovery: life.year };
    return;
  }
  const gain = current.last === life.year ? 0 : quality >= .95 ? 2 : 1;
  const experiences = Math.min(32, current.experiences + gain);
  const years = life.year - (profile.friendsSince ?? profile.met);
  const { trust, respect, familiarity, resentment } = person.bond;
  const score = friendshipWillingness(life, person);
  let next = stage;
  if (stage === 'casual' && life.year > current.changed && experiences >= 2 && trust >= 38 && familiarity >= 30 && score >= 50) next = 'friend';
  if (stage === 'friend' && years >= 2 && experiences >= 4 && trust >= 56 && respect >= 48 && score >= 59) next = 'close';
  if (stage === 'close' && years >= 4 && experiences >= 7 && trust >= 72 && respect >= 62 && resentment <= 16 && score >= 71) next = 'best';
  profile.friendship = { ...current, stage: next, experiences, changed: next === stage ? current.changed : life.year, last: life.year,
    strain: Math.max(0, (current.strain ?? 0) - (gain > 0 ? 1 : 0)) };
  if (!person.friend && stage === 'acquaintance' && current.last !== undefined && gain > 0 && experiences >= 3 && trust >= 50 &&
    familiarity >= 38 && resentment <= 20 && score >= 61 && canMakeFriend(person) && !isFamily(life, person.id) &&
    !activeFor(life, person.id) && !takingSpace(life, person.id)) {
    acceptFriendship(life, person, true);
    return;
  }
  if (next !== stage) {
    const story = `After the time we’d spent together, ${person.name} and I had grown closer. I now considered them a ${friendshipLabels[next].toLowerCase()}.`;
    remember(life, person, story);
    recordNotice(life, 'community', 'A Friendship Grew', story);
  }
}

export function advanceFriendships(life: Life) {
  for (const person of allContacts(life)) {
    if (!person.alive || !('friend' in person) || !person.friend || isFamily(life, person.id) || activeFor(life, person.id)) continue;
    const profile = ensureNpc(life, person);
    const stage = friendshipStage(life, person);
    if (stage === 'former') continue;
    const current = profile.friendship ?? { stage, experiences: 0, changed: profile.friendsSince ?? profile.met };
    profile.friendship ??= current;
    const state = relationshipState(life, person.id);
    const last = lastSuccessfulContact(life, person);
    const years = life.year - last;
    const meaningful = life.year - (state?.lastMeaningful ?? last);
    const reserve = (stage === 'best' ? 3 : stage === 'close' ? 2 : 0) + Number(profile.traits.loyalty >= 65) +
      Number(rememberedSupport(life, person.id) >= 8) + Number(life.year - (profile.friendsSince ?? profile.met) >= 10) +
      Number((state?.perspective?.npc ?? 0) >= 75) + Number(state?.memories.some(({ impact, significance }) => impact >= 12 && significance === 'major') ?? false);
    const severity = visibleConcerns(life, person.id)[0]?.severity ?? 0;
    const conflict = severity >= 55 || (person.bond.resentment >= 61 && (person.bond.trust < 40 || person.bond.respect < 38));
    const grace = relationshipGrace(life, person);
    const distant = years >= Math.max(grace + 1, 4 + reserve) || (meaningful >= 8 + reserve && years >= 3);
    const strain = clamp(Math.max(0, Math.min(8, (current.strain ?? 0) + (conflict || distant ? 1 : -1))));
    let next: FriendshipStage = stage;
    if (distant && strain >= 2) person.bond.affection = clamp(person.bond.affection - (profile.traits.loyalty >= 65 ? 1 : 2));
    if (conflict && strain >= 2 && stage !== 'estranged') next = 'estranged';
    else if (stage === 'estranged' && conflict && life.year - current.changed >= 3 && person.bond.trust < 25) next = 'former';
    else if (distant && strain >= 3 && stage !== 'distant' && stage !== 'estranged') next = 'distant';
    else if (stage === 'distant' && years >= 10 + reserve && life.year - current.changed >= 4 && person.bond.affection < 48) next = 'former';
    if (next === stage && strain === (current.strain ?? 0)) continue;
    profile.friendship = { ...current, stage: next, strain, changed: next === stage ? current.changed : life.year,
      ...(next !== stage ? { recovery: 0, reason: conflict ? 'conflict' as const : 'drift' as const } : {}) };
    if (next === stage) continue;
    profile.formerFriend = next === 'former';
    if (next === 'estranged' && !communicationEnded(life, person.id) && !takingSpace(life, person.id)) {
      stateFor(life, person.id).apartUntil = life.year + 1;
    }
    const story = `${person.name} ${next === 'estranged' ? 'asked for some space after our disagreements.' : next === 'former' ?
      'decided our friendship had come to an end.' : 'and I had been hearing from each other less. Our friendship felt more distant.'}`;
    remember(life, person, story);
    if (next === 'former') recordNotice(life, 'community', 'A Friendship Ended', story);
    else record(life, 'community', story);
  }
}
