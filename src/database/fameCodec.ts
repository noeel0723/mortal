import {
  actingRoleTiers,
  agentTiers,
  creatorNiches,
  fameTracks,
  musicGenres,
  releaseCertifications,
  releaseFormats,
} from '../engine/fameTypes.ts';
import type { Life } from '../engine/types.ts';

const obj = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const cents = (value: unknown) => integer(value, 0, Number.MAX_SAFE_INTEGER);
const score = (value: unknown) => integer(value, 0, 100);
const nonEmpty = (value: unknown, maxLen = 80): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;

export function validateFame(life: Life): boolean {
  const state = life.fame;
  if (state === undefined) return true;
  if (!obj(state) ||
    (state.activeTrack !== null && !fameTracks.some((track) => track === state.activeTrack)) ||
    !nonEmpty(state.stageName, 48) ||
    !integer(state.startedYear, life.character.birthYear + 13, life.year) ||
    !score(state.fame) || !score(state.publicImage) || !score(state.scandalHeat) || !score(state.hype) ||
    !integer(state.followers, 0, Number.MAX_SAFE_INTEGER) ||
    !cents(state.careerEarnings) ||
    !integer(state.lastActiveYear, state.startedYear, life.year) ||
    (state.actionYear !== undefined && !integer(state.actionYear, state.startedYear, life.year)) ||
    (state.actionsThisYear !== undefined && (!Array.isArray(state.actionsThisYear) || !state.actionsThisYear.every((a) => typeof a === 'string'))) ||
    (state.bookPublished !== undefined && typeof state.bookPublished !== 'boolean') ||
    !Array.isArray(state.awards) || state.awards.length > 100) {
    return false;
  }

  for (const award of state.awards) {
    if (!obj(award) ||
      !integer(award.year, state.startedYear, life.year) ||
      !fameTracks.some((track) => track === award.track) ||
      !nonEmpty(award.title, 80) ||
      !nonEmpty(award.workTitle, 80)) {
      return false;
    }
  }

  if (state.music !== undefined) {
    const music = state.music;
    if (!obj(music) ||
      !musicGenres.some((g) => g === music.genre) ||
      !integer(music.toursCompleted, 0, 200) ||
      !Array.isArray(music.releases) || music.releases.length > 30) {
      return false;
    }
    if (music.label !== null) {
      const label = music.label;
      if (!obj(label) || !nonEmpty(label.name, 80) || !integer(label.royaltyPercent, 10, 100) ||
        !integer(label.signedYear, state.startedYear, life.year) ||
        !integer(label.endsYear, label.signedYear, label.signedYear + 10)) {
        return false;
      }
    }
    for (const rel of music.releases) {
      if (!obj(rel) || !nonEmpty(rel.id, 80) || !integer(rel.year, state.startedYear, life.year) ||
        !nonEmpty(rel.title, 60) || !musicGenres.some((g) => g === rel.genre) ||
        !releaseFormats.some((f) => f === rel.format) || !score(rel.quality) ||
        !integer(rel.chartPeak, 1, 100) || !integer(rel.sales, 0, Number.MAX_SAFE_INTEGER) ||
        !releaseCertifications.some((c) => c === rel.certification) || !cents(rel.earnings)) {
        return false;
      }
    }
  }

  if (state.acting !== undefined) {
    const acting = state.acting;
    if (!obj(acting) || typeof acting.hasAgent !== 'boolean' ||
      (acting.agentTier !== undefined && !agentTiers.some((t) => t === acting.agentTier)) ||
      !Array.isArray(acting.credits) || acting.credits.length > 30) {
      return false;
    }
    for (const credit of acting.credits) {
      if (!obj(credit) || !nonEmpty(credit.id, 80) || !integer(credit.year, state.startedYear, life.year) ||
        !nonEmpty(credit.title, 80) || !actingRoleTiers.some((t) => t === credit.tier) ||
        !nonEmpty(credit.genre, 60) || !score(credit.performance) || !score(credit.boxOffice) || !cents(credit.pay)) {
        return false;
      }
    }
  }

  if (state.creator !== undefined) {
    const creator = state.creator;
    if (!obj(creator) || !nonEmpty(creator.handle, 48) || !creatorNiches.some((n) => n === creator.niche) ||
      !integer(creator.posts, 0, 500) || !integer(creator.viralHits, 0, creator.posts) ||
      !integer(creator.sponsorships, 0, 200) ||
      (creator.merchDrops !== undefined && !integer(creator.merchDrops, 0, 100))) {
      return false;
    }
  }

  return true;
}
