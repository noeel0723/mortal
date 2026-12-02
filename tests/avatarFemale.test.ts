import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { adultFemalePackStyles, styleItems } from '../src/data/personalStyle.ts';
import { appearanceOptions, validAppearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { applyStyle, styleQuote } from '../src/engine/personalStyle.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, completeFemaleAvatar, completeFemaleFace, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarBackgrounds } from '../src/portraits/avatarPalettes.ts';
import { femaleCatalogFrames } from '../src/portraits/femaleCatalogFrames.ts';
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
    const shared = ['head', 'eyes', 'eyebrows', 'nose', 'mouth', 'backHair', 'frontHair'].includes(asset.slot);
    assert.deepEqual(asset.templates, shared ? ['adult-female', 'mature-female'] : ['adult-female']);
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

test('female resolution rejects unsupported male parts and shared callers preserve the opt-in boundary', () => {
  for (const change of [{ hair: 'Curtains' }, { wear: { outfit: 'ferrari-jacket' } }, { beard: 'Goatee' }, { accessories: { hat: 'Bucket Hat', glasses: 'None' } }] as const) {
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

test('all supplied and reused female components have their own supported layer mappings', () => {
  const catalog = avatarManifest.catalog['adult-female']!;
  const ids = new Set(Object.values(catalog).flatMap((group) => Object.values(group).flatMap(Object.values)));
  const frames = Object.entries(femaleCatalogFrames);
  assert.equal(frames.filter(([, asset]) => asset.sourceFile.includes('_female_')).length, 34);
  assert.equal(frames.filter(([, asset]) => asset.sourceFile.includes('_male_')).length, 28);
  for (const [id, { sourceFile }] of frames) {
    assert.ok(ids.has(id), id);
    const asset = avatarManifest.layers[id]!;
    const shared = ['eyes', 'eyebrows', 'nose', 'mouth', 'backHair', 'frontHair'].includes(asset.slot);
    assert.deepEqual(asset.templates, shared ? ['adult-female', 'mature-female'] : ['adult-female']);
    assert.equal(asset.sourceFile, sourceFile);
    assert.ok(existsSync(disk(sourceFile)) && existsSync(disk(asset.file)), id);
  }
  for (const [index, hairColor] of appearanceOptions.hairColor.values.entries()) {
    for (const hair of ['Bob', 'Ponytail', 'Bun', ...adultFemalePackStyles, 'Bald'] as const) {
      const scene = resolveAvatarAppearance('adult-female', { ...femaleAvatarDefaults, hair, hairColor, skin: index, background: index,
        eyeColor: appearanceOptions.eyeColor.values[index]!, eyes: 'Sharp', eyebrows: 'Arched', nose: 'Wide', mouth: 'Full', freckles: 'Freckles' }, source);
      assert.deepEqual(scene.issues, []);
      assert.equal(scene.layers.filter(({ slot }) => slot === 'frontHair' || slot === 'backHair').length, hair === 'Bald' ? 0 : 2);
    }
  }
});

test('new female eye shapes retain both pupil centers, catchlights and alpha across all iris palettes', () => {
  const pupil = [8, 6, 6, 255];
  const authoredIris = new Set([0x3e200f, 0x965120, 0xa3632c, 0x75401d, 0xc17c33, 0xe0a24d, 0xf8d68d, 0xedb967, 0xfbe1a0]);
  for (const eyes of ['Sharp', 'Round', 'Soft'] as const) {
    const eye = (eyeColor: typeof appearanceOptions.eyeColor.values[number]) => resolveAvatarAppearance('adult-female',
      { ...femaleAvatarDefaults, eyes, eyeColor }, source).layers.find(({ slot }) => slot === 'eyes')!;
    const layer = eye('Amber');
    const pixels = read(layer);
    for (const x of [500, 754]) assert.deepEqual(pixelAt(layer, pixels, x, 615), pupil);
    for (const color of appearanceOptions.eyeColor.values.filter((value) => value !== 'Amber')) {
      const variant = read(eye(color));
      let changed = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        assert.equal(variant[i + 3], pixels[i + 3]);
        if (pixels[i] === variant[i] && pixels[i + 1] === variant[i + 1] && pixels[i + 2] === variant[i + 2]) continue;
        assert.ok(authoredIris.has(pixels[i]! << 16 | pixels[i + 1]! << 8 | pixels[i + 2]!));
        changed++;
      }
      assert.ok(changed > 1800, `${eyes} ${color}`);
    }
  }
});

test('female hair recolors a contrasting long-hair region and preserves the fixed ponytail tie', () => {
  const rear = (hair: 'Ponytail' | 'Two-Tone Long Layers', hairColor: typeof appearanceOptions.hairColor.values[number]) =>
    resolveAvatarAppearance('adult-female', { ...femaleAvatarDefaults, hair, hairColor }, source).layers.find(({ slot }) => slot === 'backHair')!;
  const tie = read(rear('Ponytail', 'Copper'));
  const tiePixels = Array.from({ length: tie.length / 4 }, (_, i) => i * 4).filter((i) =>
    (tie[i]! << 16 | tie[i + 1]! << 8 | tie[i + 2]!) === 0x29242e && tie[i + 3]);
  assert.ok(tiePixels.length > 2000);
  const copper = read(rear('Two-Tone Long Layers', 'Copper'));
  const accent = copper.findIndex((r, i) => i % 4 === 0 && r === 0x92 && copper[i + 1] === 0x56 && copper[i + 2] === 0x59);
  assert.ok(accent >= 0);
  for (const color of appearanceOptions.hairColor.values) {
    const changed = read(rear('Ponytail', color));
    for (const i of tiePixels) assert.deepEqual(changed.subarray(i, i + 4), tie.subarray(i, i + 4));
    const long = read(rear('Two-Tone Long Layers', color));
    if (color !== 'Copper') assert.notDeepEqual(long.subarray(accent, accent + 3), copper.subarray(accent, accent + 3));
  }
});

test('female headwear, clear lenses, and skin overlays retain their independent scene behavior', () => {
  const appearance = { ...femaleAvatarDefaults, hair: 'Ponytail' as const };
  const scene = (change: Partial<typeof femaleAvatarDefaults>) => resolveAvatarAppearance('adult-female', { ...appearance, ...change }, source);
  for (const hat of ['french-beret', 'ribbon-headband', 'ribbon-bow'] as const) {
    const withHat = scene({ wear: { hat, glasses: 'oval-gold-frames', neck: 'heart-pendant' } });
    assert.deepEqual(withHat.issues, []);
    assert.equal(!!withHat.layers.find(({ slot }) => slot === 'frontHair')?.clips, hat === 'french-beret');
    const layers = withHat.layers.map(({ slot }) => slot);
    assert.ok(layers.indexOf('neckAccessory') < layers.indexOf('collar'));
    assert.ok(layers.indexOf('backHair') < layers.indexOf('head'));
    assert.match(withHat.layers.find(({ slot }) => slot === 'neckAccessory')!.source, /_tucked\.png$/);
  }
  for (const glasses of ['oval-gold-frames', 'rose-clear-frames'] as const) {
    const layer = scene({ wear: { glasses } }).layers.find(({ slot }) => slot === 'glasses')!;
    const pixels = read(layer);
    for (const x of [500, 754]) assert.equal(pixelAt(layer, pixels, x, 615)[3], 0);
    for (const eyes of appearanceOptions.eyes.values) for (const nose of appearanceOptions.nose.values) {
      const fitted = scene({ eyes, nose, wear: { glasses } });
      assert.deepEqual(fitted.issues, []);
      assert.deepEqual(fitted.layers.find(({ slot }) => slot === 'glasses')?.frame, layer.frame);
    }
  }
  const plain = scene({ freckles: 'Freckles' }).layers;
  const withMakeup = scene({ freckles: 'Freckles', makeup: true }).layers;
  const blush = withMakeup.find(({ slot }) => slot === 'makeup')!;
  assert.deepEqual(withMakeup.filter(({ slot }) => slot !== 'makeup'), plain);
  assert.ok(read(blush).every((value, i) => i % 4 !== 3 || value <= 27));
});

test('all nine accessory IDs observe wardrobe ownership and survive decoding with the female preview guard', () => {
  const items = ['french-beret', 'ribbon-headband', 'ribbon-bow', 'oval-gold-frames', 'rose-clear-frames',
    'pearl-stud-earrings', 'silver-star-earrings', 'heart-pendant', 'velvet-choker'] as const;
  let life = createLife(16);
  life.character.age = 24;
  life.character.gender = 'woman';
  life.character.appearance = { ...femaleAvatarDefaults, hair: 'Butterfly Bob' };
  life.year += 24;
  life.world = newWorld(life.seed, life.year, true);
  postTransaction(life, 'Test savings', 50000, 'other');
  let expectedBalance = life.character.bank;
  for (const item of items) {
    const slot = styleItems[item].slot;
    const purchase = { type: 'personal-style', change: 'buy', item } as const;
    const wear = { type: 'personal-style', change: 'wear', slot, item } as const;
    assert.match(applyStyle(life, wear) ?? '', /owned item/);
    const { fee } = styleQuote(life, purchase);
    expectedBalance -= fee;
    assert.equal(applyStyle(life, purchase), null);
    assert.equal(applyStyle(life, wear), null);
    life = decodeLife(JSON.stringify(life));
    assert.equal(life.character.appearance.hair, 'Butterfly Bob');
    assert.equal(life.character.appearance.wear?.[slot], item);
    assert.equal(life.personalCare?.style?.owned?.[item]?.paid, fee);
    assert.deepEqual(resolveAvatarAppearance('adult-female', life.character.appearance, source).issues, []);
    assert.equal(playableAvatar(life.character.appearance, 24, 'woman', source), undefined);
    assert.match(portraitSrc(life.character.appearance, 24, 'woman'), /^data:image\/png/);
    assert.equal(applyStyle(life, { type: 'personal-style', change: 'wear', slot }), null);
  }
  assert.equal(life.character.bank, expectedBalance);
});
