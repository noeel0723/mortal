import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { generateAppearance } from '../src/engine/appearance.ts';
import { avatarManifest, hairstyleReviewedForOutfit } from '../src/portraits/avatarManifest.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { readRgba } from './lib/avatar-png.mjs';
import { auditAvatarBuild } from './lib/avatar-build-audit.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const templates = [['infant-male', 'man'], ['infant-female', 'woman']];
const infantIds = templates.map(([id]) => id);
const youthIds = ['child-male', 'child-female', ...infantIds];
const eligibility = webAvatarTemplateSupport;
const productionPaths = webAvatarRuntimeFiles();
const infantPaths = webAvatarRuntimeFiles(avatarManifest, infantIds);
const youthPaths = webAvatarRuntimeFiles(avatarManifest, youthIds);
const developmentPaths = youthPaths.filter((file) => !productionPaths.includes(file));
const samples = 2000;

const dimensions = new Map();
for (const asset of Object.values(avatarManifest.layers)) {
  if (!asset.templates.some((id) => infantIds.includes(id))) continue;
  dimensions.set(asset.file, asset.size);
  if (asset.palette) for (const value of asset.palette.variants) {
    dimensions.set(avatarVariantFile(asset.file, asset.palette.family, value), asset.size);
  }
}

const missing = [], invalid = [];
const bytes = new Map();
for (const file of infantPaths) {
  const url = new URL(file, root);
  if (!existsSync(url)) {
    missing.push(file);
    continue;
  }
  try {
    const size = dimensions.get(file);
    if (!size) throw Error('Missing manifest dimensions.');
    readRgba(url, size);
    bytes.set(file, statSync(url).size);
  } catch (error) {
    invalid.push({ file, reason: error.message });
  }
}

function inventory(paths) {
  return {
    runtimePaths: paths.length,
    alignedPaths: paths.filter((path) => path.startsWith('layers/aligned/')).length,
    palettePaths: paths.filter((path) => path.startsWith('layers/palettes/')).length,
    pngBytes: paths.reduce((total, path) => total + (bytes.get(path) ?? 0), 0),
    ...(process.argv.includes('--inventory') && { files: paths.map((path) => ({ path, bytes: bytes.get(path) ?? null })) }),
  };
}

function seededCoverage(id, gender) {
  const catalog = avatarManifest.catalog[id];
  const counts = Object.fromEntries(['head', 'eyes', 'eyebrows', 'nose', 'mouth', 'hair', 'outfit'].map((component) =>
    [component, Object.keys(catalog[component] ?? {}).length]));
  const reviewedPairs = Object.keys(catalog.outfit).flatMap((outfit) =>
    Object.keys(catalog.hair).filter((hair) => hairstyleReviewedForOutfit(id, outfit, hair)).map((hair) => ({ hair, outfit })));
  const totals = { exact: 0, substituted: 0, procedural: 0 };
  const reasons = new Map(), reasonSets = new Map(), requests = new Map();
  const increment = (map, key) => map.set(key, (map.get(key) ?? 0) + 1);
  for (let seed = 0; seed < samples; seed++) {
    const appearance = generateAppearance(seed, `infant-readiness:${id}:${seed}`);
    const result = resolvePlayableAvatar(appearance, 1, gender, (path) => bytes.has(path) ? path : undefined,
      avatarManifest, eligibility);
    if (result.mode === 'png') {
      totals[result.scene.compatibility?.some(({ status }) => status === 'substituted') ? 'substituted' : 'exact']++;
      continue;
    }
    totals.procedural++;
    const diagnostics = result.preview?.compatibility?.filter(({ status }) => status === 'unresolved' || status === 'invalid-asset') ?? [];
    const components = [...new Set(diagnostics.map(({ component }) => component))].sort();
    for (const component of components) increment(reasons, component);
    for (const { component, requested, status } of diagnostics) increment(requests, `${component}:${requested}:${status}`);
    increment(reasonSets, components.join('+') || 'other');
  }
  return {
    id, ...inventory(webAvatarRuntimeFiles(avatarManifest, [id])), catalogChoices: counts, reviewedPairs,
    facialShapeCombinations: counts.eyes * counts.eyebrows * counts.nose * counts.mouth,
    completeShapeCombinations: Object.values(counts).reduce((total, count) => total * count, 1),
    samples, age: 1, totals, fallbackByComponent: Object.fromEntries(reasons), exclusiveFallbackSets: Object.fromEntries(reasonSets),
    fallbackByRequestedValue: Object.fromEntries(requests),
  };
}

function auditBuild() {
  const { shared, ...build } = auditAvatarBuild({ root, productionPaths, developmentPaths, developmentName: /_reference[.-]|avatar-preview|diagnostics/ });
  return {
    ...build, sharedContentAlreadyInProduction: shared.length,
    infantSharedContentAlreadyInProduction: shared.filter((path) => infantPaths.includes(path)).length,
  };
}

const productionOverlap = youthPaths.filter((path) => productionPaths.includes(path));
const report = {
  ...inventory(infantPaths), missing, invalid, productionOverlap, productionTemplates: webAvatarTemplateSupport,
  sampling: 'Deterministic generator inputs at age 1 under isolated eligibility. This does not measure the live gameplay population.',
  templates: templates.map(([id, gender]) => seededCoverage(id, gender)),
  ...(process.argv.includes('--verify-build') && { build: auditBuild() }),
};
console.log(JSON.stringify(report, null, 2));
assert.ok(youthIds.every((id) => webAvatarTemplateSupport.includes(id)));
assert.deepEqual(productionOverlap, youthPaths);
assert.deepEqual(missing, []);
assert.deepEqual(invalid, []);
