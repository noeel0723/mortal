import assert from 'node:assert/strict';
import { friendshipStage } from '../src/engine/friendships.ts';
import { localSocialIssue } from '../src/engine/localSocial.ts';
import { allContacts, isFamily, npcAnnualLimit } from '../src/engine/npcs.ts';
import { activeFor, careIssue, communicationEnded, takingSpace, visibleConcerns } from '../src/engine/relationships.ts';
import type { Life, Action } from '../src/engine/types.ts';
import { advance } from '../src/engine/simulation.ts';
import { countsTowardGraph, socialArchiveLimit, socialGraphLimit } from '../src/engine/socialGraph.ts';

export const playerSocialStrategies = ['active', 'isolated', 'family', 'career', 'long-distance', 'large-circle', 'conflict', 'reconciliation'] as const;
type Strategy = typeof playerSocialStrategies[number];
const quantiles = (list: number[]) => {
  if (!list.length) return null;
  list.sort((a, b) => a - b);
  return Object.fromEntries([.1, .5, .9].map((p) => [`p${p * 100}`, Math.round(list[Math.floor((list.length - 1) * p)]! * 100) / 100]));
};

export function playSocialStrategy(life: Life, strategy: Strategy) {
  const age = life.character.age;
  if (life.character.causeOfDeath || life.pending || age < 8 || strategy === 'isolated' || strategy === 'career' && age % 7 !== 0) return life;
  const act = (action: Action) => { life = advance(life, action).life ?? life; };
  if (strategy === 'family') {
    const parent = life.family.find(({ alive }) => alive);
    if (parent) act({ type: 'interact', person: parent.id, activity: 'family-time' });
    const child = life.social.people.find(({ id, alive, age }) => !!life.social.children[id] && alive && age <= 5);
    if (child) act({ type: 'parent-child', person: child.id, action: 'read' });
    return life;
  }
  if (age >= 12 && age <= 60 && (strategy === 'large-circle' ? age % 2 === 0 : age % 8 === 0)) {
    const gathering = { type: 'neighborhood', activity: 'gathering' } as const;
    if (!localSocialIssue(life, gathering)) act(gathering);
    if (strategy === 'large-circle') {
      const club = { type: 'community', activity: 'join', club: age % 4 === 0 ? 'chess' : 'reading' } as const;
      if (!localSocialIssue(life, club)) act(club);
      const session = { ...club, activity: 'attend' } as const;
      if (!localSocialIssue(life, session)) act(session);
    }
  }
  const people = allContacts(life).filter((person) => person.alive && 'friend' in person && !isFamily(life, person.id) &&
    !activeFor(life, person.id) && !communicationEnded(life, person.id) && !takingSpace(life, person.id));
  const friends = people.filter((person) => 'friend' in person && person.friend);
  const selected = (strategy === 'long-distance' ? friends.find((person) => person.city !== life.character.city) : undefined) ??
    (strategy === 'large-circle' && friends.length < 8 ? people.find((person) => 'friend' in person && !person.friend && person.bond.familiarity >= 21) : undefined) ??
    friends[0] ?? people.find((person) => person.bond.familiarity >= 21);
  if (!selected) return life;
  if (strategy === 'large-circle' && age % 11 === 0) {
    const quiet = people.find((person) => person.id !== selected.id && !life.social.relationships[person.id]?.archived &&
      life.year - (life.social.profiles[person.id]?.lastInteraction ?? life.year) >= 4);
    if (quiet) act({ type: 'connection', person: quiet.id, action: 'archive' });
  }
  if (strategy === 'active' && age % 3 === 0) act({ type: 'spend-time-all' });
  if (strategy === 'conflict' && 'friend' in selected && selected.friend && age % 4 !== 0) act({ type: 'interact', person: selected.id, activity: 'insult' });
  else if (strategy === 'reconciliation' && 'friend' in selected && selected.friend && age % 12 < 3) act({ type: 'interact', person: selected.id, activity: 'insult' });
  else if (strategy === 'reconciliation' && visibleConcerns(life, selected.id).length) {
    const action = !careIssue(life, selected, 'reconcile') ? 'reconcile' : 'discuss';
    act({ type: 'relationship-care', person: selected.id, action });
  } else if (strategy === 'long-distance' && selected.city !== life.character.city && !careIssue(life, selected, 'phone')) {
    act({ type: 'relationship-care', person: selected.id, action: 'phone' });
  } else act({ type: 'talk', person: selected.id });
  if ('friend' in selected && !selected.friend) act({ type: 'befriend', person: selected.id });
  return life;
}

function strategyResults() {
  return { lives: 0, transitions: {} as Record<string, number>, friendshipYears: [] as number[], former: 0, longDistanceFriendships: 0,
    saveBytes: [] as number[], maximumActiveContacts: 0, maximumArchivedContacts: 0, maximumDetailedGap: [0, 0, 0],
    maximumMemories: 0, permanentMilestones: 0, significantMemories: 0, maximumActiveEdges: 0, maximumHistoricalEdges: 0,
    detailedNpcYears: [0, 0, 0], observedNpcYears: [0, 0, 0], lightweightSamples: [0, 0, 0] };
}

export const livingNpcResults = new Map<Strategy, ReturnType<typeof strategyResults>>();
export function observeSocialLife(strategy: Strategy) {
  const result = livingNpcResults.get(strategy) ?? strategyResults();
  livingNpcResults.set(strategy, result);
  result.lives++;
  const prior = new Map<string, string>();
  const milestones = new Map<string, number>();
  return (life: Life, finalSize?: number) => {
    const { social, year } = life;
    let active = 0;
    let archived = 0;
    let detailCount = 0;
    for (const person of allContacts(life)) {
      const profile = social.profiles[person.id];
      if (!profile) continue;
      const stage = friendshipStage(life, person);
      const previous = prior.get(person.id);
      if (previous && previous !== stage) {
        const key = `${previous} → ${stage}`;
        result.transitions[key] = (result.transitions[key] ?? 0) + 1;
      }
      prior.set(person.id, stage);
      if (person.alive && social.relationships[person.id]?.archived) archived++;
      else if (person.alive) active++;
      if (person.alive && profile.progression) {
        const { tier, detailed, year: processed } = profile.progression;
        const index = tier - 1;
        if (finalSize === undefined) {
          result.observedNpcYears[index]!++;
          result.lightweightSamples[index]! += Number(processed === year);
          result.detailedNpcYears[index]! += Number(detailed === year);
        }
        detailCount += Number(detailed === year);
        result.maximumDetailedGap[index] = Math.max(result.maximumDetailedGap[index]!, year - (detailed ?? profile.met));
      }
      if (finalSize !== undefined && profile.friendsSince !== null) {
        result.friendshipYears.push(Math.max(0, (profile.formerFriend ? profile.friendship?.changed ?? year : profile.progression?.year ?? year) - profile.friendsSince));
        result.former += Number(profile.formerFriend);
        result.longDistanceFriendships += Number(!profile.formerFriend && person.city !== life.character.city);
      }
    }
    assert.ok(detailCount <= npcAnnualLimit);
    result.maximumActiveContacts = Math.max(result.maximumActiveContacts, active);
    result.maximumArchivedContacts = Math.max(result.maximumArchivedContacts, archived);
    const edges = social.graph ?? [];
    const liveEdges = edges.filter(countsTowardGraph).length;
    assert.ok(liveEdges <= socialGraphLimit && edges.length <= socialGraphLimit + socialArchiveLimit);
    result.maximumActiveEdges = Math.max(result.maximumActiveEdges, liveEdges);
    result.maximumHistoricalEdges = Math.max(result.maximumHistoricalEdges, edges.length - liveEdges);
    let memoryCount = 0;
    for (const [id, state] of Object.entries(social.relationships)) {
      memoryCount += state.memories.length;
      assert.ok(state.memories.length <= 20);
      for (const [kind, memory] of Object.entries(state.milestones)) {
        const key = `${id}:${kind}`;
        const previous = milestones.get(key);
        assert.ok(previous === undefined || previous === memory.year);
        milestones.set(key, memory.year);
      }
      if (finalSize !== undefined) result.significantMemories += state.memories.filter(({ significance }) => significance === 'major').length;
    }
    result.maximumMemories = Math.max(result.maximumMemories, memoryCount);
    if (finalSize !== undefined) {
      assert.equal(milestones.size, Object.values(social.relationships).reduce((sum, state) => sum + Object.keys(state.milestones).length, 0));
      result.permanentMilestones += milestones.size;
      result.saveBytes.push(finalSize);
    }
  };
}

export function summarizeLivingNpcs() {
  return Object.fromEntries([...livingNpcResults].map(([strategy, { friendshipYears, saveBytes, ...data }]) => [strategy, {
    ...data, friendshipYears: quantiles(friendshipYears), saveBytes: quantiles(saveBytes),
  }]));
}
