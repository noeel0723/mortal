import assert from 'node:assert/strict';
import test from 'node:test';
import { hasTalent, specialTalents, talentClubBonus, talentPhysiqueLabel } from '../src/data/talents.ts';
import { talents as creationTalents } from '../src/data/veyra.ts';
import { decodeLife } from '../src/database/codec.ts';
import { combatDebutIssues, combatRequiredSkill } from '../src/engine/combat.ts';
import { createLife } from '../src/engine/create.ts';
import { actingSkillScore, creatorSkillScore, fameReadiness, musicSkillScore } from '../src/engine/fame.ts';
import { initialLifestyle } from '../src/engine/lifestyleState.ts';
import { advance } from '../src/engine/simulation.ts';
import { skillAt } from '../src/engine/skills.ts';
import { sportsEntryIssues } from '../src/engine/sportsCareer.ts';
import type { Life, Talent } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';

function customLife(seed: number, talent: Talent | null, age = 20): Life {
  const life = createLife(seed, {
    firstName: 'Kai',
    lastName: 'Santoso',
    gender: 'man',
    country: 'Indonesia',
    city: 'Jakarta',
    background: 'middle-income',
    birthYear: 2026,
    talent,
  });
  life.character.age = age;
  life.year = 2026 + age;
  life.character.education = 'completed';
  life.character.bank = 50_000;
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, 'id');
  return life;
}

test('Creation catalog exposes exactly the 5 Special Talents and Sports gives Athletic Build + lower pro gate', () => {
  assert.deepEqual([...creationTalents], [...specialTalents]);
  assert.equal(creationTalents.length, 5);

  const plain = customLife(701, null, 20);
  const athlete = customLife(701, 'sports', 20);

  assert.equal(talentPhysiqueLabel(athlete.character.talent), 'Athletic Build');
  assert.ok(athlete.character.attributes.athleticism > plain.character.attributes.athleticism);
  assert.ok(initialLifestyle(athlete).strength > initialLifestyle(plain).strength);
  assert.ok(initialLifestyle(athlete).endurance > initialLifestyle(plain).endurance);
  assert.equal(talentClubBonus('sports', 'football'), 15);
  assert.equal(talentClubBonus('sports', 'basketball'), 15);

  // Fast-track pro entry gate (-10 skill requirement) while non-talent still can enter via hard work
  athlete.character.attributes.athleticism = 75;
  athlete.character.attributes.health = 85;
  plain.character.attributes.athleticism = 75;
  plain.character.attributes.health = 85;
  athlete.skills.entries.football = { ...skillAt(athlete, 'football'), proficiency: 48, firstYear: 2044, lastYear: 2046 };
  plain.skills.entries.football = { ...skillAt(plain, 'football'), proficiency: 48, firstYear: 2044, lastYear: 2046 };
  assert.equal(sportsEntryIssues(athlete, 'football').some((m) => m.includes('Football skill')), false);
  assert.equal(sportsEntryIssues(plain, 'football').some((m) => m.includes('Football skill')), true);
});

test('Combat Talent lowers MMA/Boxing gate and defeats Street Mugger while non-talent gets injured', () => {
  const fighter = customLife(702, 'combat', 22);
  const civilian = customLife(702, null, 22);

  assert.equal(talentPhysiqueLabel(fighter.character.talent), 'Fighter Frame');
  assert.equal(combatRequiredSkill(fighter), 25);
  assert.equal(combatRequiredSkill(civilian), 35);

  fighter.character.attributes.health = 85;
  civilian.character.attributes.health = 85;
  fighter.skills.entries['martial-arts'] = { ...skillAt(fighter, 'martial-arts'), proficiency: 28, firstYear: 2046, lastYear: 2048 };
  civilian.skills.entries['martial-arts'] = { ...skillAt(civilian, 'martial-arts'), proficiency: 28, firstYear: 2046, lastYear: 2048 };
  assert.equal(combatDebutIssues(fighter).length, 0);
  assert.ok(combatDebutIssues(civilian).some((m) => m.includes('35%')));

  // Street mugger interactive choice
  fighter.pending = 'street-mugger';
  const repBefore = fighter.character.attributes.reputation;
  const win = advance(fighter, { type: 'choose', event: 'street-mugger', choice: 'fight' });
  assert.ok(win.life, win.error);
  assert.ok(win.life.character.attributes.reputation > repBefore);
  assert.equal(win.life.character.bank, 50_000);
  assert.equal(win.life.illnesses.length, 0);

  civilian.pending = 'street-mugger';
  civilian.skills.entries['martial-arts'].proficiency = 5;
  const lose = advance(civilian, { type: 'choose', event: 'street-mugger', choice: 'fight' });
  assert.ok(lose.life, lose.error);
  assert.ok(lose.life.character.bank < 50_000);
  assert.ok(lose.life.illnesses.some((c) => c.illness === 'muscle-strain'));
});

test('Singing, Acting, and Spotlight (Creator) boost clubs, Fame readiness, viral/open-mic events, and legacy codec compatibility', () => {
  const plain = customLife(703, null, 20);
  const singer = customLife(703, 'singing', 20);
  const actor = customLife(703, 'acting', 20);
  const creator = customLife(703, 'creator', 20);

  // Club audition/application advantages
  assert.equal(talentClubBonus('singing', 'music'), 16);
  assert.equal(talentClubBonus('singing', 'band'), 16);
  assert.equal(talentClubBonus('acting', 'drama'), 16);
  assert.equal(talentClubBonus('creator', 'council'), 14);

  // Fame track readiness advantages
  assert.ok(musicSkillScore(singer) > musicSkillScore(plain));
  assert.ok(actingSkillScore(actor) > actingSkillScore(plain));
  assert.ok(creatorSkillScore(creator) > creatorSkillScore(plain));
  assert.ok(fameReadiness(singer, 'musician').breakout > fameReadiness(plain, 'musician').breakout);
  assert.ok(fameReadiness(actor, 'actor').breakout > fameReadiness(plain, 'actor').breakout);
  assert.ok(fameReadiness(creator, 'creator').breakout > fameReadiness(plain, 'creator').breakout);

  // Viral moment event rewards Spotlight talent
  creator.pending = 'viral-moment';
  const viral = advance(creator, { type: 'choose', event: 'viral-moment', choice: 'ride-wave' });
  assert.ok(viral.life, viral.error);
  assert.ok(viral.life.character.bank > 50_000);

  // Open mic rewards Singing talent
  singer.pending = 'open-mic-stage';
  const mic = advance(singer, { type: 'choose', event: 'open-mic-stage', choice: 'sing' });
  assert.ok(mic.life, mic.error);
  assert.ok(mic.life.character.attributes.reputation > singer.character.attributes.reputation);

  // Strict codec round-trip for new talent + backwards-compatibility for legacy talents
  const decodedNew = decodeLife(JSON.stringify(viral.life));
  assert.equal(decodedNew.character.talent, 'creator');

  const legacy = customLife(704, 'athletic', 20);
  assert.equal(hasTalent(legacy, 'sports'), true);
  const decodedLegacy = decodeLife(JSON.stringify(legacy));
  assert.equal(decodedLegacy.character.talent, 'athletic');
});
