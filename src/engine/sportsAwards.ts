import { money } from '../i18n/en.ts';
import { recordNotice } from './eventNotices.ts';
import { ensurePublicFame } from './fame.ts';
import { clamp, postTransaction, record } from './journal.ts';
import type { Life, SportsAwardDetails } from './types.ts';

const knownAwardLabels: Readonly<Record<string, string>> = {
  mvp: 'League MVP',
  'finals-mvp': 'Finals MVP',
  'sixth-man': 'Sixth Man Award',
  'defensive-player': 'Defensive Player of the Year',
  'scoring-leader': 'Scoring Title',
  'all-star': 'All-Star Selection',
  'all-league': 'All-League Team',
  'world-player': 'World Player of the Year',
  'golden-boot': 'Golden Boot',
  'golden-glove': 'Golden Glove',
  'top-scorer': 'Top Scorer Award',
  'player-of-the-year': 'Player of the Year',
  'young-player': 'Young Player of the Year',
  champion: 'Championship Trophy',
  gold: 'Gold Medal',
  silver: 'Silver Medal',
  bronze: 'Bronze Medal',
};

export function formatSportsAwardTitle(slug: string): string {
  const known = knownAwardLabels[slug];
  if (known) return known;
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase() + word.slice(1))
    .join(' ') || 'Sports Award';
}

export function enqueueSportsAwardNotice(
  life: Life,
  sport: SportsAwardDetails['sport'],
  award: string,
  description: string,
  value: number,
): void {
  const notice = recordNotice(life, 'career', award, description);
  notice.details = { kind: 'sports-award', sport, award, value };
}

export function respondSportsAward(
  life: Life,
  entry: number,
  choice: 'accept' | 'pawn' | 'refuse',
): string | null {
  const index = life.notices.findIndex((n) => n.entry === entry && n.details?.kind === 'sports-award');
  if (index < 0) return 'This award ceremony is no longer available.';
  const notice = life.notices[index]!;
  const detail = notice.details as SportsAwardDetails;
  life.notices.splice(index, 1);

  if (choice === 'accept') {
    const fame = ensurePublicFame(life);
    if (fame) {
      fame.fame = clamp(fame.fame + 4);
      fame.publicImage = clamp(fame.publicImage + 4);
      fame.hype = clamp(fame.hype + 5);
      fame.lastActiveYear = life.year;
    }
    record(
      life,
      'career',
      `I accepted the ${detail.award} graciously and thanked my coaches and fans.`,
      { happiness: 7, reputation: 6 },
    );
    return null;
  }

  if (choice === 'pawn') {
    if (detail.value > 0) {
      postTransaction(life, `Pawned ${detail.award} trophy`, detail.value, 'other');
    }
    const fame = life.fame;
    if (fame) {
      fame.publicImage = clamp(fame.publicImage - 6);
      fame.scandalHeat = clamp(fame.scandalHeat + 5);
    }
    record(
      life,
      'career',
      `I pawned my ${detail.award} trophy for ${money(detail.value)}. Fans couldn’t believe it.`,
      { reputation: -4, happiness: 2 },
    );
    return null;
  }

  const fame = life.fame;
  if (fame) {
    fame.hype = clamp(fame.hype + 6);
    fame.publicImage = clamp(fame.publicImage - 4);
  }
  record(
    life,
    'career',
    `I publicly refused the ${detail.award}, sparking heated debate across sports media.`,
    { reputation: -3, discipline: 2 },
  );
  return null;
}
