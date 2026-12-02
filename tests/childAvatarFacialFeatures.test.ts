import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { appearanceOptions, creationAppearance, facialDetails } from '../src/engine/appearance.ts';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { composeAvatar, resolveAvatarFace, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { childFacialAnchors, childFacialFrames } from '../src/portraits/childFacialFrames.ts';
import { teenFacialAnchors, teenFacialFrames } from '../src/portraits/teenFacialFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const sexes = ['male', 'female'] as const;
type ChildFrames = typeof childFacialFrames;
type ChildFrame = ChildFrames['male'][keyof ChildFrames['male']] | ChildFrames['female'][keyof ChildFrames['female']];
const framesFor = (sex: typeof sexes[number]) => Object.entries(childFacialFrames[sex]) as [string, ChildFrame][];
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (url: URL, size: readonly [number, number]) => Uint8Array;
};
const approved = new Set(webAvatarRuntimeFiles());
const workbench = new Set(sexes.flatMap((sex) => webAvatarRuntimeFiles(avatarManifest, [`child-${sex}`]))
  .filter((file) => /_child_/.test(file) && !/\/(hair|outfit|collar)_child_/.test(file)));
const source = (file: string) => workbench.has(file) ? file : undefined;

test('all four original PNGs decode and Child bases preserve the approved geometry and visible pixels', () => {
  for (const sex of sexes) {
    const baseName = `${sex}_child_base.png`;
    for (const filename of [baseName, `${sex}_child_reference.png`]) {
      const file = new URL(`references/${filename}`, root);
      const bytes = readFileSync(file);
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      const raster = readRgba(file, [1254, 1254]);
      assert.ok(raster.some((value, i) => i % 4 === 3 && value >= 128));
      assert.ok(raster.some((value, i) => i % 4 === 3 && value === 0));
    }
    const raw = readRgba(new URL(`references/${baseName}`, root), [1254, 1254]);
    const fitted = readRgba(new URL(`layers/aligned/${baseName}`, root), [1254, 1254]);
    assert.deepEqual(fitted, raw);
    const child = childFacialAnchors[sex];
    const teen = teenFacialAnchors[sex];
    assert.deepEqual(avatarManifest.templates[`child-${sex}`]!.anchors, child);
    for (const key of ['crown', 'leftEye', 'rightEye', 'nose', 'mouth', 'chin', 'neck'] as const) {
      assert.notDeepEqual(child[key], teen[key]);
    }
    const expectedSpacing = sex === 'male' ? 191 : 199;
    assert.equal(child.rightEye[0] - child.leftEye[0], expectedSpacing);
  }
});

test('every fitted Child frame falls on its base and follows the cleaned Teen dependency', () => {
  for (const sex of sexes) {
    const id = `child-${sex}` as const;
    const head = readRgba(new URL(`layers/aligned/${sex}_child_base.png`, root), [1254, 1254]);
    const eyes: number[] = [], brows: number[] = [];
    let fitted = 0;
    for (const [key, data] of framesFor(sex)) {
      const layer = avatarManifest.layers[key]!;
      const [x, y, w, h] = data.frame;
      const point = childFacialAnchors[sex][data.anchor];
      assert.deepEqual(layer.pivot, [point[0] - x, point[1] - y]);
      assert.deepEqual(layer.size, [w, h]);
      assert.deepEqual(layer.templates, [id]);
      assert.equal(layer.sourceFile, data.source);
      if (!('fittedFrom' in data)) continue;
      const teenId = data.fittedFrom.split('/').at(-1)!.replace(/\.png$/, '');
      const teen = teenFacialFrames[sex] as Record<string, { source: string }>;
      assert.equal(data.source, teen[teenId]?.source);
      assert.deepEqual(composeAvatar(id, { [data.slot]: key }, source).layers.find(({ slot }) => slot === data.slot)?.frame,
        { x, y, width: w, height: h });
      const raster = readRgba(new URL(layer.file, root), [w, h]);
      let pixels = 0;
      for (let i = 3; i < raster.length; i += 4) {
        if (!raster[i]) continue;
        const point = (i - 3) / 4;
        assert.ok(head[((y + Math.floor(point / w)) * 1254 + x + point % w) * 4 + 3]! >= 128);
        pixels++;
      }
      assert.ok(pixels > 100);
      if (data.slot === 'eyes') eyes.push(y);
      if (data.slot === 'eyebrows') brows.push(y + h - 1);
      fitted++;
    }
    assert.equal(fitted, 15);
    assert.ok(Math.min(...eyes) - Math.max(...brows) >= 12);
  }
});

test('Child faces resolve all 384 combinations and preserve exact production eligibility', () => {
  let combinations = 0;
  for (const sex of sexes) {
    const id = `child-${sex}` as const;
    for (const eyes of appearanceOptions.eyes.values) for (const eyebrows of facialDetails.eyebrows.values) {
      for (const nose of appearanceOptions.nose.values) for (const mouth of appearanceOptions.mouth.values) {
        const appearance = { ...creationAppearance, eyes, eyebrows, nose, mouth, skin: 5, eyeColor: 'Violet', hairColor: 'Honey', background: 5 } as const;
        const face = resolveAvatarFace(id, appearance, source);
        assert.deepEqual(face.issues, []);
        assert.deepEqual(face.layers.map(({ slot }) => slot), ['head', 'eyebrows', 'eyes', 'nose', 'mouth']);
        assert.ok(face.compatibility?.every(({ status }) => status === 'exact'));
        combinations++;
      }
    }
    const gender = sex === 'male' ? 'man' : 'woman';
    const game = resolvePlayableAvatar(creationAppearance, 7, gender, () => assert.fail('Child PNG requested in gameplay.'),
      avatarManifest, webAvatarTemplateSupport);
    assert.equal(game.mode, 'procedural');
    assert.equal(game.templateId, id);
    const wrong = sex === 'male' ? 'female' : 'male';
    const invalid = composeAvatar(id, { eyes: `eyes_child_${wrong}_almond_amber` }, source);
    assert.match(invalid.issues.join(' '), /incompatible/);
    const missing = resolveAvatarFace(id, creationAppearance, (file) => file.includes('eyes_child_') ? undefined : source(file));
    assert.match(missing.issues.join(), /Missing PNG:.*eyes_child/);
    assert.equal(missing.compatibility?.find(({ component }) => component === 'eyes')?.status, 'invalid-asset');
    const partial = { ...avatarManifest, catalog: { ...avatarManifest.catalog, [id]: { ...avatarManifest.catalog[id], eyes: {} } } };
    assert.equal(resolveAvatarFace(id, creationAppearance, source, partial).compatibility?.find(({ component }) =>
      component === 'eyes')?.status, 'unresolved');
  }
  assert.equal(combinations, 384);
  assert.equal(workbench.size, 192);
  assert.deepEqual(webAvatarTemplateSupport, ['adult-male', 'adult-female', 'teen-male', 'teen-female']);
  for (const path of workbench) assert.equal(approved.has(path), false, path);
});

test('all 160 Child palette derivatives preserve alpha and recolor only measured iris pigment in eyes', () => {
  let variants = 0;
  for (const sex of sexes) for (const [id, data] of framesFor(sex)) {
    const { file, size: [w, h], palette } = avatarManifest.layers[id]!;
    const original = readRgba(new URL(file, root), [w, h]);
    assert.equal(palette?.variants.length, 5);
    for (const variant of palette!.variants) {
      const png = readRgba(new URL(avatarVariantFile(file, palette!.family, variant), root), [w, h]);
      let changed = 0;
      for (let i = 0; i < original.length; i += 4) {
        if (original[i + 3] !== png[i + 3]) assert.fail('Changed alpha in ' + id);
        if (original[i] === png[i] && original[i + 1] === png[i + 1] && original[i + 2] === png[i + 2]) continue;
        changed++;
        if (!('iris' in data)) continue;
        const x = i / 4 % w, y = Math.floor(i / 4 / w);
        const [r, g, b] = original.subarray(i, i + 3);
        assert.ok(r! >= 76 && r! - g! >= 15 && g! - b! >= 12 && r! - b! >= 41);
        assert.ok(data.iris.some(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom));
      }
      assert.ok(changed > 100, id);
      variants++;
    }
  }
  assert.equal(variants, 160);
});
