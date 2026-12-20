import { luxuryById } from '../data/luxury.ts';
import { luxuryAssetKinds } from '../engine/luxuryTypes.ts';
import type { Life } from '../engine/types.ts';

const rec = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const int = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const str = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;

export function validateLuxury(life: Life): boolean {
  const state: unknown = life.luxury;
  if (state === undefined) return true;
  if (!rec(state)) return false;
  if (!Array.isArray(state.assets) || !int(state.partiesHosted, 0, 200) || !int(state.jetTripsTaken, 0, 200)) {
    return false;
  }
  for (const key of ['lastPartyYear', 'lastJetTripYear', 'lastMaintainYear'] as const) {
    if (state[key] !== undefined && !int(state[key], life.character.birthYear, life.year)) return false;
  }
  const seen = new Set<string>();
  for (const asset of state.assets) {
    if (!rec(asset)) return false;
    if (!str(asset.id, 60) || seen.has(asset.id)) return false;
    seen.add(asset.id);
    if (typeof asset.catalogId !== 'string' || !luxuryById.has(asset.catalogId)) return false;
    if (!luxuryAssetKinds.includes(asset.kind as never)) return false;
    if (!str(asset.name, 100)) return false;
    if (!int(asset.purchaseYear, life.character.birthYear, life.year)) return false;
    if (!int(asset.purchasePrice, 1)) return false;
    if (!int(asset.condition, 0, 100)) return false;
    if (asset.soldYear !== undefined) {
      if (!int(asset.soldYear, asset.purchaseYear, life.year) || !int(asset.saleProceeds, 0)) return false;
    } else if (asset.saleProceeds !== undefined) {
      return false;
    }
  }
  return true;
}
