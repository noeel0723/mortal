import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { validAppearance } from '../src/engine/appearance.ts';
import { avatarManifest, completeFemaleAvatar, completeFemaleFace, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarBackgrounds } from '../src/portraits/avatarPalettes.ts';
import { composeAvatar, playableAvatar, resolveAvatarAppearance } from '../src/portraits/avatarScene.ts';
import type { AvatarLayer } from '../src/portraits/avatarScene.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';

const disk = (path: string) => new URL(`../assets/avatars/${path}`, import.meta.url);
const source = (path: string) => existsSync(disk(path)) ? path : undefined;
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (path: URL, size: [number, number]) => Uint8Array;
};
const read = ({ source, frame }: AvatarLayer<string>) => readRgba(disk(source), [frame.width, frame.height]);
const pixelAt = (layer: AvatarLayer<string>, pixels: Uint8Array, x: number, y: number) => {
  const { frame } = layer;
  if (x < frame.x || y < frame.y || x >= frame.x + frame.width || y >= frame.y + frame.height) return [0, 0, 0, 0];
  const index = ((y - frame.y) * frame.width + x - frame.x) * 4;
  return [...pixels.subarray(index, index + 4)];
};

test('female face and avatar presets register the seven supplied sources and anatomically aligned layer groups', () => {
  const face = composeAvatar('adult-female', completeFemaleFace, source);
  assert.deepEqual(face.layers.map(({ slot }) => slot), ['head', 'eyebrows', 'eyes', 'nose', 'mouth']);
  const scene = composeAvatar('adult-female', completeFemaleAvatar, source);
  assert.deepEqual(scene.issues, []);
  assert.deepEqual(scene.layers.map(({ slot }) => slot), ['backHair', 'outfit', 'head', 'collar', 'eyebrows', 'eyes', 'nose', 'mouth', 'frontHair']);
  const supplied = scene.layers.flatMap(({ id }) => {
    const asset = avatarManifest.layers[id]!;
    assert.deepEqual(asset.templates, ['adult-female']);
    return asset.sourceFile ? [asset.sourceFile] : [];
  });
  assert.equal(new Set(supplied).size, 7);
  for (const path of new Set(supplied)) assert.equal(readRgba(disk(path), [1254, 1254]).length, 1254 * 1254 * 4);
  const eyes = scene.layers.find(({ slot }) => slot === 'eyes')!;
  const hair = scene.layers.find(({ slot }) => slot === 'frontHair')!;
  const iris = read(eyes);
  const front = read(hair);
  const { leftEye, rightEye } = scene.template.anchors;
  assert.deepEqual([leftEye, rightEye], [[500, 615], [754, 615]]);
  assert.equal(rightEye[0] - leftEye[0], 254);
  assert.deepEqual([scene.template.anchors.leftBrow, scene.template.anchors.rightBrow], [[497, 526], [758, 526]]);
  for (const [x, y] of [leftEye, rightEye]) {
    assert.deepEqual(pixelAt(eyes, iris, x, y), [8, 6, 6, 255]);
    assert.equal(pixelAt(hair, front, x, y)[3], 0);
  }
  const halves = [[403, 562], [692, 851]] as const;
  for (const [first, last] of halves) {
    let opaque = 0;
    for (let y = 573; y < 673; y++) for (let x = first; x <= last; x++) {
      if (pixelAt(eyes, iris, x, y)[3]) opaque++;
    }
    assert.equal(opaque, 13886);
  }
  assert.deepEqual(eyes.frame, { x: 403, y: 573, width: 449, height: 100 });
  const bob = resolveAvatarAppearance('adult-female', femaleAvatarDefaults, source);
  assert.ok(validAppearance(femaleAvatarDefaults));
  assert.deepEqual(bob.layers, scene.layers);
  const bald = resolveAvatarAppearance('adult-female', { ...femaleAvatarDefaults, hair: 'Bald' }, source);
  assert.deepEqual(bald.issues, []);
  assert.deepEqual(bald.layers, scene.layers.filter(({ slot }) => slot !== 'backHair' && slot !== 'frontHair'));
});

test('female Formal Suit collar covers the neck with disjoint garment passes and the original shoulder width', () => {
  const scene = composeAvatar('adult-female', completeFemaleAvatar, source);
  const body = scene.layers.find(({ slot }) => slot === 'outfit')!;
  const collar = scene.layers.find(({ slot }) => slot === 'collar')!;
  const head = scene.layers.find(({ slot }) => slot === 'head')!;
  assert.deepEqual(body.frame, collar.frame);
  assert.equal(body.frame.width, 857);
  assert.equal(body.frame.y + body.frame.height, 1254);
  const bodyPixels = read(body), collarPixels = read(collar), headPixels = read(head);
  for (let index = 3; index < bodyPixels.length; index += 4) assert.equal(bodyPixels[index]! * collarPixels[index]!, 0);
  for (const x of [517, 736]) {
    assert.ok(pixelAt(head, headPixels, x, 952)[3]! > 0);
    assert.equal(pixelAt(collar, collarPixels, x, 952)[3], 255);
  }
  assert.equal(pixelAt(collar, collarPixels, 627, 995)[3], 0);
  assert.equal(pixelAt(collar, collarPixels, 627, 1025)[3], 255);
});

test('all six female palettes resolve independently while recoloring only the female iris pigments', () => {
  const hairColors = ['Copper', 'Ink', 'Chestnut', 'Honey', 'Ash', 'Plum'] as const;
  const eyes = ['Amber', 'Brown', 'Blue', 'Green', 'Gray', 'Violet'] as const;
  const scene = resolveAvatarAppearance('adult-female', femaleAvatarDefaults, source);
  const originalEyes = scene.layers.find(({ slot }) => slot === 'eyes')!;
  const original = read(originalEyes);
  const protectedColors = [0x080606, 0x100c12, 0xfaf3e3, 0xbaa6a1, 0xad9794];
  for (const [i, hairColor] of hairColors.entries()) {
    const colored = resolveAvatarAppearance('adult-female',
      { ...femaleAvatarDefaults, hairColor, eyeColor: eyes[i]!, skin: i, background: i }, source);
    assert.deepEqual(colored.issues, []);
    assert.equal(colored.background, `#${avatarBackgrounds[i]!.toString(16)}`);
    for (const layer of colored.layers) {
      const base = scene.layers.find(({ slot }) => slot === layer.slot)!;
      assert.deepEqual(layer.frame, base.frame);
      if (i === 0 || layer.slot === 'outfit' || layer.slot === 'collar') assert.equal(layer.source, base.source);
      else assert.notEqual(layer.source, base.source);
    }
    if (!i) continue;
    const layer = colored.layers.find(({ slot }) => slot === 'eyes')!;
    const variant = read(layer);
    let leftChanges = 0, rightChanges = 0;
    let amberBandChanges = 0;
    for (let p = 0; p < original.length; p += 4) {
      const color = original[p]! << 16 | original[p + 1]! << 8 | original[p + 2]!;
      assert.equal(variant[p + 3], original[p + 3]);
      if (variant[p] === original[p] && variant[p + 1] === original[p + 1] && variant[p + 2] === original[p + 2]) continue;
      assert.ok(!protectedColors.includes(color));
      if (color === 0xfbe1a0) amberBandChanges++;
      const x = p / 4 % layer.frame.width + layer.frame.x;
      const y = Math.floor(p / 4 / layer.frame.width) + layer.frame.y;
      assert.ok(y >= 584 && y <= 673);
      if (x < 627) { assert.ok(x >= 448 && x <= 543); leftChanges++; }
      else { assert.ok(x >= 712 && x <= 807); rightChanges++; }
    }
    assert.ok(leftChanges > 1800 && rightChanges > 1800);
    assert.ok(amberBandChanges > 0);
  }
});

test('female workbench rejects unsupported male parts and ordinary gameplay keeps the activation guard', () => {
  for (const change of [{ hair: 'Curtains' }, { eyes: 'Sharp' }, { outfit: 1 }, { beard: 'Goatee' }] as const) {
    const scene = resolveAvatarAppearance('adult-female', { ...femaleAvatarDefaults, ...change }, source);
    assert.equal(scene.issues.length, 1);
    assert.match(scene.issues[0]!, /No PNG mapping/);
    assert.ok(scene.layers.every(({ id }) => avatarManifest.layers[id]!.templates.includes('adult-female')));
  }
  const incomplete = resolveAvatarAppearance('adult-female', femaleAvatarDefaults, (file) => file.includes('bob_back') ? undefined : source(file));
  assert.match(incomplete.issues[0]!, /Missing PNG.*bob_back/);
  assert.equal(playableAvatar(femaleAvatarDefaults, 26, 'woman', () => assert.fail('Female gameplay attempted a PNG load.')), undefined);
  assert.match(portraitSrc(femaleAvatarDefaults, 26, 'woman'), /^data:image\/png/);
  assert.equal(playableAvatar(maleAvatarDefaults, 26, 'man', source)?.template, avatarManifest.templates['adult-male']);
});
