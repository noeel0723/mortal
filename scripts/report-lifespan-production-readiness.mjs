import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { portraitAgeStages } from '../src/portraits/portraitAge.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { inspectAvatarAppearance, lifespanAvatarTemplates } from '../src/portraits/avatarCatalogQueries.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const build = new URL('../dist/web/', import.meta.url);
const verified = (name, ...args) => JSON.parse(execFileSync(process.execPath, [`scripts/${name}.mjs`, ...args],
  { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }));
const old = verified('report-lifespan-readiness', '--verify-build');
const founders = verified('report-npc-appearance-v2');
const inherited = verified('report-genetic-inheritance');
const runtime = webAvatarRuntimeFiles();
const runtimeSet = new Set(runtime);
const source = (file) => runtimeSet.has(file) ? file : undefined;
const fileList = JSON.parse(readFileSync(new URL('sw.js', build), 'utf8').match(/^const files = (.*);$/m)[1]);
const size = (path) => statSync(new URL(path, build)).size;
const defaultTotal = founders.templates.reduce((sum, { v2 }) => sum + v2.compatibility.exact + v2.compatibility.represented + v2.compatibility.substituted, 0);
assert.equal(defaultTotal, 24_000);
assert.equal(old.verifiedPaths, runtime.length);
assert.equal(old.build.productionMapKeys, runtime.length);
assert.equal(webAvatarTemplateSupport.length, 12);

const rules = (template, look) => inspectAvatarAppearance(look, template.age, template.gender, source);
const custom = lifespanAvatarTemplates.map((template) => {
  const defaults = template.gender === 'man' ? maleAvatarDefaults : femaleAvatarDefaults;
  const look = { ...defaults, hair: 'Bald', skin: 5, eyeColor: 'Violet', hairColor: 'Honey', outfit: 4 };
  const choices = [
    ['selected physical features', { ...look, nose: 'Wide', mouth: 'Small', eyebrows: 'Arched' }],
    ['inherited Sharp Eyes', { ...look, eyes: 'Sharp' }], ['freckles', { ...look, freckles: 'Freckles' }],
    ['stored hairstyle', { ...look, hair: template.gender === 'man' ? 'Sweep' : 'Long' }],
    ['equipped wardrobe', { ...look, wear: { outfit: 'female-blue-dress' } }],
    ['prescription eyewear', { ...look, accessories: { hat: 'None', glasses: 'Prescription Frames' } }],
  ];
  return { id: template.id, selections: choices.map(([label, appearance]) => {
    const { status, fallbackReasons, decisions } = rules(template, appearance);
    return { label, status, fallbackReasons, differences: decisions.filter(({ status }) => status !== 'exact') };
  }) };
});
const performanceDir = process.env.MORTAL_LIFESPAN_PERFORMANCE_DIR;
const benchmarks = performanceDir ? Object.fromEntries(['baseline', 'uncached', 'final'].map((name) => {
  const file = join(performanceDir, `lifespan-phase12-${name}.json`);
  return [name, existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null];
})) : null;
console.log(JSON.stringify({
  enabledTemplates: webAvatarTemplateSupport, enabledCount: webAvatarTemplateSupport.length,
  runtime: { paths: runtime.length, sourcePngBytes: runtime.reduce((sum, file) => sum + statSync(new URL(file, root)).size, 0),
    decodedRgba: old.verifiedPaths, missing: old.missingFiles, invalid: old.invalidFiles, build: old.build,
    byTemplate: Object.fromEntries(webAvatarTemplateSupport.map((id) => [id, webAvatarRuntimeFiles(avatarManifest, [id]).length])),
    paletteDerivatives: runtime.filter((file) => file.startsWith('layers/palettes/')).length },
  precache: { entries: fileList.length, bytes: fileList.reduce((sum, file) => sum + size(file), 0),
    pngBytes: fileList.filter((file) => file.endsWith('.png')).reduce((sum, file) => sum + size(file), 0) },
  freshFounders: { compatible: defaultTotal, evaluated: founders.binaryTemplateSamplesPerGenerator,
    intentionallyProceduralNonbinary: founders.nonbinary.map(({ stage, v2 }) => ({ stage, ...v2.compatibility })) },
  inherited: inherited.cohorts.map(({ label, count, stages, fallbackReasons }) => ({ label, count, stages, fallbackReasons })),
  legacy: old.templates.map(({ id, after }) => ({ id, ...after })), custom,
  equipment: old.templates.map(({ id, equipped }) => ({ id, equipped })),
  stageBoundaries: portraitAgeStages,
  benchmarks,
  notes: ['Founder benchmark uses generated binary defaults. Legacy and inherited traits have separate denominators.',
    'A rendering fit does not grant ownership, a medical prescription, or access to an age-restricted action.',
    'Set MORTAL_LIFESPAN_PERFORMANCE_DIR to include browser benchmark JSONs.'],
}, null, 2));
