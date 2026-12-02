import type { Appearance } from '../engine/appearance.ts';
import type { PortraitStage } from './portraitAge.ts';

export function portraitAging(age: number, stage: PortraitStage, { aging, dyed }: Pick<Appearance, 'aging' | 'dyed'>) {
  const steps = aging === undefined ? 0 : Math.max(0, Math.min(4, Math.floor((age - 39 - aging) / 8)));
  const gray = dyed ? 0 : aging === undefined ? (stage === 'elder' ? 3 : 0) : steps;
  const thinning = aging !== undefined && aging % 3 !== 0 && steps >= 2 ? steps - 1 : 0;
  return { steps, gray, thinning };
}
