import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { generateAppearance, validAppearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { generateNpcAppearanceV2 } from '../src/engine/npcAppearance.ts';
import { allContacts } from '../src/engine/npcs.ts';
import { inspectAvatarAppearance, lifespanAvatarTemplates } from '../src/portraits/avatarCatalogQueries.ts';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { portraitAgeStages } from '../src/portraits/portraitAge.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';

const samples = 2000;
const root = new URL('../assets/avatars/', import.meta.url);
const runtime = webAvatarRuntimeFiles(avatarManifest, lifespanAvatarTemplates.map(({ id }) => id));
const available = new Set(runtime.filter((file) => existsSync(new URL(file, root))));
const source = (path) => available.has(path) ? path : undefined;
const fields = ['hair', 'skin', 'hairColor', 'eyeColor', 'eyes', 'eyebrows', 'nose', 'mouth', 'freckles', 'outfit', 'background'];

function measure(context, generate) {
  const compatibility = { exact: 0, substituted: 0, represented: 0, procedural: 0 };
  const distributions = Object.fromEntries(fields.map((field) => [field, {}]));
  const counts = new Map();
  const fallbackByReason = {}, failedChoices = {};
  let invalidAppearances = 0, generationMs = 0;
  const seedNamespace = `lifespan-readiness:${context.gender}:`;
  for (let seed = 0; seed < samples; seed++) {
    const start = performance.now();
    const appearance = generate(seed, seedNamespace + seed, context);
    generationMs += performance.now() - start;
    if (!validAppearance(appearance)) invalidAppearances++;
    const key = JSON.stringify(Object.entries(appearance).sort(([a], [b]) => a < b ? -1 : a === b ? 0 : 1));
    counts.set(key, (counts.get(key) ?? 0) + 1);
    for (const field of fields) {
      const value = appearance[field] ?? '(unset)';
      distributions[field][value] = (distributions[field][value] ?? 0) + 1;
    }
    const result = inspectAvatarAppearance(appearance, context.age, context.gender, source);
    compatibility[result.status]++;
    for (const reason of new Set(result.fallbackReasons)) fallbackByReason[reason] = (fallbackByReason[reason] ?? 0) + 1;
    for (const { component, requested, status } of result.decisions) {
      if (!['conditional', 'unresolved', 'invalid-asset'].includes(status)) continue;
      const key = `${component}/${requested}/${status}`;
      failedChoices[key] = (failedChoices[key] ?? 0) + 1;
    }
  }
  const duplicateCompleteAppearances = samples - counts.size;
  return { compatibility, distributions, fallbackByReason, failedChoices, invalidAppearances,
    diversity: { uniqueCompleteAppearances: counts.size, duplicateCompleteAppearances,
      duplicateRate: duplicateCompleteAppearances / samples, baldFrequency: (distributions.hair.Bald ?? 0) / samples },
    generationMs: Number(generationMs.toFixed(2)) };
}

// Warm each pool once, independently of the time spent rendering or opening a saved life.
const coldStart = performance.now();
for (const context of lifespanAvatarTemplates) generateNpcAppearanceV2(0, 'warm-catalog', context);
const catalogWarmupMs = performance.now() - coldStart;
const templates = lifespanAvatarTemplates.map((context) => ({ ...context, productionEnabled: webAvatarTemplateSupport.includes(context.id),
  legacy: measure(context, generateAppearance), v2: measure(context, generateNpcAppearanceV2) }));
const nonbinary = portraitAgeStages.map(({ id: stage, previewAge: age }) => ({ stage, age,
  v2: measure({ age, gender: 'nonbinary' }, generateNpcAppearanceV2) }));

const worldStart = performance.now(), memoryBefore = process.memoryUsage();
let generatedContacts = 0;
const worldCount = 256;
for (let seed = 0; seed < worldCount; seed++) generatedContacts += allContacts(createLife(seed)).length;
const memoryAfter = process.memoryUsage();
const population = { worldCount, generatedContacts, elapsedMs: Number((performance.now() - worldStart).toFixed(2)),
  heapBeforeBytes: memoryBefore.heapUsed, heapAfterBytes: memoryAfter.heapUsed, rssBeforeBytes: memoryBefore.rss, rssAfterBytes: memoryAfter.rss,
  peakRssKiB: process.resourceUsage().maxRSS };
const missingRuntimeFiles = runtime.filter((path) => !available.has(path));
const report = { samplesPerTemplate: samples, binaryTemplateSamplesPerGenerator: samples * templates.length,
  productionTemplates: webAvatarTemplateSupport, runtimePathsVerified: available.size, missingRuntimeFiles,
  catalogWarmupMs: Number(catalogWarmupMs.toFixed(2)), population, templates, nonbinary,
  note: 'Compatibility uses isolated template eligibility and actual runtime paths. Timing excludes per-sample audit resolution. Nonbinary portraits intentionally use the procedural renderer.' };
console.log(JSON.stringify(report, null, 2));
assert.deepEqual(missingRuntimeFiles, []);
for (const { id, v2 } of templates) {
  assert.equal(v2.invalidAppearances, 0, id);
  assert.equal(v2.compatibility.procedural, 0, id);
}
for (const { v2 } of nonbinary) {
  assert.equal(v2.invalidAppearances, 0);
  assert.equal(v2.compatibility.procedural, samples);
}
