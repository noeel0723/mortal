import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesLegacyAptitude } from '../src/data/talents.ts';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { famousRoleLabel, isOfficiallyFamous } from '../src/engine/fame.ts';
import { advance } from '../src/engine/simulation.ts';
import { skillAt } from '../src/engine/skills.ts';
import { socialMediaActionIssue, socialPromoQuote, totalSocialFollowers } from '../src/engine/socialMedia.ts';
import { enqueueSportsAwardNotice } from '../src/engine/sportsAwards.ts';
import { sportsEntryIssues } from '../src/engine/sportsCareer.ts';
import type { Life, Talent } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { eventPopup } from '../src/eventView.ts';

function makeLife(seed: number, age = 22, talent: Talent | null = 'creator'): Life {
  const life = createLife(seed, {
    firstName: 'Raka',
    lastName: 'Wijaya',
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
  life.character.attributes.health = 88;
  life.character.attributes.energy = 90;
  life.character.attributes.charisma = 78;
  life.character.attributes.looks = 76;
  life.character.bank = 80_000;
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, 'id');
  return life;
}

test('Logic fixes: legacy aptitude mapping, Combat blocks Football/Basketball, auto Public Fame & Sports Award popup', () => {
  assert.equal(matchesLegacyAptitude('sports', 'athletic'), true);
  assert.equal(matchesLegacyAptitude('combat', 'athletic'), true);
  assert.equal(matchesLegacyAptitude('singing', 'creative'), true);
  assert.equal(matchesLegacyAptitude('acting', 'creative'), true);
  assert.equal(matchesLegacyAptitude('creator', 'social'), true);

  let life = makeLife(901, 23, 'combat');
  life.skills.entries['martial-arts'] = { ...skillAt(life, 'martial-arts'), proficiency: 75, best: 75, experience: 750, sessions: 12, firstYear: 2046, lastYear: 2049, discovered: 2046 };
  life = advance(life, { type: 'combat-debut', discipline: 'mma', weightClass: 'welterweight' }).life!;

  // Fix #2: Active Combat career blocks Football/Basketball entry
  assert.ok(sportsEntryIssues(life, 'football').some((msg) => msg.includes('Combat Sports')));
  assert.ok(sportsEntryIssues(life, 'basketball').some((msg) => msg.includes('Combat Sports')));

  // Fix #1: Global Championship initializes Public Fame even without entering Fame career
  assert.equal(life.fame, undefined);
  life.combat!.wins = 8;
  life.combat!.attributes = { striking: 88, secondary: 86, cardio: 86, iq: 85 };
  life = advance(life, { type: 'combat-promote', tier: 'global' }).life!;
  assert.ok(life.fame, 'Global Championship should auto-initialize public fame');
  assert.equal(life.fame!.activeTrack, null);
  assert.ok(life.fame!.fame >= 10);

  // Fix #6: Interactive Sports Award popup (Pawn / Accept / Refuse) + strict codec
  while (life.notices.length) life = advance(life, { type: 'acknowledge-event', entry: life.notices[0]!.entry }).life!;
  enqueueSportsAwardNotice(life, 'basketball', 'Sixth Man Award', 'You won the Sixth Man Award!', 95_000);
  const popup = eventPopup(life);
  assert.ok(popup);
  assert.equal(popup.presentation, 'decision');
  assert.equal(popup.category.label, 'Sports');
  assert.equal(popup.title, 'Sixth Man Award');
  assert.equal(popup.actions.length, 3);
  assert.ok(decodeLife(JSON.stringify(life)));

  const bankBefore = life.character.bank;
  life = advance(life, { type: 'respond-sports-award', entry: life.notices[0]!.entry, choice: 'pawn' }).life!;
  assert.equal(life.character.bank, bankBefore + 95_000);
  assert.ok(decodeLife(JSON.stringify(life)));
});

test('Social Media Standalone: age gate, posting, promos, verification, Fame bridge & strict codec', () => {
  const kid = makeLife(902, 10, 'creator');
  assert.ok(socialMediaActionIssue(kid, { type: 'social-media-join', platform: 'tok' })?.includes('13'));

  let life = makeLife(903, 19, 'creator');
  life = advance(life, { type: 'social-media-join', platform: 'tok', handle: 'raka.tok' }).life!;
  assert.equal(life.socialMedia?.accounts.tok?.handle, '@raka.tok');
  assert.ok(totalSocialFollowers(life) > 0);

  // Post 4 times (hits annual cap)
  for (let i = 0; i < 4; i++) {
    const res = advance(life, { type: 'social-media-post', platform: 'tok', topic: 'comedy' });
    assert.ok(res.life, res.error);
    life = res.life;
  }
  assert.ok(socialMediaActionIssue(life, { type: 'social-media-post', platform: 'tok', topic: 'lifestyle' })?.includes('4 posts'));

  // Push followers to 60K to test Verification, Brand Promo & Famous Influencer bridge
  life.socialMedia!.accounts.tok!.followers = 60_000;
  assert.ok(socialPromoQuote(life, 'tok') >= 12_000);
  const bankBefore = life.character.bank;
  life = advance(life, { type: 'social-media-promote', platform: 'tok' }).life!;
  assert.ok(life.character.bank > bankBefore);

  life = advance(life, { type: 'social-media-verify', platform: 'tok' }).life!;
  assert.equal(life.socialMedia!.accounts.tok!.verified, true);
  assert.equal(isOfficiallyFamous(life), true);
  assert.equal(famousRoleLabel(life), 'Famous Influencer');

  // Strict codec round-trip
  const decoded = decodeLife(JSON.stringify(life));
  assert.equal(decoded.socialMedia?.accounts.tok?.verified, true);

  // Tampered codec rejection
  const tampered = JSON.parse(JSON.stringify(life)) as Record<string, unknown>;
  ((tampered.socialMedia as Record<string, unknown>).accounts as Record<string, unknown>).fakebook = { platform: 'fakebook' };
  assert.throws(() => decodeLife(JSON.stringify(tampered)));
});
