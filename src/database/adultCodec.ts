import {
  allureStyles,
  creatorSubscriptionTiers,
  fwbCohabitHosts,
  fwbEndReasons,
  fwbRules,
  intimacyStyles,
  sugarEndReasons,
  sugarRoles,
} from '../engine/adultTypes.ts';
import { allContacts } from '../engine/npcs.ts';
import type { Life } from '../engine/types.ts';

const isObj = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isInt = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): value is T =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value);

export function validateAdult(life: Life): boolean {
  const raw: unknown = life.adult;
  if (raw === undefined) return true;
  if (!isObj(raw)) return false;

  const knownIds = new Set(allContacts(life).map((p) => p.id));
  const minYear = life.character.birthYear;

  if (!Array.isArray(raw.fwb) || raw.fwb.length > 60) return false;
  for (const item of raw.fwb) {
    if (!isObj(item)) return false;
    if (typeof item.person !== 'string' || !knownIds.has(item.person)) return false;
    if (!isInt(item.started, minYear, life.year)) return false;
    if (!oneOf(item.rule, fwbRules)) return false;
    if (!isInt(item.chemistry, 0, 100) || !isInt(item.attachment, 0, 100) || !isInt(item.discretion, 0, 100)) return false;
    if (!isInt(item.encounters, 0, 1000)) return false;
    if (item.lastMeetYear !== undefined && !isInt(item.lastMeetYear, item.started, life.year)) return false;
    if (item.livingTogether !== undefined) {
      if (!isObj(item.livingTogether) ||
        !isInt(item.livingTogether.sinceYear, item.started, life.year) ||
        !oneOf(item.livingTogether.host, fwbCohabitHosts)) {
        return false;
      }
    }
    if (item.ended !== undefined) {
      if (!isObj(item.ended) || !isInt(item.ended.year, item.started, life.year) || !oneOf(item.ended.reason, fwbEndReasons)) {
        return false;
      }
    }
  }

  if (raw.creator !== undefined) {
    const c = raw.creator;
    if (!isObj(c)) return false;
    if (typeof c.handle !== 'string' || c.handle.length < 2 || c.handle.length > 36) return false;
    if (!isInt(c.started, minYear, life.year) || typeof c.active !== 'boolean') return false;
    if (!oneOf(c.tier, creatorSubscriptionTiers)) return false;
    if (!isInt(c.subscribers, 0, 50_000_000)) return false;
    if (!isInt(c.allure, 0, 100) || !isInt(c.stigma, 0, 100)) return false;
    if (!isInt(c.lifetimeEarnings, 0) || !isInt(c.posts, 0, 10_000) || !isInt(c.postsThisYear, 0, 10)) return false;
    if (c.lastPostYear !== undefined && !isInt(c.lastPostYear, c.started, life.year)) return false;
    if (c.closedYear !== undefined && !isInt(c.closedYear, c.started, life.year)) return false;
  }

  if (!Array.isArray(raw.sugar) || raw.sugar.length > 40) return false;
  for (const item of raw.sugar) {
    if (!isObj(item)) return false;
    if (typeof item.person !== 'string' || !knownIds.has(item.person)) return false;
    if (!oneOf(item.role, sugarRoles)) return false;
    if (!isInt(item.started, minYear, life.year)) return false;
    if (!isInt(item.allowance, 1, 50_000_000)) return false;
    if (!isInt(item.satisfaction, 0, 100) || !isInt(item.discretion, 0, 100) || !isInt(item.attachment, 0, 100)) return false;
    if (!isInt(item.dates, 0, 1000)) return false;
    if (item.lastDateYear !== undefined && !isInt(item.lastDateYear, item.started, life.year)) return false;
    if (item.ended !== undefined) {
      if (!isObj(item.ended) || !isInt(item.ended.year, item.started, life.year) || !oneOf(item.ended.reason, sugarEndReasons)) {
        return false;
      }
    }
  }

  if (raw.allure !== undefined) {
    const al = raw.allure;
    if (!isObj(al) || !oneOf(al.style, allureStyles) || !isInt(al.bonus, 1, 25) || !isInt(al.year, minYear, life.year)) {
      return false;
    }
  }

  if (raw.discoveredStyles !== undefined) {
    if (!isObj(raw.discoveredStyles)) return false;
    for (const [id, style] of Object.entries(raw.discoveredStyles)) {
      if (!knownIds.has(id) || !oneOf(style, intimacyStyles)) return false;
    }
  }

  if (raw.annual !== undefined) {
    const a = raw.annual;
    if (!isObj(a)) return false;
    if (!isInt(a.year, minYear, life.year)) return false;
    if (!isInt(a.fwbSearches, 0, 20) || !isInt(a.sugarSearches, 0, 20) || !isInt(a.vipOutings, 0, 20) || !isInt(a.getaways, 0, 20)) {
      return false;
    }
    if (a.spicyNights !== undefined && !isInt(a.spicyNights, 0, 20)) return false;
    if (a.trios !== undefined && !isInt(a.trios, 0, 20)) return false;
    if (a.afterHours !== undefined && !isInt(a.afterHours, 0, 10)) return false;
    if (!isObj(a.fwbInvites) || !isObj(a.sugarDates)) return false;
    for (const [id, count] of Object.entries(a.fwbInvites)) {
      if (!knownIds.has(id) || !isInt(count, 0, 20)) return false;
    }
    for (const [id, count] of Object.entries(a.sugarDates)) {
      if (!knownIds.has(id) || !isInt(count, 0, 20)) return false;
    }
  }

  return true;
}
