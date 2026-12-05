import type { Emoji } from '../theme/tokens.ts';

export const freelanceGigs = [
  { id: 'handyperson', title: 'Handyperson', icon: 'repair', detail: 'Help with small household repairs.', age: 18, rate: 850, hours: 3 },
  { id: 'tutor', title: 'Tutor', icon: 'study', detail: 'Help a student review their coursework.', age: 15, rate: 700, hours: 2 },
  { id: 'care-aide', title: 'Care Aide', icon: 'support', detail: 'Help someone with errands and daily tasks.', age: 18, rate: 625, hours: 4 },
  { id: 'lawn-mowing', title: 'Lawn Mowing', icon: 'park', detail: 'Mow a neighbor’s lawn and tidy the yard.', age: 13, rate: 550, hours: 2 },
  { id: 'babysitter', title: 'Babysitter', icon: 'bottle', detail: 'Look after children for a local family.', age: 15, rate: 500, hours: 4 },
  { id: 'dog-walker', title: 'Dog Walker', icon: 'dogWalk', detail: 'Take a neighbor’s dog out for a walk.', age: 13, rate: 450, hours: 2 },
  { id: 'pet-sitter', title: 'Pet Sitter', icon: 'pet', detail: 'Feed and check in on pets while their owner is out.', age: 13, rate: 475, hours: 3 },
] as const satisfies readonly { id: string; title: string; icon: Emoji; detail: string; age: number; rate: number; hours: number }[];

export type FreelanceGig = typeof freelanceGigs[number];
export const freelanceGigFor = (id: unknown) => freelanceGigs.find((gig) => gig.id === id);
export const freelanceAdLimit = 3;
export const freelanceRateFactors = [10000, 12000, 14000] as const;
export const freelanceMinimumAge = Math.min(...freelanceGigs.map(({ age }) => age));
