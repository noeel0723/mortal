import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { defaultDatingProfile } from '../src/engine/dating.ts';
import { pendingDatingProfile } from '../src/engine/datingDiscovery.ts';
import { loveInterestGender, playerGender } from '../src/engine/identity.ts';
import { changeRomance, loveIssue } from '../src/engine/love.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { datingCandidates } from '../src/socialView.ts';

function fixture(age = 28) {
  const life = createLife(117, undefined, ['woman']);
  life.character.age = age;
  life.year += age;
  life.world = newWorld(life.seed, life.year, true);
  return life;
}

function apply(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

test('identity edits preserve appearance, birth surname, existing relationships and pregnancy through save reload', () => {
  const life = fixture();
  const partner = makeNpc(life, 'npc-identity-partner', 29, 'Acquaintance', undefined, { gender: 'man' });
  life.social.people.push(partner);
  ensureNpc(life, partner);
  changeRomance(life, partner.id, 'dating', 'We started dating.');
  life.social.pregnancies = [{ mother: 'self', father: partner.id, dueYear: life.year + 1 }];
  let updated = apply(life, { type: 'change-name', firstName: ' Avery ', lastName: 'Reyes' });
  updated = apply(updated, { type: 'set-gender-identity', gender: 'man' });
  updated = apply(updated, { type: 'set-sexuality', sexuality: 'straight' });
  const reloaded = decodeLife(JSON.stringify(updated));
  assert.equal(reloaded.character.firstName, 'Avery');
  assert.equal(reloaded.character.lastName, 'Reyes');
  assert.equal(reloaded.character.birthSurname, life.character.birthSurname);
  assert.equal(playerGender(reloaded.character), 'man');
  assert.equal(loveInterestGender(reloaded), 'woman');
  assert.deepEqual(reloaded.character.appearance, life.character.appearance);
  assert.deepEqual(reloaded.social.parents, life.social.parents);
  assert.deepEqual(reloaded.social.romances, life.social.romances);
  assert.deepEqual(reloaded.social.pregnancies, life.social.pregnancies);
  assert.match(advance(life, { type: 'change-name', firstName: '123', lastName: 'Reyes' }).error ?? '', /valid first and last name/);
  const bad = { ...updated, character: { ...updated.character, sexuality: 'unknown' } };
  assert.throws(() => decodeLife(JSON.stringify(bad)), /invalid character data/);
});

test('sexuality filters new matches and starts searching with no relationship goal', () => {
  const life = fixture();
  life.social.datingProfile = { ...defaultDatingProfile, gender: 'man', goal: 'not-looking', distance: 'distant' };
  assert.equal(loveInterestGender(life), 'man');
  for (const [sexuality, expected] of [['straight', 'man'], ['gay', 'woman'], ['bisexual', undefined]] as const) {
    const changed = apply(life, { type: 'set-sexuality', sexuality });
    assert.equal(loveInterestGender(changed), expected);
    for (const source of ['date', 'app', 'lgbtq'] as const) {
      const found = apply(changed, { type: 'dating-match', source });
      const candidate = pendingDatingProfile(found);
      assert.ok(candidate, `${sexuality} should have at least one compatible candidate for ${source}`);
      if (expected) assert.equal(candidate.person.gender, expected);
      if (source === 'date') assert.equal(candidate.person.city, life.character.city);
      assert.deepEqual(pendingDatingProfile(decodeLife(JSON.stringify(found))), candidate);
    }
  }
  const teen = apply(fixture(13), { type: 'set-sexuality', sexuality: 'gay' });
  assert.match(advance(teen, { type: 'dating-match', source: 'date' }).error ?? '', /age 18/);
  const man = makeNpc(life, 'npc-incompatible-crush', 29, 'Acquaintance', undefined, { gender: 'man' });
  life.social.people.push(man);
  ensureNpc(life, man);
  assert.ok(datingCandidates(life).some(({ id }) => id === man.id));
  const declared = apply(life, { type: 'set-sexuality', sexuality: 'gay' });
  assert.match(loveIssue(declared, { type: 'romance', action: 'interest', person: man.id }) ?? '', /dating interest/);
  assert.ok(!datingCandidates(declared).some(({ id }) => id === man.id));
});
