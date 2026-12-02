import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { occupiedFace, hasClearance } from '../scripts/lib/aging-fitting.mjs';
import { readRgba } from '../scripts/lib/avatar-png.mjs';
import type { Appearance } from '../src/engine/appearance.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarManifest } from '../src/portraits/avatarManifest.ts';
import { ageShadowRgb, avatarSkinTones, avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolveAvatarFace, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { elderAgingFrames, elderAgingRegions } from '../src/portraits/elderAgingFrames.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const disk = (file: string) => new URL(file, root);
const source = (file: string) => existsSync(disk(file)) ? file : undefined;
const sexes = [
  { sex: 'male', gender: 'man', defaults: maleAvatarDefaults },
  { sex: 'female', gender: 'woman', defaults: femaleAvatarDefaults },
] as const;
const shapes = {
  eyes: ['Almond', 'Round', 'Sharp', 'Soft'], eyebrows: ['Classic', 'Straight', 'Arched'],
  nose: ['Button', 'Straight', 'Wide', 'Upturned'], mouth: ['Natural', 'Smile', 'Full', 'Small'],
} as const;

test('Elder references preserve their supplied PNGs and shared facial registration preserves all 384 feature choices', () => {
  const audit = JSON.parse(readFileSync(disk('diagnostics/elder/source-audit.json'), 'utf8'));
  let total = 0;
  for (const { sex, defaults } of sexes) {
    const adult = `adult-${sex}` as const;
    const mature = `mature-${sex}` as const;
    const elder = `elder-${sex}` as const;
    const template = avatarManifest.templates[elder]!;
    const reference = disk(template.reference.file);
    assert.deepEqual(template.reference.size, [1254, 1254]);
    assert.equal(readRgba(reference, 1254).length, 1254 * 1254 * 4);
    assert.equal(createHash('sha256').update(readFileSync(reference)).digest('hex'), audit[sex].sha256);
    for (const stage of [adult, mature]) {
      assert.equal(template.anchors, avatarManifest.templates[stage]?.anchors);
      assert.equal(template.base, avatarManifest.templates[stage]?.base);
      assert.equal(template.size, avatarManifest.templates[stage]?.size);
    }
    const catalog = avatarManifest.catalog[elder]!;
    assert.deepEqual(Object.keys(catalog).sort(), ['eyebrows', 'eyes', 'head', 'mouth', 'nose']);
    for (const part of ['head', 'eyes', 'eyebrows', 'nose', 'mouth'] as const) {
      assert.deepEqual(catalog[part], avatarManifest.catalog[adult]?.[part]);
      for (const group of Object.values(catalog[part]!)) for (const id of Object.values(group)) {
        assert.deepEqual(avatarManifest.layers[id]?.templates, [adult, mature, elder]);
      }
    }
    for (const eyes of shapes.eyes) for (const eyebrows of shapes.eyebrows) {
      for (const nose of shapes.nose) for (const mouth of shapes.mouth) {
        const appearance = Object.freeze({ ...defaults, eyes, eyebrows, nose, mouth, hair: 'Bald' as const, aging: 4, dyed: true as const });
        const before = JSON.stringify(appearance);
        const face = resolveAvatarFace(elder, appearance, source);
        assert.deepEqual(face.issues, []);
        assert.deepEqual(face.layers.map(({ slot }) => slot), ['head', 'aging', 'eyebrows', 'eyes', 'nose', 'mouth']);
        assert.ok(face.compatibility?.every(({ status }) => status === 'exact'));
        const expected = face.layers.filter(({ slot }) => slot !== 'aging');
        assert.deepEqual(expected, resolveAvatarFace(adult, appearance, source).layers);
        assert.deepEqual(expected, resolveAvatarFace(mature, appearance, source).layers.filter(({ slot }) => slot !== 'aging'));
        assert.equal(JSON.stringify(appearance), before);
        total++;
      }
    }
  }
  assert.equal(total, 384);
});

test('Elder overlays match their diagnostic masks, fit within skin, and clear all facial variants in all six skin palettes', () => {
  for (const { sex, defaults } of sexes) {
    const elder = `elder-${sex}` as const;
    const template = avatarManifest.templates[elder]!;
    const asset = avatarManifest.layers[template.aging!]!;
    const [x, y, width, height] = elderAgingFrames[sex];
    assert.deepEqual(asset.templates, [elder]);
    assert.deepEqual(asset.pivot, [-x, -y]);
    assert.equal(asset.anchor, 'origin');
    assert.deepEqual(asset.size, [width, height]);
    const occupied = occupiedFace(sex, defaults);
    const diagnostic = new Uint8Array(width * height);
    for (const [region, [left, top, w, h]] of Object.entries(elderAgingRegions[sex])) {
      const data = readRgba(disk(`diagnostics/elder/${sex}_${region}.png`), [w, h]);
      let count = 0;
      for (let point = 0; point < w * h; point++) {
        const at = point * 4;
        const alpha = data[at + 3]!;
        if (!alpha) continue;
        assert.deepEqual([...data.subarray(at, at + 3)], [0, 0, 0]);
        const dx = left + point % w - x, dy = top + Math.floor(point / w) - y;
        assert.ok(dx >= 0 && dx < width && dy >= 0 && dy < height);
        const index = dy * width + dx;
        diagnostic[index] = Math.max(diagnostic[index]!, alpha);
        count++;
      }
      assert.ok(count >= 100, region);
    }
    const skinLayer = avatarManifest.layers[template.base]!;
    const original = readRgba(disk(asset.file), [width, height]);
    const mature = avatarManifest.layers[avatarManifest.templates[`mature-${sex}`]!.aging!]!;
    const earlier = readRgba(disk(mature.file), mature.size);
    const visible = (pixels: Uint8Array) => pixels.filter((value, index) => index % 4 === 3 && value > 0).length;
    assert.ok(visible(original) > 2 * visible(earlier));
    for (const skin of avatarSkinTones) {
      const scene = resolveAvatarFace(elder, { ...defaults, skin }, source);
      assert.deepEqual(scene.issues, []);
      const layer = scene.layers.find(({ slot }) => slot === 'aging')!;
      assert.deepEqual(layer.frame, { x, y, width, height });
      const target = readRgba(disk(layer.source), [width, height]);
      const base = readRgba(disk(skin === skinLayer.palette!.original ? skinLayer.file : avatarVariantFile(skinLayer.file, 'skin', skin)), 1254);
      const pigment = ageShadowRgb(skin);
      for (let i = 3; i < target.length; i += 4) {
        const point = (i - 3) / 4;
        const alpha = target[i]!;
        assert.equal(alpha, diagnostic[point]);
        assert.equal(alpha, original[i]);
        if (!alpha) continue;
        const ax = x + point % width, ay = y + Math.floor(point / width);
        const index = (ay * 1254 + ax) * 4;
        assert.ok(ax > 390 && ax < 865 && ay >= 550 && ay < 880); // Face only, above garment-dependent neck.
        assert.ok(alpha <= 172);
        assert.ok(base[index + 3]! >= 245);
        assert.ok(hasClearance(occupied, ax, ay));
        assert.deepEqual([...target.subarray(i - 3, i)], pigment);
        assert.ok(pigment.every((channel, component) => channel < base[index + component]!));
      }
    }
  }
});

test('Elder production stays procedural and isolated complete scenes reject incomplete or invalid age detail', () => {
  const production = new Set(webAvatarRuntimeFiles());
  assert.deepEqual(webAvatarTemplateSupport, ['adult-male', 'adult-female', 'teen-male', 'teen-female']);
  for (const { sex, gender, defaults } of sexes) {
    const elder = `elder-${sex}` as const;
    const adult = `adult-${sex}` as const;
    const template = avatarManifest.templates[elder]!;
    const layer = avatarManifest.layers[template.aging!]!;
    const appearance: Appearance = { ...defaults, skin: 5, hair: 'Bald' };
    assert.equal(resolvePlayableAvatar(appearance, 75, gender, () => assert.fail('Elder production attempted a PNG request'), avatarManifest,
      webAvatarTemplateSupport).mode, 'procedural');
    assert.match(portraitSrc(appearance, 75, gender), /^data:image\/png;base64,/);
    const own = webAvatarRuntimeFiles(avatarManifest, [elder]).filter((file) => !production.has(file));
    assert.equal(own.length, 6);
    assert.ok(own.every((file) => /aging_elder_/.test(file) && source(file)));
    const facialOnly = resolvePlayableAvatar(appearance, 75, gender, source, avatarManifest, [elder]);
    assert.equal(facialOnly.mode, 'procedural');
    assert.match(facialOnly.issues.join(' '), /No PNG mapping for outfit/);

    // A local wardrobe fixture isolates the mandatory aging failure from the
    // deliberately unregistered Elder outfits and hairstyles.
    const formal = avatarManifest.catalog[adult]!.outfit!['0']!;
    const fixtureLayers = { ...avatarManifest.layers };
    for (const id of Object.values(formal)) fixtureLayers[id] = { ...fixtureLayers[id]!, templates: [adult, elder] };
    const fixture: AvatarManifest = {
      ...avatarManifest, layers: fixtureLayers, catalog: {
        ...avatarManifest.catalog, [elder]: { ...avatarManifest.catalog[elder], outfit: { 0: formal }, hair: { Bald: {} } },
      },
    };
    const resolve = (manifest = fixture, lookup = source) => resolvePlayableAvatar(appearance, 75, gender, lookup, manifest, [elder]);
    assert.equal(resolve().mode, 'png');
    const missing = resolve(fixture, (file) => file.includes('aging_elder_') ? undefined : source(file));
    assert.equal(missing.mode, 'procedural');
    assert.match(missing.issues.join(' '), /Missing PNG.*aging_elder/);
    const noDeclaration = resolve({ ...fixture, templates: { ...fixture.templates, [elder]: { ...template, aging: undefined } } });
    assert.equal(noDeclaration.mode, 'procedural');
    assert.match(noDeclaration.issues.join(' '), /Missing required age-detail layer/);
    for (const [invalid, message] of [
      [{ ...layer, templates: [adult] }, /incompatible.*aging/],
      [{ ...layer, palette: undefined }, /skin palette mapping/],
      [{ ...layer, palette: { ...layer.palette!, variants: [1, 2, 3, 4] } }, /no skin palette for 5/],
      [{ ...layer, pivot: [100, 100] as const }, /Invalid PNG frame.*outside/],
    ] as const) {
      const rejected = resolve({ ...fixture, layers: { ...fixture.layers, [template.aging!]: invalid } });
      assert.equal(rejected.mode, 'procedural');
      assert.match(rejected.issues.join(' '), message);
    }
  }
});
