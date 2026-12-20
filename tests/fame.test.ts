import assert from 'node:assert/strict';
import { test } from 'node:test';
import { careerCard } from '../src/careerView.ts';
import { countryFlag } from '../src/data/geography.ts';
import { decodeLife } from '../src/database/codec.ts';
import { eventPopup } from '../src/eventView.ts';
import { createLife } from '../src/engine/create.ts';
import {
  activeAgentTier,
  activeFameTrack,
  fameReadiness,
  fameWeeklyHours,
  famousRoleLabel,
  isOfficiallyFamous,
  labelAdvanceQuote,
  merchCostQuote,
  projectedFameRoyalties,
  releaseCostQuote,
  tourGrossQuote,
} from '../src/engine/fame.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { annualFinanceProjection } from '../src/wealthView.ts';
import type { Life } from '../src/engine/types.ts';
import { sfxForAction } from '../web/audio.ts';

function artistLife(seed = 801): Life {
  const life = createLife(seed, {
    firstName: 'Alya',
    lastName: 'Pratama',
    gender: 'woman',
    country: 'Indonesia',
    city: 'Jakarta',
    background: 'middle-income',
    birthYear: 2026,
    talent: 'creative',
  });
  life.character.age = 20;
  life.year = 2046;
  life.world = newWorld(seed, 2046, true, 'id');
  life.pets = { records: [] };
  life.character.education = 'completed';
  life.character.bank = 1_500_000; // $15,000
  life.character.attributes.charisma = 82;
  life.character.attributes.creativity = 86;
  life.character.attributes.looks = 80;
  life.skills.entries.singing = {
    proficiency: 78, aptitude: 85, experience: 120, practiceProgress: 0,
    firstYear: 2038, lastYear: 2046, sessions: 20, best: 78, lastChange: 2,
    discovered: 2038, lastShowcase: null, showcases: [], awards: 0,
  };
  life.skills.entries.acting = {
    proficiency: 75, aptitude: 82, experience: 100, practiceProgress: 0,
    firstYear: 2038, lastYear: 2046, sessions: 18, best: 75, lastChange: 2,
    discovered: 2038, lastShowcase: null, showcases: [], awards: 0,
  };
  return life;
}

test('music artist debut, releases, label deal, tour, annual royalties, and codec round-trip', () => {
  const kid = createLife(15);
  assert.ok(advance(kid, { type: 'fame-start', track: 'musician', stageName: 'Kid Star' }).error);

  let life = artistLife(801);
  const ready = fameReadiness(life, 'musician');
  assert.ok(ready.talent >= 70 && ready.breakout >= 50);

  const started = advance(life, { type: 'fame-start', track: 'musician', stageName: 'Alya Nova', genre: 'Pop' });
  assert.ok(started.life, started.error);
  assert.equal(activeFameTrack(started.life), 'musician');
  assert.ok(careerCard(started.life).title.includes('Recording Artist'));
  assert.ok(fameWeeklyHours(started.life) > 0);
  assert.equal(sfxForAction({ type: 'fame-start', track: 'musician', stageName: 'Alya Nova' }, life, started.life), 'positive');
  life = started.life;

  // Release single & album
  const singleCost = releaseCostQuote(life, 'single');
  assert.ok(singleCost >= 2_000 && singleCost <= 30_000);
  const single = advance(life, { type: 'fame-release', format: 'single', title: 'Midnight Echo', genre: 'Pop' });
  assert.ok(single.life, single.error);
  assert.equal(single.life.fame!.music!.releases.length, 1);
  assert.ok(single.life.fame!.fame > life.fame!.fame);
  life = single.life;

  const album = advance(life, { type: 'fame-release', format: 'album', title: 'Neon Skyline', genre: 'Pop' });
  assert.ok(album.life, album.error);
  assert.equal(album.life.fame!.music!.releases.length, 2);
  // 3rd release in same year blocked
  assert.ok(advance(album.life, { type: 'fame-release', format: 'single', title: 'Extra', genre: 'Pop' }).error);
  life = album.life;

  // Sign indie label & run club tour
  life.fame!.fame = Math.max(life.fame!.fame, 35);
  const label = advance(life, { type: 'fame-label', tier: 'indie' });
  assert.ok(label.life, label.error);
  assert.equal(label.life.fame!.music!.label?.name, 'Indie Collective Records');
  life = label.life;

  const tour = advance(life, { type: 'fame-tour', tier: 'club' });
  assert.ok(tour.life, tour.error);
  assert.equal(tour.life.fame!.music!.toursCompleted, 1);
  life = tour.life;

  // Projected royalties integrated into annualFinanceProjection
  assert.ok(projectedFameRoyalties(life) > 0);
  assert.equal(annualFinanceProjection(life).fameRoyalties, projectedFameRoyalties(life));

  // Codec round-trip & Age Up pays annual royalties
  const decoded = decodeLife(JSON.stringify(life));
  assert.equal(decoded.fame?.stageName, 'Alya Nova');
  const aged = advance(decoded, { type: 'age' });
  assert.ok(aged.life, aged.error);
  assert.ok(aged.life.transactions.some((t) => t.category === 'fame-income' && t.label.includes('royalties')));
  decodeLife(JSON.stringify(aged.life));
});

test('actor track (agent + auditions), creator track (drops + sponsorships), celebrity PR, and tampered codec rejection', () => {
  let life = artistLife(902);
  life = advance(life, { type: 'fame-start', track: 'actor', stageName: 'Alya P.' }).life!;

  // Sign talent agent & audition
  const agent = advance(life, { type: 'fame-agent' });
  assert.ok(agent.life, agent.error);
  assert.equal(agent.life.fame!.acting!.hasAgent, true);
  life = agent.life;

  const audition = advance(life, { type: 'fame-audition', tier: 'indie' });
  assert.ok(audition.life, audition.error);
  life = audition.life;

  // Switch to creator track, drop content, sign sponsorship
  life = advance(life, { type: 'fame-switch', track: 'creator' }).life!;
  assert.equal(activeFameTrack(life), 'creator');

  const post = advance(life, { type: 'fame-post', tier: 'special' });
  assert.ok(post.life, post.error);
  assert.equal(post.life.fame!.creator!.posts, 1);
  life = post.life;

  life.fame!.followers = Math.max(life.fame!.followers, 50_000);
  life.fame!.fame = Math.max(life.fame!.fame, 55);
  const sponsor = advance(life, { type: 'fame-sponsor' });
  assert.ok(sponsor.life, sponsor.error);
  assert.equal(sponsor.life.fame!.creator!.sponsorships, 1);
  life = sponsor.life;

  // Celebrity PR: charity gala cools scandal heat, endorsement pays cash, memoir publishes once
  life.fame!.scandalHeat = 30;
  const charity = advance(life, { type: 'fame-pr', kind: 'charity' });
  assert.ok(charity.life, charity.error);
  assert.ok(charity.life.fame!.scandalHeat < 30);
  life = charity.life;

  const endorse = advance(life, { type: 'fame-pr', kind: 'endorsement' });
  assert.ok(endorse.life, endorse.error);
  assert.ok(endorse.life.character.bank > life.character.bank);
  life = endorse.life;

  const book = advance(life, { type: 'fame-pr', kind: 'book' });
  assert.ok(book.life, book.error);
  assert.equal(book.life.fame!.bookPublished, true);
  assert.ok(advance(book.life, { type: 'fame-pr', kind: 'book' }).error, 'Memoir is once per lifetime');

  decodeLife(JSON.stringify(book.life));

  // Tampered fame state must fail codec
  const tampered = JSON.parse(JSON.stringify(book.life)) as Life;
  tampered.fame!.fame = 999;
  assert.throws(() => decodeLife(JSON.stringify(tampered)), /fame or entertainment data/i);
});

test('Fame v2: 2-tier Talent Agency, Creator Merch Drop, localized quotes, and interactive PR Crisis', () => {
  let life = artistLife(955);
  life = advance(life, { type: 'fame-start', track: 'actor', stageName: 'Alya Nova' }).life!;

  // Localized quotes match country economy
  assert.ok(labelAdvanceQuote(life, 'global') > 0 && labelAdvanceQuote(life, 'global') <= 1_000_000);
  assert.ok(tourGrossQuote(life, 'stadium') > 0 && tourGrossQuote(life, 'stadium') <= 1_600_000);

  // Boutique -> Powerhouse -> Drop Talent Agency
  life = advance(life, { type: 'fame-agent', tier: 'boutique' }).life!;
  assert.equal(activeAgentTier(life), 'boutique');
  assert.ok(advance(life, { type: 'fame-audition', tier: 'blockbuster' }).error, 'Boutique should not unlock Blockbuster');

  life.fame!.fame = 65;
  life = advance(life, { type: 'fame-agent', tier: 'powerhouse' }).life!;
  assert.equal(activeAgentTier(life), 'powerhouse');
  life = advance(life, { type: 'fame-agent', tier: 'drop' }).life!;
  assert.equal(activeAgentTier(life), null);

  // Creator Merch Drop (once per year)
  life = advance(life, { type: 'fame-switch', track: 'creator' }).life!;
  life.fame!.followers = 60_000;
  assert.ok(merchCostQuote(life) > 0);
  const merch = advance(life, { type: 'fame-merch' });
  assert.ok(merch.life, merch.error);
  assert.equal(merch.life.fame!.creator!.merchDrops, 1);
  assert.ok(advance(merch.life, { type: 'fame-merch' }).error, 'Merch drop limited to once per year');
  life = merch.life;

  // Trigger interactive PR Crisis via Age Up with high Scandal Heat
  while (life.notices.length) life = advance(life, { type: 'acknowledge-event', entry: life.notices[0]!.entry }).life!;
  life.fame!.scandalHeat = 72;
  life = advance(life, { type: 'age' }).life!;
  const crisisNotice = life.notices.find((n) => n.details?.kind === 'fame-crisis');
  assert.ok(crisisNotice, 'Expected interactive PR Crisis notice when scandalHeat >= 60');
  assert.ok(decodeLife(JSON.stringify(life)));

  // Move crisis notice to front if needed and resolve with pr-fixer
  while (life.notices[0]?.details?.kind !== 'fame-crisis') {
    life = advance(life, { type: 'acknowledge-event', entry: life.notices[0]!.entry }).life!;
  }
  const heatBefore = life.fame!.scandalHeat;
  life = advance(life, { type: 'respond-fame-crisis', entry: life.notices[0]!.entry, choice: 'pr-fixer' }).life!;
  assert.ok(life.fame!.scandalHeat < heatBefore);
  assert.ok(decodeLife(JSON.stringify(life)));
});

test('Officially Famous pop-up triggers once when crossing 25% Fame with calibrated bar and role title', () => {
  let life = artistLife(809);
  assert.equal(countryFlag(life.character.city), '🇮🇩');
  life = advance(life, { type: 'fame-start', track: 'musician', stageName: 'Alya Star', genre: 'Pop' }).life!;
  assert.equal(isOfficiallyFamous(life), false);

  // Push Fame from 18 to >= 25 via a single release
  life.fame!.fame = 22;
  while (life.notices.length) life = advance(life, { type: 'acknowledge-event', entry: life.notices[0]!.entry }).life!;
  life = advance(life, { type: 'fame-release', format: 'single', title: 'Golden Hour', genre: 'Pop' }).life!;
  assert.equal(isOfficiallyFamous(life), true);
  assert.equal(famousRoleLabel(life), 'Famous Musician');

  const famousNotice = life.notices.find((n) => n.title === 'Famous');
  assert.ok(famousNotice, 'Expected Officially Famous notice when crossing 25% Fame');

  // Advance notices until Famous popup is active
  while (life.notices[0]?.title !== 'Famous') {
    life = advance(life, { type: 'acknowledge-event', entry: life.notices[0]!.entry }).life!;
  }
  const popup = eventPopup(life);
  assert.ok(popup);
  assert.equal(popup.category.label, 'Fame');
  assert.equal(popup.title, 'Famous');
  assert.equal(popup.titleIcon, 'star');
  assert.equal(popup.text, 'You are officially a famous musician!');
  assert.equal(popup.resultBars?.[0]?.label, 'Fame');
  assert.equal(popup.resultBars?.[0]?.value, life.fame!.fame);
  assert.equal(popup.actions[0]?.label, 'OK');

  // Dismiss and ensure it does not re-trigger on subsequent releases
  life = advance(life, { type: 'acknowledge-event', entry: life.notices[0]!.entry }).life!;
  life = advance(life, { type: 'fame-release', format: 'album', title: 'Second Wave', genre: 'Pop' }).life!;
  assert.equal(life.notices.some((n) => n.title === 'Famous'), false);
  assert.ok(decodeLife(JSON.stringify(life)));
});
