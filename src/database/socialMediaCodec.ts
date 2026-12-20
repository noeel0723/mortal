import { socialPlatforms } from '../engine/socialMediaTypes.ts';
import type { SocialPlatform } from '../engine/socialMediaTypes.ts';
import type { Life } from '../engine/types.ts';

const obj = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const nonEmpty = (value: unknown, maxLen = 40): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;

export function validateSocialMedia(life: Life): boolean {
  const state = life.socialMedia;
  if (state === undefined) return true;
  if (!obj(state) || !obj(state.accounts)) return false;

  for (const [key, account] of Object.entries(state.accounts)) {
    if (!socialPlatforms.includes(key as SocialPlatform)) return false;
    if (account === undefined) continue;
    if (!obj(account) ||
      account.platform !== key ||
      !nonEmpty(account.handle, 40) ||
      !integer(account.joinedYear, life.character.birthYear + 13, life.year) ||
      !integer(account.followers, 0, Number.MAX_SAFE_INTEGER) ||
      !integer(account.posts, 0, 10_000) ||
      !integer(account.viralHits, 0, 10_000) ||
      typeof account.verified !== 'boolean' ||
      (account.suspendedUntil !== undefined && !integer(account.suspendedUntil, life.character.birthYear + 13, life.year + 5)) ||
      !integer(account.lifetimeEarnings, 0, Number.MAX_SAFE_INTEGER) ||
      (account.annualYear !== undefined && !integer(account.annualYear, account.joinedYear, life.year)) ||
      (account.annualPosts !== undefined && !integer(account.annualPosts, 0, 20)) ||
      (account.annualPromos !== undefined && !integer(account.annualPromos, 0, 10))) {
      return false;
    }
  }
  return true;
}
