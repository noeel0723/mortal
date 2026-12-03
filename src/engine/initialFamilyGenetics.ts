import { avatarSkinTones } from '../portraits/avatarPalettes.ts';
import type { Appearance } from './appearance.ts';
import { founderGenetics, geneticTraitKeys } from './geneticInheritance.ts';
import type { GeneticProfile, GeneticTraits } from './geneticInheritance.ts';
import { npcRandom } from './npcs.ts';

type Founder = { id: string; appearance: Appearance; genetics?: GeneticProfile };
const skinWeights = [8, 5, 2, 1, 1, 1] as const;
const categorical = geneticTraitKeys.filter((key) => key !== 'skin');

function compatibleSkinTones(child: number, count: number, roll: number) {
  const distanceWeight = (tone: number) => skinWeights[Math.abs(tone - child)] ?? 0;
  const candidates = count === 1
    ? avatarSkinTones.filter((tone) => Math.abs(tone - child) <= 2).map((tone) => ({ tones: [tone], weight: distanceWeight(tone) }))
    : avatarSkinTones.flatMap((first) => avatarSkinTones
      .filter((second) => Math.min(first, second) <= child && child <= Math.max(first, second))
      .map((second) => ({ tones: [first, second], weight: distanceWeight(first) * distanceWeight(second) * (first === second ? 1 : 2) })));
  let remaining = roll * candidates.reduce((total, { weight }) => total + weight, 0);
  return candidates.find(({ weight }) => (remaining -= weight) < 0)?.tones ?? candidates.at(-1)?.tones ?? [];
}

/** Condition only newly generated founders for an initial fictional family. */
export function conditionInitialFamily(seed: number, childId: string, child: GeneticProfile, founders: readonly Founder[]) {
  const parents = [...founders].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  if (!parents.length) return;
  const stream = (trait: string) => npcRandom({ seed }, `initial-family:v1:${childId}:${trait}`);
  const skins = child.traits.skin === undefined ? [] : compatibleSkinTones(child.traits.skin, parents.length, stream('skin').next());
  const traits = categorical.filter((key) => child.traits[key] !== undefined);
  const donors = traits.map((key) => stream(key).integer(0, 1));
  if (parents.length === 2 && traits.length > 1 && donors.every((donor) => donor === donors[0])) {
    donors[stream('balance').integer(0, donors.length - 1)] = 1 - donors[0]!;
  }
  for (const [index, parent] of parents.entries()) {
    const contributed = traits.flatMap((key, i) => donors[i] === index ? [[key, child.traits[key]]] : []);
    const { naturalHairColor, ...physical } = Object.fromEntries(contributed) as Partial<GeneticTraits>;
    const skin = skins[index];
    parent.appearance = { ...parent.appearance, ...physical, ...(skin !== undefined && { skin }),
      ...(naturalHairColor !== undefined && { hairColor: naturalHairColor }) };
    parent.genetics = founderGenetics(parent.appearance);
  }
}
