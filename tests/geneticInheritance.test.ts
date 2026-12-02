import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creationAppearance } from '../src/engine/appearance.ts';
import { founderGenetics, geneticTraitKeys, inheritPhysicalTraits, validGeneticProfile } from '../src/engine/geneticInheritance.ts';
import type { GeneticParent } from '../src/engine/geneticInheritance.ts';
import { generateNpcAppearanceV2 } from '../src/engine/npcAppearance.ts';
import { inspectAvatarAppearance } from '../src/portraits/avatarCatalogQueries.ts';

const mother = { id: 'parent-a', genetics: founderGenetics({ ...creationAppearance, skin: 1, hairColor: 'Ink', eyes: 'Sharp' }) };
const father = { id: 'parent-b', genetics: founderGenetics({ ...creationAppearance, skin: 4, hairColor: 'Copper', eyes: 'Round', eyeColor: 'Amber',
  freckles: 'Freckles', eyebrows: 'Arched', nose: 'Upturned', mouth: 'Smile' }) };

test('siblings draw balanced categorical contributions and keep skin within the ordered parental range', () => {
  const parents = [mother, father];
  const seed = 6651;
  const seen = new Set<string>();
  let maternal = 0;
  for (let index = 0; index < 256; index++) {
    const id = `child-${index}`;
    const result = inheritPhysicalTraits(seed, id, parents, 'woman');
    assert.deepEqual(inheritPhysicalTraits(seed, id, [father, mother], 'woman'), result);
    assert.ok(validGeneticProfile(result.genetics));
    assert.ok(Object.isFrozen(result.genetics.traits) && Object.isFrozen(result.genetics.biologicalParents));
    assert.deepEqual(result.genetics.biologicalParents, ['parent-a', 'parent-b']);
    assert.ok(result.physical.skin >= 1 && result.physical.skin <= 4);
    for (const [key, source] of Object.entries(result.sources)) {
      assert.ok(source.parent);
      const parent = parents.find(({ id }) => id === source.parent)!;
      assert.equal(source.value, parent.genetics.traits[key as keyof typeof parent.genetics.traits]);
    }
    maternal += Number(result.sources.naturalHairColor.parent === mother.id);
    seen.add(JSON.stringify(result.genetics.traits));
  }
  assert.ok(maternal > 85 && maternal < 171);
  assert.ok(seen.size > 80);
});

test('unknown slots and partial legacy records contribute independently without reading visible dye or graying', () => {
  const legacy = { id: 'legacy-dyed', appearance: { ...creationAppearance, hairColor: 'Plum', dyed: true, aging: 0 } } as const;
  const partial: GeneticParent = { id: 'partial', genetics: { version: 1, origin: 'customized', traits: { nose: 'Wide' } } };
  for (const gender of ['man', 'woman', 'nonbinary'] as const) {
    for (const parents of [[], [mother], [legacy, partial]]) {
      const id = 'partial-child';
      const result = inheritPhysicalTraits(179, id, parents, gender);
      assert.deepEqual(result, inheritPhysicalTraits(179, id, parents, gender));
      const dyed = inheritPhysicalTraits(179, id, [{ ...legacy, appearance: { ...legacy.appearance, hairColor: 'Ash' } }, partial] as GeneticParent[], gender);
      assert.deepEqual(dyed, inheritPhysicalTraits(179, id, [legacy, partial], gender));
      if (parents.length !== 1) assert.equal(result.sources.naturalHairColor.parent, null);
      assert.ok(geneticTraitKeys.every((key) => result.genetics.traits[key] !== undefined));
    }
  }
});

test('inherited unsupported face traits remain stored and resolve exactly when age artwork permits', () => {
  const match = { ...father, genetics: mother.genetics };
  const inherited = inheritPhysicalTraits(55, 'sharp-child', [mother, match], 'woman');
  const infant = generateNpcAppearanceV2(55, 'sharp-child', { age: 0, gender: 'woman' }, inherited.physical);
  const adult = generateNpcAppearanceV2(55, 'sharp-child', { age: 18, gender: 'woman' }, inherited.physical);
  assert.equal(infant.eyes, 'Sharp');
  assert.equal(adult.eyes, 'Sharp');
  assert.match(inspectAvatarAppearance(infant, 0, 'woman').fallbackReasons.join(), /eyes: Sharp/);
  assert.equal(inspectAvatarAppearance(adult, 18, 'woman').status, 'exact');
  assert.equal(infant.hairColor, 'Ink');
  for (const key of ['dyed', 'makeup', 'beard', 'wear', 'tattoo', 'piercing', 'accessories', 'aging'] as const) assert.equal(infant[key], undefined);
  const noAnatomy = generateNpcAppearanceV2(55, 'sharp-child', { age: 0, gender: 'nonbinary' }, inherited.physical);
  assert.equal(noAnatomy.eyes, 'Sharp');
  assert.equal(inspectAvatarAppearance(noAnatomy, 0, 'nonbinary').status, 'procedural');
});
