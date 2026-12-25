import { worldEraIds, worldEraSpecs } from '../data/worldEras.ts';
import type { WorldEraId, WorldEraSpec, WorldEraState } from '../data/worldEras.ts';
import { recordNotice } from './eventNotices.ts';
import { npcRandom } from './npcs.ts';
import type { Life } from './types.ts';

export function cloneWorldEra(state: WorldEraState): WorldEraState {
  return { ...state };
}

export function currentWorldEra(life: Life): WorldEraSpec {
  const id: WorldEraId = life.worldEra?.id ?? 'golden-stability';
  return worldEraSpecs[id] ?? worldEraSpecs['golden-stability'];
}

export function advanceWorldEra(life: Life): void {
  if (life.character.causeOfDeath) return;

  // Initialize smoothly for new or legacy lives without disrupting infancy
  if (!life.worldEra) {
    if (life.character.age < 16) return;
    life.worldEra = {
      id: 'golden-stability',
      startYear: life.year,
      endYear: life.year + 3,
    };
    return;
  }

  if (life.year < life.worldEra.endYear) return;

  const rng = npcRandom(life, `world-era:${life.year}`, life.year);
  const candidates = worldEraIds.filter((id) => id !== life.worldEra?.id);
  const nextId = candidates[rng.integer(0, candidates.length - 1)]!;
  const duration = rng.integer(3, 5);

  life.worldEra = {
    id: nextId,
    startYear: life.year,
    endYear: life.year + duration,
  };

  const spec = worldEraSpecs[nextId];
  recordNotice(
    life,
    'life',
    `World Era: ${spec.title}`,
    `${spec.headline} (${spec.tagline})`,
  );
}
