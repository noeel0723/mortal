import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';
import { generateAppearance } from '../src/engine/appearance.ts';
import { styleItems } from '../src/data/personalStyle.ts';
import { baselineAvatarVisualRules } from '../src/portraits/avatarCompatibility.ts';
import { avatarCombinationRequirements, avatarCatalogChoices, compatibleAvatarPalettes, compatibleHairstylesAcross, inspectAvatarAppearance,
  lifespanAvatarTemplates, lifespanPhysicalTraits } from '../src/portraits/avatarCatalogQueries.ts';
import { elderGrayPigmentFile, grayPigmentFile } from '../src/portraits/avatarHairPigmentation.ts';
import { avatarManifest, femaleAvatarDefaults, fittedYouthEyewearChoices, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { auditAvatarBuild } from './lib/avatar-build-audit.mjs';
import { readRgba } from './lib/avatar-png.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const ids = lifespanAvatarTemplates.map(({ id }) => id);
const samples = 2000;
const productionPaths = webAvatarRuntimeFiles();
const allPaths = webAvatarRuntimeFiles(avatarManifest, ids);
const productionSet = new Set(productionPaths);
const developmentPaths = allPaths.filter((path) => !productionSet.has(path));
const verifyBuild = process.argv.includes('--verify-build');
const excludedPngs = verifyBuild ? readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((file) => file.isFile() && file.name.endsWith('.png'))
  .map((file) => relative(fileURLToPath(root), join(file.parentPath, file.name)).split(sep).join('/'))
  .filter((file) => !productionSet.has(file)).sort() : [];
const sizes = new Map();
for (const [id, asset] of Object.entries(avatarManifest.layers)) {
  sizes.set(asset.file, asset.size);
  if (asset.tuckedFile) sizes.set(asset.tuckedFile, asset.size);
  for (const value of asset.palette?.variants ?? []) sizes.set(avatarVariantFile(asset.file, asset.palette.family, value), asset.size);
  for (const [level, , , width, height] of asset.grayPigment ?? []) sizes.set(grayPigmentFile(id, level), [width, height]);
  for (const template of Object.values(avatarManifest.templates)) {
    const crop = template.elderGray4?.[id];
    if (crop) sizes.set(elderGrayPigmentFile(id), crop.slice(2));
  }
}
const available = new Set(), invalidFiles = {}, missingFiles = [];
const signature = '89504e470d0a1a0a';
for (const file of allPaths) {
  const path = new URL(file, root);
  if (!existsSync(path)) { missingFiles.push(file); continue; }
  try {
    const png = readFileSync(path);
    const size = sizes.get(file);
    assert.equal(png.subarray(0, 8).toString('hex'), signature);
    assert.ok(size, 'Missing expected manifest dimensions');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], size);
    readRgba(path, size);
    available.add(file);
  } catch (error) { invalidFiles[file] = error.message; }
}
const source = (file) => available.has(file) ? file : undefined;
const counts = () => ({ exact: 0, substituted: 0, represented: 0, procedural: 0 });
const summary = () => ({ totals: counts(), byReason: {}, overlappingReasons: {}, byRequestedValue: {} });
function add(table, key) { table[key] = (table[key] ?? 0) + 1; }
function classify(result) {
  const groups = new Set(), values = [];
  for (const { component, requested, status } of result.decisions) {
    if (!['conditional', 'unresolved', 'invalid-asset'].includes(status)) continue;
    const key = status === 'conditional' ? 'conditional' : status === 'invalid-asset' ? 'invalid runtime dependency' :
      ['head', 'eyes', 'eyebrows', 'nose', 'mouth', 'freckles'].includes(component) ? 'physical trait' :
        component === 'hair' ? 'hairstyle' : component === 'outfit' && /^[0-4]$/.test(requested) ? 'basic outfit index' : 'equipment or cosmetic';
    groups.add(key);
    values.push(`${component}/${requested}/${status}`);
  }
  if (result.fallbackReasons.some((reason) => /Missing PNG|invalid|missing required|aperture|palette|pigment/i.test(reason))) groups.add('invalid runtime dependency');
  return { groups: [...groups].sort(), values };
}
function record(table, result) {
  table.totals[result.status]++;
  if (result.status !== 'procedural') return;
  const { groups, values } = classify(result);
  for (const group of groups) add(table.byReason, group);
  for (const value of values) add(table.byRequestedValue, value);
  add(table.overlappingReasons, groups.join(' + ') || 'other renderer issue');
}
function gameplayRequirements(component, requested, age) {
  if (Object.hasOwn(styleItems, requested)) return {
    minimumPurchaseAge: 5, representativeAgeBelowPurchaseMinimum: age < 5,
    wearRequiresOwnership: true, ...(component === 'ear' && { conflictsWith: 'piercing' }),
  };
  if (component === 'tattoo' || component === 'piercing') return {
    minimumStudioAge: 18, representativeAgeBelowStudioMinimum: age < 18,
    ...(component === 'piercing' && { conflictsWith: 'ear' }),
  };
  if (component === 'beard') return { minimumServiceAge: 16, representativeAgeBelowServiceMinimum: age < 16 };
  if (component === 'glasses' && requested === 'Prescription Frames') return { requiresManagedVisionPrescription: true };
  return undefined;
}

const genders = ['man', 'woman'];
const legacyHair = ['Crop', 'Sweep', 'Tousled', 'Bob', 'Long', 'Tied'];
const stagesFor = (gender) => lifespanAvatarTemplates.filter((stage) => stage.gender === gender);
const baselineManifest = { ...avatarManifest, catalog: { ...avatarManifest.catalog } };
for (const { id, stage } of lifespanAvatarTemplates) if (stage === 'child' || stage === 'teen') {
  const { glasses, ...catalog } = avatarManifest.catalog[id];
  baselineManifest.catalog[id] = { ...catalog, glasses: Object.fromEntries(Object.entries(glasses ?? {})
    .filter(([choice]) => !fittedYouthEyewearChoices.includes(choice))) };
}
const baseline = (appearance, { age, gender }) => inspectAvatarAppearance(appearance, age, gender, source, baselineAvatarVisualRules, baselineManifest);
const current = (appearance, { age, gender }) => inspectAvatarAppearance(appearance, age, gender, source);
const continuity = [];
const templates = [];
const maleBase = { ...maleAvatarDefaults, hair: 'Bald' };
const femaleBase = { ...femaleAvatarDefaults, hair: 'Bald' };
for (const gender of genders) {
  const stages = stagesFor(gender);
  const rows = stages.map((context) => ({ ...context, productionEnabled: webAvatarTemplateSupport.includes(context.id), before: summary(), after: summary() }));
  const progression = { gender, samples, completeAllSixBefore: 0, completeAllSixAfter: 0,
    adjacentContinuity: stages.slice(1).map(({ stage }, index) => ({ from: stages[index].stage, to: stage, before: 0, after: 0 })) };
  for (let seed = 0; seed < samples; seed++) {
    const appearance = generateAppearance(seed, `lifespan-readiness:${gender}:${seed}`);
    const before = [], after = [];
    for (const [index, context] of stages.entries()) {
      const a = baseline(appearance, context), b = current(appearance, context);
      before.push(a.status !== 'procedural'); after.push(b.status !== 'procedural');
      record(rows[index].before, a); record(rows[index].after, b);
    }
    if (before.every(Boolean)) progression.completeAllSixBefore++;
    if (after.every(Boolean)) progression.completeAllSixAfter++;
    progression.adjacentContinuity.forEach((pair, i) => {
      if (before[i] && before[i + 1]) pair.before++;
      if (after[i] && after[i + 1]) pair.after++;
    });
  }
  for (const row of rows) {
    const base = gender === 'man' ? maleBase : femaleBase;
    const equipped = [
      ['prescription frames', { accessories: { hat: 'None', glasses: 'Prescription Frames' } }],
      ['everyday square frames', { accessories: { hat: 'None', glasses: 'Square Frames' } }],
      ['black cap', { accessories: { hat: 'Black Cap', glasses: 'None' } }],
      ['leather jacket', { wear: { outfit: 'leather-jacket' } }],
      ['Ribbon Bow with Bald', { wear: { hat: 'ribbon-bow' } }],
      ['open garment', { wear: { outfit: 'female-blue-dress' } }],
      ['freckles', { freckles: 'Freckles' }], ['makeup', { makeup: true }],
      ...Object.entries(styleItems).filter(([, item]) => item.slot === 'ear').map(([id]) => [`ear equipment ${id}`, { wear: { ear: id } }]),
    ];
    const matrix = Object.fromEntries(['head', ...avatarAppearanceFields.flatMap(({ component }) => component ?? [])].map((component) =>
      [component, avatarCatalogChoices(row.id, component, source).map((choice) => ({ ...choice,
        gameplayRequirements: gameplayRequirements(component, choice.requested, row.age),
      }))]));
    const paletteLook = { ...base, hair: row.gender === 'man' || row.stage === 'infant' ? 'Tousled' : 'Bob' };
    templates.push({ ...row, paletteValues: compatibleAvatarPalettes(row.id, paletteLook, source), matrix,
      requirements: avatarCombinationRequirements(row.id),
      legacyHair: legacyHair.map((hair) => ({ hair, decision: matrix.hair.find(({ requested }) => requested === hair) })),
      equipped: equipped.map(([label, changes]) => {
        const appearance = { ...base, ...changes };
        const a = baseline(appearance, row), b = current(appearance, row);
        return { label, before: a.status, after: b.status, reasons: classify(b), issues: b.fallbackReasons };
      }),
    });
  }
  continuity.push({ ...progression, physicalTraits: lifespanPhysicalTraits(stages.map(({ id }) => id), source),
    hairstyles: compatibleHairstylesAcross(stages.map(({ id }) => id), source).map(({ requested }) => requested) });
}

const report = { samplesPerTemplate: samples, sampledTemplateAppearances: samples * ids.length, productionTemplates: webAvatarTemplateSupport,
  productionRuntimePaths: productionPaths.length, developmentOnlyPaths: developmentPaths.length, verifiedPaths: available.size,
  missingFiles, invalidFiles, continuity, templates,
  note: 'Gameplay requirements annotate existing age, ownership and prescription gates. Artwork resolution does not check eligibility, pending decisions, health, or funds.',
  ...(verifyBuild && { build: auditAvatarBuild({ root, productionPaths, developmentPaths: excludedPngs,
    developmentName: /_reference[.-]|avatar-preview|diagnostics/i }) }),
};
console.log(JSON.stringify(report, null, 2));
assert.deepEqual([...webAvatarTemplateSupport].sort(), [...ids].sort());
assert.deepEqual(missingFiles, []);
assert.deepEqual(invalidFiles, {});
