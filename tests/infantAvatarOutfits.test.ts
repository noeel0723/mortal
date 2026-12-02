import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { appearanceOptions, creationAppearance, facialDetails } from '../src/engine/appearance.ts';
import type { AvatarManifest, AvatarPoint } from '../src/portraits/avatarManifest.ts';
import { avatarManifest, fittedBasicOutfitLabels, hairstyleReviewedForOutfit } from '../src/portraits/avatarManifest.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import type { AvatarResolution } from '../src/portraits/avatarScene.ts';
import { resolveAvatarPrototype, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { infantOutfitFrames } from '../src/portraits/infantOutfitFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (file: URL, size: readonly [number, number]) => Uint8Array;
};
const infants = [
  { id: 'infant-male', gender: 'man', rim: 1024, hem: 1179,
    hash: 'bbd910d0d035da7e42f2531fde3032d4977dfb7c7f899b601248011db198933a' },
  { id: 'infant-female', gender: 'woman', rim: 1014, hem: 1213,
    hash: 'b3a9dfeab62295bac4fd76d83042f3fe594977b4c2ca7eafd0220e03cf27b54a' },
] as const;
const hairs = ['Bald', 'Tousled', 'Crop', 'Sweep'] as const;
const base = { ...creationAppearance, outfit: 0, skin: 0, hairColor: 'Copper', eyeColor: 'Amber' } as const;
const workbench = new Set(webAvatarRuntimeFiles(avatarManifest, infants.map(({ id }) => id)));
const source = (path: string) => workbench.has(path) ? path : undefined;

function contains(points: readonly AvatarPoint[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j]!, [bx, by] = points[i]!;
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
  }
  return inside;
}

test('Infant outfit passes retain source charcoal pixels, meet the neck and preserve the original hem', () => {
  for (const { id, rim, hem, hash } of infants) {
    const fit = infantOutfitFrames[id][0];
    const template = avatarManifest.templates[id]!;
    const [width, height] = template.size;
    const [center, neck] = template.anchors.neck;
    const sourceUrl = new URL(fit.sourceFile, root);
    const original = readRgba(sourceUrl, template.size);
    assert.equal(createHash('sha256').update(readFileSync(sourceUrl)).digest('hex'), hash);
    assert.equal(fit.necklineY, rim);
    const head = readRgba(new URL(avatarManifest.layers[template.base]!.file, root), template.size);
    const fabric = new Uint8Array(width * height);
    const scene = resolveAvatarPrototype(id, { ...base, hair: 'Bald' }, source);
    assert.deepEqual(scene.issues, []);
    assert.deepEqual(scene.layers.find(({ slot }) => slot === 'head')?.clipShape, fit.neckAperture);
    assert.ok(fit.neckAperture.every(([x, y]) => x >= 0 && x <= width && y >= 0 && y <= rim));
    assert.ok(contains(fit.neckAperture, center + .5, rim - .5));
    assert.ok(!contains(fit.neckAperture, center + .5, rim + .5));
    const rimSkin = ((rim - 1) * width + center) * 4;
    assert.ok(head[rimSkin]! >= 170 && head[rimSkin + 1]! >= 110);
    const pigments = new Set(new Uint32Array(original.buffer));
    for (const { id: key, slot, frame: [x, y, w, h] } of fit.layers) {
      const asset = avatarManifest.layers[key]!;
      const raster = readRgba(new URL(asset.file, root), [w, h]);
      assert.deepEqual(asset.templates, [id]);
      assert.equal(asset.sourceFile, fit.sourceFile);
      assert.equal(asset.anchor, 'neck');
      assert.deepEqual(asset.pivot, [center - x, neck - y]);
      assert.deepEqual(scene.layers.find((layer) => layer.id === key)?.frame, { x, y, width: w, height: h });
      let solid = 0;
      for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
        const offset = (row * w + col) * 4;
        const alpha = raster[offset + 3]!;
        if (!alpha) continue;
        const cell = (y + row) * width + x + col;
        assert.equal(fabric[cell], 0, 'Body and collar coverage must be complementary.');
        assert.equal(Boolean(head[cell * 4 + 3]), slot === 'collar');
        const r = raster[offset]!, g = raster[offset + 1]!, b = raster[offset + 2]!;
        assert.ok(r < 115 && Math.abs(r - g) < 24 && Math.abs(r - b) < 32, 'Unexpected skin or colored contamination.');
        assert.ok(pigments.has((r | g << 8 | b << 16 | alpha << 24) >>> 0), 'Unexpected resampled color.');
        if (y + row >= fit.rows[2][1]) {
          for (let channel = 0; channel < 4; channel++) assert.equal(raster[offset + channel], original[cell * 4 + channel]);
        }
        if (alpha >= 128) solid++;
        fabric[cell] = alpha;
      }
      assert.ok(solid > 1000, key);
    }
    const first = template.anchors.chin[1] + 1;
    for (let x = center - 70; x <= center + 70; x++) {
      const join = Array.from({ length: neck + 30 - first }, (_, row) => first + row)
        .find((y) => fabric[y * width + x]! >= 128);
      assert.notEqual(join, undefined);
      assert.ok(head[((join! - 1) * width + x) * 4 + 3]! >= 128);
      for (let y = join!; y < hem - 5; y++) {
        const cell = y * width + x;
        if (fabric[cell]! < 128) {
          assert.ok(head[cell * 4 + 3]! >= 128 && contains(fit.neckAperture, x + .5, y + .5), `Gap at ${id}/${x},${y}`);
        }
      }
    }
    assert.ok(fabric[hem * width + center]! >= 128);
    assert.ok(fabric[(hem + 1) * width + center]! < 128);
    assert.equal(fabric[(height - 1) * width + center], 0);
  }
});

test('all eight Infant hair and outfit pairs retain all 1,152 complete shape combinations and saved Appearance', () => {
  let pairs = 0, combinations = 0;
  for (const { id, gender } of infants) {
    assert.deepEqual(Object.keys(avatarManifest.catalog[id]!.outfit!), ['0']);
    assert.deepEqual(fittedBasicOutfitLabels(id), ['Charcoal Crewneck', undefined, undefined, undefined, undefined]);
    for (const hair of hairs) {
      assert.equal(hairstyleReviewedForOutfit(id, '0', hair), true);
      assert.equal(hairstyleReviewedForOutfit(id, '1', hair), false);
      for (const eyes of appearanceOptions.eyes.values.filter((value) => value !== 'Sharp')) {
        for (const eyebrows of facialDetails.eyebrows.values) for (const nose of appearanceOptions.nose.values) {
          for (const mouth of appearanceOptions.mouth.values) {
            const appearance = { ...base, hair, eyes, eyebrows, nose, mouth, skin: 5, hairColor: 'Honey', eyeColor: 'Violet' } as const;
            const saved = structuredClone(appearance);
            const resolution: AvatarResolution<string> = resolvePlayableAvatar(appearance, 1, gender, source, avatarManifest, [id]);
            assert.equal(resolution.mode, 'png');
            assert.deepEqual(resolution.scene.layers.map(({ slot }) => slot), [
              ...(id === 'infant-female' && hair === 'Tousled' ? ['backHair'] : []),
              'outfit', 'head', 'collar', 'eyebrows', 'eyes', 'nose', 'mouth', ...(hair === 'Bald' ? [] : ['frontHair']),
            ]);
            assert.ok(resolution.scene.compatibility?.every(({ status }) => status === 'exact'));
            assert.deepEqual(appearance, saved);
            combinations++;
          }
        }
      }
      pairs++;
    }
  }
  assert.equal(pairs, 8);
  assert.equal(combinations, 1_152);
});

test('Infant garment mismatches and missing collar layers preserve strict whole-portrait fallback', () => {
  for (const { id, gender } of infants) {
    for (const [change, component] of [
      [{ wear: { outfit: 'leather-jacket' } }, 'outfit'], [{ hair: 'Bob' }, 'hair'], [{ eyes: 'Sharp' }, 'eyes'],
    ] as const) {
      const appearance = { ...base, ...change };
      const saved = structuredClone(appearance);
      const result: AvatarResolution<string> = resolvePlayableAvatar(appearance, 1, gender, source, avatarManifest, [id]);
      assert.equal(result.mode, 'procedural');
      assert.equal(result.preview?.compatibility?.find((decision) => decision.component === component)?.status, 'unresolved');
      assert.deepEqual(appearance, saved);
    }
    for (const outfit of [1, 2, 3, 4]) {
      const appearance = Object.freeze({ ...base, outfit });
      const result = resolvePlayableAvatar(appearance, 1, gender, source, avatarManifest, [id]);
      assert.equal(result.mode, 'png');
      const garment = result.scene.compatibility?.find(({ component }) => component === 'outfit');
      assert.deepEqual([garment?.status, garment?.requested, garment?.resolved], ['represented', String(outfit), '0']);
      assert.ok(result.scene.layers.some(({ slot }) => slot === 'collar'));
      assert.equal(appearance.outfit, outfit);
    }
    const catalog = avatarManifest.catalog[id]!;
    const invalid: AvatarManifest = { ...avatarManifest, catalog: { ...avatarManifest.catalog, [id]: {
      ...catalog, outfit: { 0: { outfit: catalog.outfit!['0']!.outfit } },
    } } };
    const removed = resolvePlayableAvatar(base, 1, gender, source, invalid, [id]);
    assert.equal(removed.mode, 'procedural');
    assert.match(removed.issues.join(' '), /No PNG mapping for outfit: 0/);
    assert.equal(removed.preview?.compatibility?.find(({ component }) => component === 'outfit')?.status, 'invalid-asset');
    assert.equal(resolvePlayableAvatar({ ...base, outfit: 4 }, 1, gender, source, invalid, [id]).mode, 'procedural');
    const missing = resolvePlayableAvatar(base, 1, gender, (path) => path.includes('/collar_infant_') ? undefined : source(path),
      avatarManifest, [id]);
    assert.equal(missing.mode, 'procedural');
    assert.match(missing.issues.join(' '), /Missing PNG:.*collar_infant/);
    assert.equal(missing.preview?.compatibility?.find(({ component }) => component === 'outfit')?.status, 'invalid-asset');
  }
});

test('all four new garment passes stay development-only in the manifest-backed runtime map', () => {
  assert.equal(workbench.size, 226);
  assert.equal([...workbench].filter((file) => /\/(outfit|collar)_infant_/.test(file)).length, 4);
  assert.deepEqual(webAvatarTemplateSupport, ['adult-male', 'adult-female', 'teen-male', 'teen-female']);
  for (const path of webAvatarRuntimeFiles()) assert.ok(!workbench.has(path), path);
  for (const { id, gender } of infants) for (const age of [0, 1, 2]) {
    const result: AvatarResolution<string> = resolvePlayableAvatar(base, age, gender, () => assert.fail('Gameplay requested Infant PNG.'),
      avatarManifest, webAvatarTemplateSupport);
    assert.equal(result.mode, 'procedural');
    assert.equal(result.templateId, id);
  }
});
