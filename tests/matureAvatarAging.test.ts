import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { readRgba } from '../scripts/lib/avatar-png.mjs';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarManifest } from '../src/portraits/avatarManifest.ts';
import { ageShadowRgb, avatarSkinTones } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { composeAvatar, resolveAvatarFace, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const fromDisk = (file: string) => existsSync(new URL(file, root)) ? file : undefined;
const fixtures = [
  { adult: 'adult-male', mature: 'mature-male', gender: 'man', defaults: maleAvatarDefaults },
  { adult: 'adult-female', mature: 'mature-female', gender: 'woman', defaults: femaleAvatarDefaults },
] as const;
const choices = {
  eyes: ['Almond', 'Round', 'Sharp', 'Soft'], eyebrows: ['Classic', 'Straight', 'Arched'],
  nose: ['Button', 'Straight', 'Wide', 'Upturned'], mouth: ['Natural', 'Smile', 'Full', 'Small'],
} as const;

test('Mature shares only verified Adult face assets and preserves all 384 facial identities', () => {
  let combinations = 0;
  for (const { adult, mature, defaults } of fixtures) {
    const adultTemplate = avatarManifest.templates[adult]!;
    const matureTemplate = avatarManifest.templates[mature]!;
    assert.equal(matureTemplate.anchors, adultTemplate.anchors);
    assert.equal(matureTemplate.size, adultTemplate.size);
    assert.equal(matureTemplate.base, adultTemplate.base);
    const catalog = avatarManifest.catalog[mature]!;
    assert.deepEqual(Object.keys(catalog).sort(), ['eyebrows', 'eyes', 'hair', 'head', 'mouth', 'nose']);
    for (const group of Object.values(catalog)) {
      for (const mapping of Object.values(group)) for (const id of Object.values(mapping)) {
        assert.deepEqual(avatarManifest.layers[id]?.templates, [adult, mature]);
      }
    }
    for (const eyes of choices.eyes) for (const eyebrows of choices.eyebrows) {
      for (const nose of choices.nose) for (const mouth of choices.mouth) {
        const appearance = Object.freeze({ ...defaults, eyes, eyebrows, nose, mouth, aging: 4, dyed: true as const });
        const aged = resolveAvatarFace(mature, appearance, fromDisk);
        const original = resolveAvatarFace(adult, appearance, fromDisk);
        assert.deepEqual(aged.issues, []);
        assert.deepEqual(original.issues, []);
        assert.deepEqual(aged.layers.map(({ slot }) => slot), ['head', 'aging', 'eyebrows', 'eyes', 'nose', 'mouth']);
        assert.deepEqual(aged.layers.filter(({ slot }) => slot !== 'aging'), original.layers);
        combinations++;
      }
    }
  }
  assert.equal(combinations, 384);
});

test('All six aging tones preserve sparse alpha and avoid the Adult facial variant rasters', () => {
  const production = new Set(webAvatarRuntimeFiles());
  for (const { adult, mature, defaults } of fixtures) {
    const template = avatarManifest.templates[mature]!;
    const agingId = template.aging!;
    const asset = avatarManifest.layers[agingId]!;
    const runtime = webAvatarRuntimeFiles(avatarManifest, [mature]);
    const newPaths = runtime.filter((file) => !production.has(file) && !file.startsWith('layers/pigment/'));
    assert.equal(newPaths.length, 6);
    assert.ok(newPaths.every((file) => file.includes(agingId) && fromDisk(file)));
    assert.deepEqual(asset.templates, [mature]);
    const original = readRgba(new URL(asset.file, root), asset.size);
    const head = readRgba(new URL(avatarManifest.layers[template.base]!.file, root), template.size);
    const marks = new Set<number>();
    for (const tone of avatarSkinTones) {
      const scene = resolveAvatarFace(mature, { ...defaults, skin: tone }, fromDisk);
      const aging = scene.layers.find(({ slot }) => slot === 'aging')!;
      assert.equal(aging.frame.x, -asset.pivot[0]);
      assert.equal(aging.frame.y, -asset.pivot[1]);
      const pixels = readRgba(new URL(aging.source, root), asset.size);
      const color = ageShadowRgb(tone);
      for (let i = 3; i < pixels.length; i += 4) {
        const alpha = pixels[i];
        assert.equal(alpha, original[i]);
        if (!alpha) continue;
        assert.ok(alpha <= 120);
        assert.equal(pixels[i - 3], color[0]);
        assert.equal(pixels[i - 2], color[1]);
        assert.equal(pixels[i - 1], color[2]);
        const at = (i - 3) / 4;
        const x = aging.frame.x + at % aging.frame.width;
        const y = aging.frame.y + Math.floor(at / aging.frame.width);
        const global = y * template.size[0] + x;
        assert.ok((head[4 * global + 3] ?? 0) >= 245);
        marks.add(global);
      }
    }
    assert.ok(marks.size > 1000 && marks.size < 3000);
    for (const [slot, variants] of Object.entries(choices)) for (const variant of variants) {
      const { source, frame } = resolveAvatarFace(adult, { ...defaults, [slot]: variant }, fromDisk)
        .layers.find((layer) => layer.slot === slot)!;
      const face = readRgba(new URL(source, root), [frame.width, frame.height]);
      for (let i = 3; i < face.length; i += 4) {
        if (!face[i]) continue;
        const at = (i - 3) / 4;
        const x = frame.x + at % frame.width;
        const y = frame.y + Math.floor(at / frame.width);
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          if (marks.has((y + dy) * template.size[0] + x + dx)) assert.fail(mature + ' intersects ' + slot + ' ' + variant);
        }
      }
    }
  }
});

test('Template-owned aging is mandatory under isolated eligibility and Mature and Elder gameplay remain procedural', () => {
  for (const { adult, mature, gender, defaults } of fixtures) {
    const template = avatarManifest.templates[mature]!;
    const aging = template.aging!;
    const asset = avatarManifest.layers[aging]!;
    const result = resolvePlayableAvatar(defaults, 55, gender, () => assert.fail('Disabled Mature asset lookup'), avatarManifest, webAvatarTemplateSupport);
    assert.equal(result.mode, 'procedural');
    assert.equal(resolvePlayableAvatar(defaults, 65, gender, fromDisk, avatarManifest, webAvatarTemplateSupport).mode, 'procedural');
    assert.deepEqual(composeAvatar(adult, { aging }, fromDisk).layers.map(({ slot }) => slot), ['head']);
    const incomplete = resolvePlayableAvatar(defaults, 55, gender, fromDisk, avatarManifest, [mature]);
    assert.equal(incomplete.mode, 'procedural');
    assert.match(incomplete.issues.join(' '), /No PNG mapping for outfit/);

    // A complete test-only garment proves that failure is caused by the aging layer itself.
    const adultGarment = avatarManifest.catalog[adult]!.outfit!['0']!.outfit!;
    const outfit = 'test-mature-outfit';
    const manifest: AvatarManifest = {
      ...avatarManifest,
      layers: { ...avatarManifest.layers, [outfit]: { ...avatarManifest.layers[adultGarment]!, templates: [mature] } },
      catalog: { ...avatarManifest.catalog, [mature]: { ...avatarManifest.catalog[mature],
        hair: { Bald: {} }, outfit: { 0: { outfit } } } },
    };
    const appearance = { ...defaults, hair: 'Bald' as const, skin: 5 };
    const resolve = (fixture = manifest, source = fromDisk) => resolvePlayableAvatar(appearance, 55, gender, source, fixture, [mature]);
    assert.equal(resolve().mode, 'png');
    const missing = resolve(manifest, (file) => file.includes(aging) ? undefined : fromDisk(file));
    assert.equal(missing.mode, 'procedural');
    assert.match(missing.issues.join(' '), /Missing PNG:.*aging_mature.*skin-5/);
    for (const invalid of [
      { ...asset, templates: [adult] },
      { ...asset, pivot: [100, 100] as const },
      { ...asset, palette: undefined },
      { ...asset, size: [0, 0] as const },
    ]) {
      const rejected = resolve({ ...manifest, layers: { ...manifest.layers, [aging]: invalid } });
      assert.equal(rejected.mode, 'procedural');
      assert.match(rejected.issues.join(' '), /aging_mature|skin palette/);
    }
  }
});
