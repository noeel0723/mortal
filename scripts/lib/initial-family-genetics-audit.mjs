import assert from 'node:assert/strict';
import { activeGenders } from '../../src/data/veyra.ts';
import { appearanceOptions, creationAppearance, facialDetails } from '../../src/engine/appearance.ts';
import { createLife } from '../../src/engine/create.ts';
import { geneticTraitKeys, inheritPhysicalTraits } from '../../src/engine/geneticInheritance.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../../src/portraits/avatarScene.ts';

const categories = geneticTraitKeys.filter((key) => key !== 'skin');
const branchStats = () => ({ completePairs: 0, differentTones: 0, singleAncestor: 0, noAncestors: 0, categoricalChecks: 0 });
const toneCounts = () => Array(6).fill(0);
const coverage = () => ({ png: 0, procedural: 0, fallbackReasons: {} });

function checkPair(subject, parents, count) {
  const [first, second] = parents.map(({ genetics }) => genetics.traits);
  const { skin } = subject.genetics.traits;
  assert.ok(skin >= Math.min(first.skin, second.skin) && skin <= Math.max(first.skin, second.skin));
  for (const key of categories) {
    assert.ok([first[key], second[key]].includes(subject.genetics.traits[key]), `${subject.id ?? 'player'} · ${key}`);
  }
  count.completePairs++;
  count.categoricalChecks += categories.length;
  if (first.skin !== second.skin) count.differentTones++;
}

function chosenProfile(index, skin, gender) {
  const pick = (options, offset) => options[(Math.floor(index / 6) + offset) % options.length];
  return {
    firstName: 'Mira', lastName: 'Vale', gender, country: 'Veyra', birthYear: 2026, city: 'Alder Bay', background: 'middle-income', talent: null,
    appearance: { ...creationAppearance, skin, eyes: pick(['Almond', 'Round', 'Soft'], 0),
      hairColor: pick(appearanceOptions.hairColor.values, 1), eyeColor: pick(appearanceOptions.eyeColor.values, 2),
      eyebrows: pick(facialDetails.eyebrows.values, 3), nose: pick(appearanceOptions.nose.values, 4),
      mouth: pick(appearanceOptions.mouth.values, 5) },
  };
}

export function auditInitialFamilies(source, count = 1000) {
  return ['random', 'custom'].map((mode) => {
    const outcomes = {
      mode, families: count, twoParents: { completePairs: 0, differentTones: 0, categoricalChecks: 0 },
      singleParent: { mother: 0, father: 0 }, maternal: branchStats(), paternal: branchStats(),
      tones: { player: toneCounts(), parents: toneCounts(), grandparents: toneCounts(), siblings: toneCounts() },
      genders: { woman: 0, man: 0 }, checkedPhysicalSkin: 0,
      customSkinPreserved: 0, deterministicMatches: 0, siblings: { distinctFromPlayer: 0, withMultiple: 0, withDistinctMultiple: 0 },
      rendering: { newborn: coverage(), futureAdult: coverage(), parents: coverage(), grandparents: coverage(), siblings: coverage() },
    };
    const render = (person, key, age = person.age) => {
      const result = resolvePlayableAvatar(person.appearance, age, person.gender, source, undefined, webAvatarTemplateSupport);
      const bucket = outcomes.rendering[key];
      bucket[result.mode]++;
      for (const reason of result.issues ?? []) bucket.fallbackReasons[reason] = (bucket.fallbackReasons[reason] ?? 0) + 1;
    };
    const countSkin = (person, key) => {
      assert.equal(person.genetics.traits.skin, person.appearance.skin);
      outcomes.tones[key][person.appearance.skin]++;
      outcomes.checkedPhysicalSkin++;
    };
    for (let index = 0; index < count; index++) {
      const seed = Math.imul(index + 1, 0x9e3779b9) >>> 0;
      const selectedSkin = index % 6;
      const selectedGender = activeGenders[Math.floor(index / 6) % 2];
      const profile = mode === 'custom' ? chosenProfile(index, selectedSkin, selectedGender) : undefined;
      const life = createLife(seed, profile, activeGenders);
      const { character, family, social } = life;
      assert.deepEqual(life, createLife(seed, profile, activeGenders));
      outcomes.deterministicMatches++;
      outcomes.genders[character.gender]++;
      assert.deepEqual(character.genetics.biologicalParents, family.map(({ id }) => id));
      if (family.length === 2) checkPair(character, family, outcomes.twoParents);
      else {
        assert.equal(family.length, 1);
        const [parent] = family;
        outcomes.singleParent[parent.role.toLowerCase()]++;
        if (profile) assert.ok(Math.abs(parent.genetics.traits.skin - selectedSkin) <= 2);
      }
      if (profile) {
        assert.equal(character.genetics.origin, 'customized');
        for (const [key, value] of Object.entries(profile.appearance)) assert.equal(character.appearance[key], value);
        outcomes.customSkinPreserved++;
      } else {
        assert.deepEqual(character.genetics, inheritPhysicalTraits(seed, 'self', family, character.gender).genetics);
      }
      countSkin(character, 'player');
      render(character, 'newborn');
      render(character, 'futureAdult', 24);
      for (const parent of family) {
        countSkin(parent, 'parents');
        render(parent, 'parents');
        const branch = outcomes[parent.role === 'Mother' ? 'maternal' : 'paternal'];
        const grandparents = social.people.filter(({ id }) => social.parents[parent.id]?.includes(id));
        assert.deepEqual(parent.genetics.biologicalParents ?? [], grandparents.map(({ id }) => id));
        if (grandparents.length === 2) checkPair(parent, grandparents, branch);
        else if (grandparents.length === 1) {
          branch.singleAncestor++;
          assert.ok(Math.abs(grandparents[0].genetics.traits.skin - parent.genetics.traits.skin) <= 2);
        } else branch.noAncestors++;
        for (const elder of grandparents) {
          countSkin(elder, 'grandparents');
          render(elder, 'grandparents');
        }
      }
      const siblings = social.people.filter(({ role }) => role === 'Sibling');
      if (siblings.length > 1) {
        outcomes.siblings.withMultiple++;
        if (new Set(siblings.map(({ genetics }) => JSON.stringify(genetics.traits))).size > 1) outcomes.siblings.withDistinctMultiple++;
      }
      for (const sibling of siblings) {
        const expected = inheritPhysicalTraits(seed, sibling.id, family, sibling.gender);
        assert.deepEqual(sibling.genetics, expected.genetics);
        if (JSON.stringify(sibling.genetics.traits) !== JSON.stringify(character.genetics.traits)) outcomes.siblings.distinctFromPlayer++;
        countSkin(sibling, 'siblings');
        render(sibling, 'siblings');
      }
    }
    assert.ok(outcomes.twoParents.differentTones > outcomes.twoParents.completePairs / 2);
    assert.ok(outcomes.maternal.differentTones && outcomes.paternal.differentTones);
    assert.ok(outcomes.siblings.withDistinctMultiple > 0);
    assert.equal(outcomes.rendering.newborn.procedural, 0);
    return outcomes;
  });
}
