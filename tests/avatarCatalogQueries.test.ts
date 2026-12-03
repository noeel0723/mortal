import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { creationAppearance } from '../src/engine/appearance.ts';
import { avatarCombinationRequirements, avatarRepresentations, compatibleAvatarPalettes, compatibleBasicOutfits, compatibleHairstylesAcross,
  exactAvatarChoices, inspectAvatarAppearance, lifespanAvatarTemplates, lifespanPhysicalTraits } from '../src/portraits/avatarCatalogQueries.ts';
import { baselineAvatarVisualRules, resolveVisualMapping } from '../src/portraits/avatarCompatibility.ts';
import { avatarManifest, femaleAvatarDefaults, fittedYouthEyewearChoices, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';

const disk = (file: string) => existsSync(new URL(`../assets/avatars/${file}`, import.meta.url)) ? file : undefined;

test('catalog domains come from validated scene composition across all twelve templates', () => {
  assert.equal(lifespanAvatarTemplates.length, 12);
  for (const { id, stage, gender } of lifespanAvatarTemplates) {
    const appearance = { ...(gender === 'man' ? maleAvatarDefaults : femaleAvatarDefaults), hair: 'Bald' } as const;
    assert.equal(exactAvatarChoices(id, 'head', disk).length, 1);
    assert.equal(exactAvatarChoices(id, 'eyes', disk).length, stage === 'infant' ? 3 : 4);
    assert.equal(compatibleBasicOutfits(id, disk).length, 5);
    assert.equal(exactAvatarChoices(id, 'outfit', disk).filter((row) => /^[0-4]$/.test(row.requested)).length, stage === 'infant' ? 1 : 5);
    assert.ok(Object.values(compatibleAvatarPalettes(id, appearance, disk)).every((values) => values.length === 6));
    assert.equal(avatarCombinationRequirements(id).basicOutfitsRequireFrontCollar, ['infant', 'child', 'teen'].includes(stage));
  }
  for (const gender of ['man', 'woman']) {
    const templates = lifespanAvatarTemplates.filter((row) => row.gender === gender).map(({ id }) => id);
    assert.deepEqual(lifespanPhysicalTraits(templates, disk).eyes, ['Almond', 'Round', 'Soft']);
    assert.ok(compatibleHairstylesAcross(templates, disk).some(({ requested }) => requested === 'Bald'));
    assert.ok(compatibleHairstylesAcross(templates, disk).every(({ stages }) => stages.length === 6));
  }
});

test('representations are bounded, exact-first, and preserve the requested outfit and hair', () => {
  const look = Object.freeze({ ...maleAvatarDefaults, outfit: 3, hair: 'Side Part' } as const);
  const current = inspectAvatarAppearance(look, 1, 'man', disk);
  const original = inspectAvatarAppearance(look, 1, 'man', disk, baselineAvatarVisualRules);
  assert.equal(original.status, 'procedural');
  assert.equal(current.status, 'represented');
  assert.deepEqual(current.decisions.filter((row) => row.status === 'represented').map((row) => [row.requested, row.resolved]),
    [['Side Part', 'Sweep'], ['3', '0']]);
  assert.deepEqual(inspectAvatarAppearance(look, 1, 'man', disk), current);
  assert.equal(look.hair, 'Side Part');
  assert.equal(look.outfit, 3);
  assert.equal(avatarRepresentations('infant-male', 'outfit', disk).length, 4);
  const withoutPass = inspectAvatarAppearance(look, 1, 'man', (file) => file.includes('collar_infant') ? undefined : disk(file));
  assert.equal(withoutPass.status, 'procedural');
  assert.match(withoutPass.fallbackReasons.join(), /Missing PNG:.*collar_infant/);
  assert.equal(withoutPass.decisions.find(({ component }) => component === 'outfit')?.status, 'invalid-asset');
  const mappings = { '0': { outfit: 'shirt', collar: 'collar' }, '3': { outfit: 'bad-exact' } };
  assert.equal(resolveVisualMapping('infant-male', 'outfit', '3', mappings).decision.resolved, '3');
  for (const component of ['eyes', 'freckles', 'glasses', 'outfit'] as const) {
    assert.equal(resolveVisualMapping('infant-male', component, 'equipped', mappings,
      { represent: '0', reason: 'invalid test rule' }).decision.status, 'unresolved');
  }
  assert.equal(resolveVisualMapping('infant-male', 'freckles', 'Freckles', undefined,
    { omit: true, reason: 'invalid test rule' }).decision.status, 'unresolved');
  assert.equal(resolveVisualMapping('infant-male', 'hair', 'Crop', {}, { represent: 'Side Part', reason: 'cycle' }).decision.status, 'unresolved');
});

test('new web aliases use exact destination assets and unfaithful legacy hairstyles retain fallback', () => {
  for (const [age, stage] of [[24, 'adult'], [55, 'mature'], [75, 'elder']] as const) {
    for (const [hair, visual] of [['Crop', 'French Crop'], ['Sweep', 'Side Part'], ['Middle Part', 'Curtains']] as const) {
      const status = inspectAvatarAppearance({ ...maleAvatarDefaults, hair }, age, 'man', disk);
      assert.equal(status.status, 'substituted');
      assert.equal(status.resolution.templateId, `${stage}-male`);
      assert.equal(status.decisions.find((row) => row.component === 'hair')?.resolved, visual);
    }
    assert.equal(inspectAvatarAppearance({ ...femaleAvatarDefaults, hair: 'Wavy Hair' }, age, 'woman', disk).status, 'substituted');
    for (const hair of ['Long', 'Tied'] as const) for (const gender of ['man', 'woman'] as const) {
      assert.equal(inspectAvatarAppearance({ ...maleAvatarDefaults, hair }, age, gender, disk).status, 'procedural');
    }
  }
  assert.equal(resolvePlayableAvatar({ ...maleAvatarDefaults, hair: 'Crop' }, 24, 'man', disk,
    avatarManifest, webAvatarTemplateSupport).mode, 'png');
});

test('every Female birth hairstyle resolves with its original ID and color across all six stages', () => {
  const styles = [['Tousled', 'Short Wolf Cut'], ['Crop', 'Bob'], ['Sweep', 'Butterfly Bob'], ['Bald', 'Bald']] as const;
  for (const [hair, later] of styles) for (const hairColor of ['Ink', 'Chestnut', 'Copper', 'Honey', 'Ash', 'Plum'] as const) {
    const look = Object.freeze({ ...creationAppearance, hair, hairColor });
    for (const { id, age, stage } of lifespanAvatarTemplates.filter(({ gender }) => gender === 'woman')) {
      const result = inspectAvatarAppearance(look, age, 'woman', disk);
      assert.equal(result.resolution.templateId, id);
      assert.equal(result.resolution.mode, 'png', `${hair} · ${hairColor} · ${id}`);
      const decision = result.decisions.find(({ component }) => component === 'hair');
      const exact = stage === 'infant' || hair === 'Bald';
      assert.deepEqual([decision?.requested, decision?.resolved, decision?.status],
        [hair, exact ? hair : later, exact ? 'exact' : 'represented']);
    }
  }
});

test('fitted youth glasses reuse production raster bytes and remain strict on dependency failure', () => {
  for (const { id, stage, gender, age } of lifespanAvatarTemplates.filter(({ stage }) => stage === 'child' || stage === 'teen')) {
    for (const glasses of fittedYouthEyewearChoices) {
      const base = gender === 'man' ? maleAvatarDefaults : femaleAvatarDefaults;
      const appearance = { ...base, accessories: { hat: 'None', glasses } } as const;
      const checked = inspectAvatarAppearance(appearance, age, gender, disk);
      assert.equal(checked.status, 'exact');
      assert.equal(checked.productionEnabled, true);
      assert.equal(checked.resolution.stage, stage);
      assert.equal(checked.resolution.mode, 'png');
      const layer = checked.resolution.scene.layers.find(({ slot }) => slot === 'glasses')!;
      assert.deepEqual(avatarManifest.layers[layer.id]?.templates, [id]);
      assert.ok(webAvatarRuntimeFiles().includes(layer.source));
      const unavailable = inspectAvatarAppearance(appearance, age, gender, (file) => file === layer.source ? undefined : disk(file));
      assert.equal(unavailable.status, 'procedural');
      assert.equal(unavailable.decisions.find(({ component }) => component === 'glasses')?.status, 'invalid-asset');
    }
  }
});

test('joint equipment conditions retain each requested ID and require compatible artwork', () => {
  const bald = { ...femaleAvatarDefaults, hair: 'Bald', wear: { hat: 'ribbon-bow' } } as const;
  const elder = inspectAvatarAppearance(bald, 75, 'woman', disk);
  assert.equal(elder.status, 'procedural');
  assert.equal(elder.productionEnabled, true);
  assert.equal(elder.decisions.find(({ component }) => component === 'hat')?.status, 'conditional');
  assert.equal(bald.wear.hat, 'ribbon-bow');
  assert.equal(inspectAvatarAppearance({ ...bald, hair: 'Bob' }, 75, 'woman', disk).status, 'exact');
  const nonbinary = inspectAvatarAppearance(bald, 75, 'nonbinary', () => assert.fail('Unexpected PNG request'));
  assert.equal(nonbinary.status, 'procedural');
  assert.equal(nonbinary.productionEnabled, false);
});
