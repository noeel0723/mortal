import type { SchoolClubId } from './schoolClubs.ts';
import type { SkillId } from './skills.ts';
import type { Life, Stat, Talent } from '../engine/types.ts';
import type { Emoji } from '../theme/tokens.ts';

export const specialTalents = ['sports', 'combat', 'singing', 'acting', 'creator'] as const;
export type SpecialTalent = typeof specialTalents[number];

export const legacyTalents = ['academic', 'athletic', 'creative', 'social'] as const;
export type LegacyTalent = typeof legacyTalents[number];

export const allTalents = [...specialTalents, ...legacyTalents] as const;

export type SpecialTalentSpec = {
  id: SpecialTalent;
  label: string;
  icon: Emoji;
  shortSummary: string;
  physiqueLabel?: string;
  careerPath: string;
  startingBoost: Partial<Record<Stat, number>>;
  lifestyleBoost?: { strength?: number; endurance?: number; mobility?: number };
  skills: readonly SkillId[];
  clubs: readonly SchoolClubId[];
  perks: readonly string[];
};

export const specialTalentSpecs: Record<SpecialTalent, SpecialTalentSpec> = {
  sports: {
    id: 'sports',
    label: 'Sports',
    icon: 'football',
    shortSummary: 'Athletic build, faster sports growth, and edge in pro Football & Basketball.',
    physiqueLabel: 'Athletic Build',
    careerPath: 'Pro Football & Basketball',
    startingBoost: { athleticism: 15, health: 8, looks: 4 },
    lifestyleBoost: { strength: 12, endurance: 14, mobility: 10 },
    skills: ['football', 'basketball', 'volleyball', 'tennis', 'swimming', 'running', 'fitness'],
    clubs: ['football', 'basketball', 'volleyball', 'swimming', 'track'],
    perks: [
      'Athletic Build: higher baseline Strength, Endurance, and slower physical decline.',
      'School & college sports tryouts are much easier to pass.',
      'Faster Football & Basketball growth, easier pro trials, and higher ceiling.',
    ],
  },
  combat: {
    id: 'combat',
    label: 'Combat',
    icon: 'martialArts',
    shortSummary: 'Fighter frame, self-defense edge in street events, and pro MMA & Boxing boost.',
    physiqueLabel: 'Fighter Frame',
    careerPath: 'Pro MMA & Boxing',
    startingBoost: { athleticism: 12, discipline: 10, health: 8 },
    lifestyleBoost: { strength: 12, endurance: 8, mobility: 8 },
    skills: ['martial-arts', 'fitness', 'running'],
    clubs: ['football', 'basketball', 'track', 'swimming'],
    perks: [
      'Fighter Frame: defend yourself against street muggers and stand up to bullies.',
      'Faster Martial Arts growth and lower debut skill gate for MMA & Boxing.',
      'Higher starting Fight Rating and stronger Fight Camp gains.',
    ],
  },
  singing: {
    id: 'singing',
    label: 'Singing',
    icon: 'singing',
    shortSummary: 'Golden voice for school bands, open mics, and Music Artist stardom.',
    careerPath: 'Music Artist (Fame)',
    startingBoost: { creativity: 14, charisma: 10 },
    skills: ['singing', 'guitar', 'piano', 'violin', 'drums'],
    clubs: ['music', 'band'],
    perks: [
      'Higher acceptance odds for Music Club and School/Campus Band auditions.',
      'Stand out in open-mic nights and live performance events.',
      'Higher Music breakout odds, stronger release quality, and faster Fame growth.',
    ],
  },
  acting: {
    id: 'acting',
    label: 'Acting',
    icon: 'acting',
    shortSummary: 'Natural stage presence for Drama Club, persuasion events, and Film & TV.',
    careerPath: 'Film & TV Actor (Fame)',
    startingBoost: { charisma: 13, creativity: 10, looks: 5 },
    skills: ['acting', 'public-speaking', 'dance', 'communication'],
    clubs: ['drama', 'dance'],
    perks: [
      'Higher acceptance odds for Drama Club auditions and stage roles.',
      'Persuasive charm helps defuse tense social events and tough interviews.',
      'Higher Film & TV audition odds, better pay, and stronger award chances.',
    ],
  },
  creator: {
    id: 'creator',
    label: 'Spotlight',
    icon: 'star',
    shortSummary: 'Viral instinct for social media, campus leadership, and Content Creator fame.',
    careerPath: 'Content Creator (Fame)',
    startingBoost: { charisma: 14, creativity: 10 },
    skills: ['communication', 'photography', 'public-speaking', 'writing', 'leadership'],
    clubs: ['council', 'debate', 'art'],
    perks: [
      'Higher acceptance odds for Student Council and Debate Club.',
      'Spontaneous viral moments bring fans, cash tips, and social buzz.',
      'Faster follower growth, stronger sponsorship offers, and bigger merch drops.',
    ],
  },
};

export function isSpecialTalent(value: unknown): value is SpecialTalent {
  return typeof value === 'string' && Object.hasOwn(specialTalentSpecs, value);
}

/** Checks if the character possesses a given Special Talent (with legacy save mapping). */
export function hasTalent(life: Pick<Life, 'character'>, target: SpecialTalent): boolean {
  const raw = life.character.talent;
  if (!raw) return false;
  if (raw === target) return true;
  if (raw === 'athletic') return target === 'sports';
  if (raw === 'creative') return target === 'singing' || target === 'acting';
  if (raw === 'social') return target === 'creator';
  return false;
}

export function talentSpecFor(talent: Talent | null): SpecialTalentSpec | undefined {
  if (!talent) return undefined;
  if (isSpecialTalent(talent)) return specialTalentSpecs[talent];
  if (talent === 'athletic') return specialTalentSpecs.sports;
  if (talent === 'creative') return specialTalentSpecs.singing;
  if (talent === 'social') return specialTalentSpecs.creator;
  return undefined;
}

export function talentPhysiqueLabel(talent: Talent | null): string | null {
  return talentSpecFor(talent)?.physiqueLabel ?? null;
}

export function talentMatchesSkill(talent: Talent | null, skillId: SkillId): boolean {
  if (!talent) return false;
  if (isSpecialTalent(talent)) return specialTalentSpecs[talent].skills.includes(skillId);
  if (talent === 'athletic') return specialTalentSpecs.sports.skills.includes(skillId);
  if (talent === 'creative') return specialTalentSpecs.singing.skills.includes(skillId) || specialTalentSpecs.acting.skills.includes(skillId);
  if (talent === 'social') return specialTalentSpecs.creator.skills.includes(skillId);
  return false;
}

/** Maps modern Special Talents to legacy academic/interest aptitude categories. */
export function matchesLegacyAptitude(talent: Talent | null, aptitude: Talent | undefined): boolean {
  if (!talent || !aptitude) return false;
  if (talent === aptitude) return true;
  if (aptitude === 'athletic') return talent === 'sports' || talent === 'combat';
  if (aptitude === 'creative') return talent === 'singing' || talent === 'acting';
  if (aptitude === 'social') return talent === 'creator' || talent === 'acting';
  return false;
}

/** Readiness boost added during school/university club tryouts, auditions, and applications. */
export function talentClubBonus(talent: Talent | null, club: SchoolClubId): number {
  if (!talent) return 0;
  if (isSpecialTalent(talent)) {
    const spec = specialTalentSpecs[talent];
    if (!spec.clubs.includes(club)) return 0;
    if (talent === 'singing' || talent === 'acting') return 16;
    if (talent === 'sports') return 15;
    if (talent === 'creator') return 14;
    return 12;
  }
  if (talent === 'athletic' && specialTalentSpecs.sports.clubs.includes(club)) return 14;
  if (talent === 'creative' && (specialTalentSpecs.singing.clubs.includes(club) || specialTalentSpecs.acting.clubs.includes(club))) return 12;
  if (talent === 'social' && specialTalentSpecs.creator.clubs.includes(club)) return 12;
  if (talent === 'academic' && ['science', 'mathematics', 'computer', 'debate'].includes(club)) return 12;
  return 0;
}
