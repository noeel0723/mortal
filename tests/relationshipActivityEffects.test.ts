import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventById } from '../src/data/events.ts';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { npcProfile } from '../src/engine/npcs.ts';
import { findContact } from '../src/engine/school.ts';
import { relationshipSatisfaction, relationshipState, socialReturn } from '../src/engine/relationships.ts';
import { advance } from '../src/engine/simulation.ts';
import type { ConnectionKind } from '../src/engine/connectionActions.ts';
import type { Action, Life } from '../src/engine/types.ts';

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function ageTo(life: Life, age: number) {
  while (life.pending || life.character.age < age) {
    const pending = life.pending;
    if (!pending) life = act(life, { type: 'age' });
    else {
      const choices = eventById.get(pending)!.choices!;
      life = act(life, { type: 'choose', event: pending, choice: (choices.find(({ id }) => id === 'pass') ?? choices[0]!).id });
    }
  }
  life.notices = [];
  return life;
}

const parentId = 'parent-1';
const grandparentId = 'npc-grandparent-1';
const child = () => ageTo(createLife(3), 4);
const connection = (action: ConnectionKind, person = parentId): Action => ({ type: 'connection', person, action });
const lastResult = (life: Life) => life.notices.at(-1)!.relationships![0]!;

test('actual age-four Play Together and a supervised grandparent visit report the exact score and core changes', () => {
  const life = child();
  for (const [action, id, expected] of [
    ['play', parentId, { affection: 4, familiarity: 4, trust: 2 }],
    ['visit', grandparentId, { affection: 4, familiarity: 3, trust: 2 }],
  ] as const) {
    const original = findContact(life, id)!;
    const next = act(life, connection(action, id));
    const restored = decodeLife(JSON.stringify(next));
    const after = findContact(restored, id)!;
    const result = lastResult(restored);
    assert.equal(result.person, id);
    assert.equal(result.before, relationshipSatisfaction(life, original));
    assert.equal(result.after, relationshipSatisfaction(restored, after));
    assert.ok(result.after > result.before);
    assert.deepEqual(Object.fromEntries(Object.entries(result.bond).map(([key, { before, after }]) => [key, after - before])), expected);
    const story = restored.journal.at(-1)!.text;
    assert.ok(story.includes(original.name));
    if (action === 'visit') assert.match(story, /I went with .* to visit/);
    else assert.match(story, /pretend shop|built a tower|rolled a ball/);
    assert.ok(npcProfile(restored, after).memories.some(({ text }) => text === story));
  }
});

test('support types affect distinct dimensions and display clamped player changes', () => {
  const life = child();
  const parent = findContact(life, parentId)!;
  Object.assign(parent.bond, { affection: 88, trust: 88, respect: 86, familiarity: 86, compatibility: 86, resentment: 0 });
  Object.assign(life.character.attributes, { stress: 14, health: 95, happiness: 99 });
  const profile = npcProfile(life, parent);
  profile.traits.empathy = 95;
  const help = act(life, connection('help'));
  const comfort = act(life, connection('comfort'));
  const gain = (result: Life, key: 'affection' | 'trust') => {
    const { before, after } = lastResult(result).bond[key]!;
    return after - before;
  };
  assert.ok(gain(comfort, 'affection') > gain(help, 'affection'));
  assert.ok(gain(help, 'trust') > gain(help, 'affection'));
  assert.equal(comfort.journal.at(-1)!.changes.happiness, 1);
  assert.ok(comfort.journal.at(-1)!.changes.stress! < help.journal.at(-1)!.changes.stress!);
  assert.equal(comfort.character.bank, life.character.bank);
});

test('unavailability and neutral outcomes show honest zeros while conflict never erases familiarity', () => {
  const life = child();
  const parent = findContact(life, parentId)!;
  const neutral = act(life, connection('comfort'));
  assert.equal(lastResult(neutral).after, lastResult(neutral).before);
  assert.deepEqual(lastResult(neutral).bond, {});
  parent.health = 32;
  const unavailable = act(life, connection('play'));
  assert.equal(lastResult(unavailable).after, lastResult(unavailable).before);
  assert.deepEqual(findContact(unavailable, parentId)?.bond, parent.bond);
  assert.deepEqual(npcProfile(unavailable, findContact(unavailable, parentId)!).memories, npcProfile(life, parent).memories);
  assert.match(unavailable.journal.at(-1)!.text, /wasn’t a good time/);

  parent.health = 80;
  Object.assign(parent.bond, { affection: 10, trust: 10, respect: 10, familiarity: 15, compatibility: 10, resentment: 55 });
  life.character.attributes.stress = 96;
  const tense = act(life, connection('help'));
  const changed = findContact(tense, parentId)!.bond;
  assert.ok(changed.trust < parent.bond.trust && changed.resentment > parent.bond.resentment);
  assert.equal(changed.familiarity, parent.bond.familiarity);
  assert.ok(!relationshipState(tense, parentId)?.memories.some(({ kind, impact }) => kind === 'support' && impact > 0));
  const declined = act(life, connection('toy'));
  assert.deepEqual(findContact(declined, parentId)?.bond, parent.bond);
  assert.equal(npcProfile(declined, findContact(declined, parentId)!).savings, npcProfile(life, parent).savings);
});

test('similar actions share diminishing returns, material requests are limited, and Age Up renews opportunities', () => {
  const life = child();
  const play = connection('play');
  const together = { type: 'interact', person: parentId, activity: 'family-time' } as const;
  const once = act(life, play);
  assert.equal(socialReturn(once, parentId, 'family-time'), 1);
  let repeated = act(once, together);
  assert.ok(socialReturn(repeated, parentId, 'connection:play') < 1);
  for (let index = 0; index < 6; index++) repeated = act(repeated, index % 2 ? together : play);
  assert.equal(socialReturn(repeated, parentId, 'connection:visit'), 0);
  assert.deepEqual(lastResult(repeated).bond, {});
  const toy = act(life, connection('toy'));
  assert.match(advance(toy, connection('toy')).error ?? '', /already helped/);
  assert.ok(npcProfile(toy, findContact(toy, parentId)!).savings < npcProfile(life, findContact(life, parentId)!).savings);
  const next = ageTo(repeated, 5);
  assert.equal(socialReturn(next, parentId, 'connection:play'), 1);
  assert.ok(Object.values(findContact(next, parentId)!.bond).every((value) => value >= 0 && value <= 100));
});

test('subjective management changes attachment without granting mutual bond effects', () => {
  const life = child();
  const parent = findContact(life, parentId)!;
  const close = act(life, connection('mark-close'));
  const distant = act(close, connection('mark-distant'));
  assert.equal(relationshipState(close, parentId)?.perspective?.player, 92);
  assert.equal(relationshipState(distant, parentId)?.perspective?.player, 25);
  assert.deepEqual(findContact(distant, parentId)?.bond, parent.bond);
  assert.equal(distant.notices.at(-1)?.relationships, undefined);
});

test('financial support records the actual transfer once and notice validation rejects impossible values', () => {
  const life = ageTo(createLife(3), 20);
  const parent = life.family.find(({ alive }) => alive)!;
  assert.ok(parent);
  Object.assign(parent.bond, { affection: 90, trust: 90, respect: 90, familiarity: 90, compatibility: 90, resentment: 0 });
  Object.assign(life.character.attributes, { health: 95, stress: 0 });
  const profile = npcProfile(life, parent);
  profile.savings = 15000;
  profile.traits.empathy = 95;
  const ask = connection('funding', parent.id);
  const next = act(life, ask);
  const restored = decodeLife(JSON.stringify(next));
  assert.equal(restored.character.bank - life.character.bank, 1200);
  assert.equal(npcProfile(restored, findContact(restored, parent.id)!).savings, profile.savings - 1200);
  assert.equal(restored.transactions.length, life.transactions.length + 1);
  assert.equal(restored.journal.at(-1)!.changes.bank, 1200);
  assert.match(advance(restored, ask).error ?? '', /already helped/);
  lastResult(restored).after = 101;
  assert.throws(() => decodeLife(JSON.stringify(restored)));
});
