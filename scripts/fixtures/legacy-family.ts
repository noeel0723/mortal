import type { Life } from '../../src/engine/types.ts';

/** Save fixtures predating a stored social graph cannot carry the new ancestor references. */
export function withoutInitialAncestorLinks(life: Life): Life {
  return { ...life, family: life.family.map((parent) => parent.genetics?.origin === 'initialized' ? {
    ...parent, genetics: { version: 1, origin: 'founder', traits: parent.genetics.traits },
  } : parent) };
}
