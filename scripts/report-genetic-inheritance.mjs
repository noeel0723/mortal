import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { existsSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { adoptionCandidates } from '../src/engine/adoption.ts';
import { creationAppearance, validAppearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { founderGenetics, geneticTraitKeys, inheritPhysicalTraits, validGeneticProfile } from '../src/engine/geneticInheritance.ts';
import { generateNpcAppearanceV2 } from '../src/engine/npcAppearance.ts';
import { inspectAvatarAppearance, lifespanAvatarTemplates } from '../src/portraits/avatarCatalogQueries.ts';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { portraitAgeStages } from '../src/portraits/portraitAge.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { auditInitialFamilies } from './lib/initial-family-genetics-audit.mjs';

const root = new URL('../assets/avatars/', import.meta.url);
const paths = webAvatarRuntimeFiles(avatarManifest, lifespanAvatarTemplates.map(({ id }) => id));
const assets = new Set(paths.filter((path) => existsSync(new URL(path, root))));
const source = (path) => assets.has(path) ? path : undefined;
const mother = { id: 'mother', genetics: founderGenetics({ ...creationAppearance, hairColor: 'Ink', skin: 0, eyes: 'Sharp', eyeColor: 'Violet' }) };
const father = { id: 'father', genetics: founderGenetics({ ...creationAppearance, hairColor: 'Ash', skin: 5, eyes: 'Soft', eyeColor: 'Amber',
  eyebrows: 'Arched', freckles: 'Freckles', nose: 'Wide', mouth: 'Smile' }) };
const legacyDyed = { id: 'legacy-dyed', appearance: { ...creationAppearance, hairColor: 'Plum', dyed: true, aging: 0 } };
const partial = { id: 'partial', genetics: { version: 1, origin: 'customized', traits: { mouth: 'Small', nose: 'Straight' } } };
const genders = ['man', 'woman', 'nonbinary'];
const samples = 600;
const increment = (map, key) => { map[key] = (map[key] ?? 0) + 1; };
const compact = (value) => JSON.stringify(value);

function cohort(label, makeFamily, count = samples) {
  const distributions = Object.fromEntries(geneticTraitKeys.map((key) => [key, {}]));
  const categoricalSources = {}, skinRanges = {}, fallbackReasons = {}, unique = new Set();
  const stages = Object.fromEntries(portraitAgeStages.map(({ id }) => [id, { exact: 0, substituted: 0, represented: 0, procedural: 0 }]));
  let generationMs = 0, profileBytes = 0;
  for (let index = 0; index < count; index++) {
    const seed = 8129 + index * 53;
    const gender = genders[index % genders.length];
    const start = performance.now();
    const { child, inherited, parents } = makeFamily(seed, `${label}-${index}`, gender);
    generationMs += performance.now() - start;
    assert.ok(validGeneticProfile(child.genetics));
    assert.ok(validAppearance(child.appearance));
    profileBytes += Buffer.byteLength(compact(child.genetics));
    unique.add(compact(child.genetics.traits));
    for (const key of geneticTraitKeys) increment(distributions[key], child.genetics.traits[key]);
    if (inherited) {
      for (const [key, entry] of Object.entries(inherited.sources)) {
        increment(categoricalSources, `${key}/${entry.parent ?? 'independent'}`);
        if (entry.parent) assert.equal(entry.value, parents.find(({ id }) => id === entry.parent).genetics.traits[key]);
      }
      const [low, high] = inherited.skinSources.map(({ value }) => value).sort((a, b) => a - b);
      assert.ok(child.genetics.traits.skin >= low && child.genetics.traits.skin <= high);
      increment(skinRanges, `${low}–${high}`);
    }
    for (const { id, previewAge } of portraitAgeStages) {
      // Prefer the same inherited identity with that stage's generated wardrobe and hairstyle.
      const { naturalHairColor, ...traits } = child.genetics.traits;
      const physical = inherited?.physical ?? { ...traits, hairColor: naturalHairColor };
      const age = id === 'infant' && label !== 'adoption' ? 0 : previewAge;
      const appearance = generateNpcAppearanceV2(seed, child.id, { age, gender: child.gender }, physical);
      const look = inspectAvatarAppearance(appearance, age, child.gender, source);
      increment(stages[id], look.status);
      for (const reason of look.fallbackReasons) increment(fallbackReasons, `${id}: ${reason}`);
    }
  }
  return { label, count, uniquePhysicalProfiles: unique.size, distributions, categoricalSources, skinRanges, stages, fallbackReasons,
    meanProfileBytes: Math.round(profileBytes / count), generationMs: Number(generationMs.toFixed(2)) };
}

function birth(seed, id, gender, parents) {
  const inherited = inheritPhysicalTraits(seed, id, parents, gender);
  return { parents, inherited, child: { id, gender, genetics: inherited.genetics,
    appearance: generateNpcAppearanceV2(seed, id, { age: 0, gender }, inherited.physical) } };
}
// Warm catalog pools ahead of the measured cohorts.
for (const { age, gender } of lifespanAvatarTemplates) generateNpcAppearanceV2(0, 'warm', { age, gender });
const memoryBefore = process.memoryUsage();
const cohorts = [
  cohort('two-known', (seed, id, gender) => birth(seed, id, gender, [mother, father])),
  cohort('single-known', (seed, id, gender) => birth(seed, id, gender, [mother])),
  cohort('unknown', (seed, id, gender) => birth(seed, id, gender, [])),
  cohort('legacy-dyed-and-partial', (seed, id, gender) => birth(seed, id, gender, [legacyDyed, partial])),
  cohort('multigenerational', (seed, id, gender) => {
    const descendant = birth(seed, 'descendant', 'woman', [mother, father]).child;
    descendant.appearance = { ...descendant.appearance, dyed: true, hairColor: 'Plum', aging: 0 };
    return birth(seed, id, gender, [descendant, { ...mother, id: 'new-partner' }]);
  }),
  cohort('adoption', (seed) => {
    const life = createLife(seed);
    const child = adoptionCandidates(life)[0].person;
    assert.equal(child.genetics.biologicalParents, undefined);
    assert.equal(child.genetics.origin, 'founder');
    return { child };
  }, 120),
];
let distinctPairs = 0;
for (let seed = 0; seed < samples; seed++) {
  const [a, b] = ['sibling-a', 'sibling-b'].map((id) => inheritPhysicalTraits(seed, id, [mother, father], 'woman'));
  if (compact(a.genetics.traits) !== compact(b.genetics.traits)) distinctPairs++;
}
const memoryAfter = process.memoryUsage();
const missingPaths = paths.filter((path) => !assets.has(path));
assert.deepEqual(missingPaths, []);
console.log(JSON.stringify({ productionTemplates: webAvatarTemplateSupport, runtimePathsVerified: assets.size, missingPaths,
  initialFamilies: auditInitialFamilies(source), siblingPairs: { samples, distinctPairs }, cohorts,
  memory: { rssBeforeBytes: memoryBefore.rss, rssAfterBytes: memoryAfter.rss,
    heapBeforeBytes: memoryBefore.heapUsed, heapAfterBytes: memoryAfter.heapUsed, peakRssKiB: process.resourceUsage().maxRSS },
  note: 'This is a game phenotype model. PNG results use isolated template eligibility and include intentional nonbinary or unavailable inherited trait fallback.' }, null, 2));
