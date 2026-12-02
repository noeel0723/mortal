import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { styleItems } from '../../src/data/personalStyle.ts';
import { agingProfile, generateAppearance } from '../../src/engine/appearance.ts';
import { elderGrayPigmentFile, grayPigmentFile } from '../../src/portraits/avatarHairPigmentation.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../../src/portraits/avatarManifest.ts';
import { avatarAppearanceFields } from '../../src/portraits/avatarOptions.ts';
import { avatarVariantFile } from '../../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../../src/portraits/avatarRuntimeFiles.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../../src/portraits/avatarScene.ts';
import { portraitAging } from '../../src/portraits/portraitAging.ts';
import { auditAvatarBuild } from './avatar-build-audit.mjs';
import { readRgba } from './avatar-png.mjs';

export function reportAdvancedAvatars({ stage, ages, equippedAge }) {
  const root = new URL('../../assets/avatars/', import.meta.url);
  const templates = [[`${stage}-male`, 'man', maleAvatarDefaults], [`${stage}-female`, 'woman', femaleAvatarDefaults]];
  const templateIds = templates.map(([id]) => id);
  const productionPaths = webAvatarRuntimeFiles();
  const adultPaths = new Set(webAvatarRuntimeFiles(avatarManifest, ['adult-male', 'adult-female']));
  const paths = webAvatarRuntimeFiles(avatarManifest, templateIds);
  const exclusive = paths.filter((file) => !adultPaths.has(file));
  const dimensions = new Map();
  for (const [id, asset] of Object.entries(avatarManifest.layers)) {
    if (!asset.templates.some((template) => templateIds.includes(template))) continue;
    dimensions.set(asset.file, asset.size);
    if (asset.tuckedFile) dimensions.set(asset.tuckedFile, asset.size);
    if (asset.palette) for (const choice of asset.palette.variants) {
      dimensions.set(avatarVariantFile(asset.file, asset.palette.family, choice), asset.size);
    }
    for (const [level, , , width, height] of asset.grayPigment ?? []) dimensions.set(grayPigmentFile(id, level), [width, height]);
  }

  for (const id of templateIds) for (const [asset, frame] of Object.entries(avatarManifest.templates[id].elderGray4 ?? {})) {
    if (frame) dimensions.set(elderGrayPigmentFile(asset), frame.slice(2));
  }

  const missing = [], invalid = [], bytes = new Map();
  for (const path of paths) {
    const file = new URL(path, root);
    if (!existsSync(file)) {
      missing.push(path);
      continue;
    }
    try {
      const size = dimensions.get(path);
      if (!size) throw Error('Missing manifest dimensions.');
      readRgba(file, size);
      bytes.set(path, statSync(file).size);
    } catch (error) {
      invalid.push({ path, reason: error.message });
    }
  }
  const increment = (record, key) => record[key] = (record[key] ?? 0) + 1;
  const sum = (files) => files.reduce((total, path) => total + (bytes.get(path) ?? 0), 0);
  const source = (path) => bytes.has(path) ? path : undefined;
  const samples = 2000;

  function seededCoverage(id, gender) {
    let undefinedProfiles = 0;
    const totals = { exact: 0, substituted: 0, procedural: 0 };
    const fallbackByComponent = {}, exclusiveFallbackSets = {}, fallbackByRequestedValue = {}, policyLevels = {};
    for (let seed = 0; seed < samples; seed++) {
      const identity = `${stage}-readiness:${id}:${seed}`;
      const appearance = generateAppearance(seed, identity);
      if (seed % 8 !== 0) appearance.aging = agingProfile(seed, identity);
      else undefinedProfiles++;
      const age = ages[seed % ages.length];
      increment(policyLevels, portraitAging(age, stage, appearance).gray);
      const result = resolvePlayableAvatar(appearance, age, gender, source, avatarManifest, templateIds);
      if (result.mode === 'png') {
        totals[result.scene.compatibility?.some(({ status }) => status === 'substituted') ? 'substituted' : 'exact']++;
        continue;
      }
      totals.procedural++;
      const unresolved = result.preview?.compatibility?.filter(({ status }) => status === 'unresolved' || status === 'invalid-asset') ?? [];
      const components = [...new Set(unresolved.map(({ component }) => component))].sort();
      for (const component of components) increment(fallbackByComponent, component);
      const unrepresented = result.issues.filter((issue) => !issue.startsWith('No PNG mapping for '));
      for (const { component, requested, status } of unresolved) increment(fallbackByRequestedValue, `${component}:${requested}:${status}`);
      increment(exclusiveFallbackSets, [...components, ...(unrepresented.length ? ['runtime'] : [])].join('+') || 'other');
    }
    return { samples, ages, undefinedProfiles, policyLevels, totals, fallbackByComponent, exclusiveFallbackSets, fallbackByRequestedValue };
  }

  function equippedCoverage(id, gender, defaults) {
    const catalog = avatarManifest.catalog[id];
    const groupCounts = {};
    for (const category of ['outfit', 'hat', 'glasses', 'ear', 'neck', 'beard', 'piercing', 'tattoo', 'makeup', 'freckles']) {
      const outcomes = { exact: 0, unresolved: [] };
      for (const choice of Object.keys(catalog[category] ?? {})) {
        if (category === 'outfit' && /^[0-4]$/.test(choice)) continue;
        const apparel = ['outfit', 'hat', 'glasses', 'ear', 'neck'].includes(category);
        const change = apparel ? (styleItems[choice]?.slot === category ? { wear: { [category]: choice } } :
          { accessories: { hat: 'None', glasses: 'None', [category]: choice } }) : { [category]: category === 'makeup' ? true : choice };
        const result = resolvePlayableAvatar({ ...defaults, ...change, aging: 0 }, equippedAge, gender, source, avatarManifest, templateIds);
        if (result.mode === 'png') outcomes.exact++;
        else outcomes.unresolved.push({ choice, issues: result.issues });
      }
      groupCounts[category] = outcomes;
    }
    const variants = gender === 'man' ? [
      { label: 'Mullet with leather jacket, snapback, eyewear, chain and beard',
        patch: { hair: 'Mullet', beard: 'Full Beard', wear: { outfit: 'leather-jacket', hat: 'nba-snapback', glasses: 'tide-frames', neck: 'moon-chain' } } },
    ] : [
      { label: 'Ponytail with open halter, glasses, chain and tattoo',
        patch: { hair: 'Ponytail', tattoo: 'comet', wear: { outfit: 'female-black-halter', neck: 'heart-pendant', glasses: 'rose-clear-frames' } } },
      { label: 'Ribbon Bow with Bald', patch: { hair: 'Bald', wear: { hat: 'ribbon-bow' } } },
    ];
    variants.push({ label: 'Unsupported hair, opposite wardrobe and legacy hat',
      patch: { hair: 'Crop', wear: { outfit: gender === 'man' ? 'female-black-halter' : 'leather-jacket' },
        accessories: { hat: 'Sun Hat', glasses: 'None' } } });
    const pigmentProfiles = [undefined, 0, 11].flatMap((aging) => [undefined, true].map((dyed) => {
    const appearance = { ...defaults, aging, dyed };
    const result = resolvePlayableAvatar(appearance, equippedAge, gender, source, avatarManifest, templateIds);
    return { profile: aging ?? 'legacy', dyed: !!dyed, gray: portraitAging(equippedAge, stage, appearance).gray,
      mode: result.mode, ...(result.mode === 'png' && { elderPigment: result.scene.layers.filter(({ pigment }) => pigment?.elder).length }) };
  }));
  return { categories: groupCounts, pigmentProfiles, combined: variants.map(({ label, patch }) => {
      const result = resolvePlayableAvatar({ ...defaults, aging: 0, ...patch }, equippedAge, gender, source, avatarManifest, templateIds);
      return { label, mode: result.mode, ...(result.mode === 'procedural' && { issues: result.issues }) };
    }) };
  }

  function describe(id, gender, defaults) {
    const catalog = avatarManifest.catalog[id];
    const runtime = webAvatarRuntimeFiles(avatarManifest, [id]);
    const shared = runtime.filter((path) => adultPaths.has(path));
    const own = runtime.filter((path) => !adultPaths.has(path));
    const counts = Object.fromEntries(Object.entries(catalog).map(([part, group]) => [part, Object.keys(group).length]));
    const facialShapes = counts.eyes * counts.eyebrows * counts.nose * counts.mouth;
    const basicOutfits = Object.keys(catalog.outfit).filter((choice) => /^[0-4]$/.test(choice)).length;
    return {
      id, runtimePaths: runtime.length, sharedAdultPaths: shared.length, exclusivePaths: own.length, exclusiveBytes: sum(own), catalogChoices: counts,
      facialShapes, basicOutfits, hairOutfitPairs: counts.hair * basicOutfits, basicShapeCombinations: facialShapes * counts.hair * basicOutfits,
      generated: seededCoverage(id, gender), equipped: equippedCoverage(id, gender, defaults),
      unsupported: Object.fromEntries(avatarAppearanceFields.filter(({ component }) => component).map(({ component, options }) =>
        [component, [...new Set(options.flatMap(({ key }) => key && !catalog[component]?.[key] ? [key] : []))]])),
    };
  }

  function inventory(files) {
    return { paths: files.length, bytes: sum(files) };
  }
  const stageExclusive = stage === 'mature' ? exclusive : exclusive.filter((path) => !/\.gray-[1-4]\.png$/.test(path));
  const leaked = exclusive.filter((path) => productionPaths.includes(path));
  const report = {
    runtimePaths: paths.length, sharedAdultPaths: paths.length - exclusive.length,
    [stage + 'Exclusive']: inventory(stageExclusive),
    partitions: {
      adult: inventory(paths.filter((path) => adultPaths.has(path))),
      maturePigment: inventory(exclusive.filter((path) => /\.gray-[1-4]\.png$/.test(path))),
      aging: inventory(exclusive.filter((path) => path.includes('aging_' + stage + '_'))),
      elderPigment: inventory(exclusive.filter((path) => path.endsWith('.elder-gray-4.png'))),
    },
    runtimeFileBytes: sum(paths),
    missing, invalid, leaked, productionTemplates: webAvatarTemplateSupport,
    sampling: 'Generated default appearances with rotating test ages and deterministic aging profiles, not live population or equipped coverage.',
    templates: templates.map(([id, gender, defaults]) => describe(id, gender, defaults)),
    ...(process.argv.includes('--inventory') && { files: paths.map((path) => ({ path, bytes: bytes.get(path) ?? null })) }),
    ...(process.argv.includes('--verify-build') && { build: auditAvatarBuild({
      root, productionPaths, developmentPaths: exclusive,
      developmentName: /aging_mature|aging_elder|mature_reference|elder_reference|\.(?:elder-)?gray-[1-4]|avatar-preview/,
    }) }),
  };
  console.log(JSON.stringify(report, null, 2));
  assert.deepEqual(webAvatarTemplateSupport, ['adult-male', 'adult-female', 'teen-male', 'teen-female']);
  assert.deepEqual(missing, []);
  assert.deepEqual(invalid, []);
  assert.deepEqual(leaked, []);
}
