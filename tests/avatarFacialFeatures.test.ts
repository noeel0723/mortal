import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { facialHairOptions } from '../src/data/personalStyle.ts';
import { appearanceOptions, facialDetails } from '../src/engine/appearance.ts';
import type { Appearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { npcRandom } from '../src/engine/npcs.ts';
import { consultSurgery, cosmeticPreview, cosmeticQuote, findProcedure, finishSurgery, performSurgery, surgeons } from '../src/engine/plasticSurgery.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarSlot } from '../src/portraits/avatarManifest.ts';
import { avatarSkinTones } from '../src/portraits/avatarPalettes.ts';
import { playableAvatar } from '../src/portraits/avatarScene.ts';
import type { AvatarLayer } from '../src/portraits/avatarScene.ts';
import { maleFacialFrames } from '../src/portraits/maleFacialFrames.ts';

const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (file: URL, size: [number, number]) => Uint8Array;
};
const disk = (file: string) => new URL(`../assets/avatars/${file}`, import.meta.url);
const sourceFor = (file: string) => existsSync(disk(file)) ? file : undefined;
const draw = (changes: Partial<Appearance> = {}) => {
  const scene = playableAvatar({ ...maleAvatarDefaults, ...changes }, 24, 'man', sourceFor);
  assert.ok(scene, JSON.stringify(changes));
  return scene.layers;
};
const selected = (layers: ReturnType<typeof draw>, slot: AvatarSlot) => {
  const layer = layers.find((item) => item.slot === slot);
  assert.ok(layer, slot);
  return layer;
};
const rgba = ({ source, frame }: AvatarLayer<string>) => readRgba(disk(source), [frame.width, frame.height]);

test('all facial IDs resolve independently and the existing choices are reused', () => {
  const baseline = draw();
  const choices = {
    eyes: appearanceOptions.eyes.values, eyebrows: facialDetails.eyebrows.values,
    nose: appearanceOptions.nose.values, mouth: appearanceOptions.mouth.values,
    freckles: facialDetails.freckles.values, facialHair: facialHairOptions,
  };
  for (const [slot, values] of Object.entries(choices)) {
    for (const value of values) {
      const key = slot === 'facialHair' ? 'beard' : slot;
      const appearance = { ...maleAvatarDefaults, [key]: value };
      const layers = draw(appearance);
      assert.deepEqual(layers.filter((layer) => layer.slot !== slot), baseline.filter((layer) => layer.slot !== slot));
      if (value === 'None' || value === 'Clean Shaven') assert.ok(!layers.some((layer) => layer.slot === slot));
      else selected(layers, slot as AvatarSlot);
    }
  }
  assert.equal(Object.keys(maleFacialFrames).length, 17);
  for (const [id, [x, y, width, height]] of Object.entries(maleFacialFrames)) {
    const asset = avatarManifest.layers[id]!;
    const shared = ['eyes', 'eyebrows', 'nose', 'mouth'].includes(asset.slot);
    assert.deepEqual(asset.templates, shared ? ['adult-male', 'mature-male'] : ['adult-male']);
    assert.deepEqual(asset.size, [width, height]);
    assert.ok(asset.sourceFile && sourceFor(asset.sourceFile));
    const [ax, ay] = avatarManifest.templates['adult-male']!.anchors[asset.anchor];
    assert.deepEqual([ax - asset.pivot[0], ay - asset.pivot[1]], [x, y]);
    assert.ok(sourceFor(asset.file));
  }
});

test('all six eye, brow, beard and skin palette values resolve through the same aligned frames', () => {
  for (const eyes of ['Round', 'Soft'] as const) {
    const variations = appearanceOptions.eyeColor.values.map((eyeColor) => selected(draw({ eyes, eyeColor }), 'eyes'));
    assert.equal(new Set(variations.map(({ source }) => source)).size, 6);
    assert.ok(variations.every(({ frame }) => JSON.stringify(frame) === JSON.stringify(variations[0]!.frame)));
  }
  for (const eyebrows of ['Arched', 'Straight'] as const) for (const beard of facialHairOptions.slice(1)) {
    const pairs = appearanceOptions.hairColor.values.map((hairColor) => {
      const layers = draw({ eyebrows, beard, hairColor });
      return [selected(layers, 'eyebrows').source, selected(layers, 'facialHair').source];
    });
    assert.equal(new Set(pairs.map(([value]) => value)).size, 6);
    assert.equal(new Set(pairs.map(([, value]) => value)).size, 6);
  }
  for (const nose of appearanceOptions.nose.values) for (const mouth of appearanceOptions.mouth.values) {
    const layers = avatarSkinTones.map((skin) => draw({ nose, mouth, skin, freckles: 'Freckles' }));
    for (const slot of ['nose', 'mouth', 'freckles'] as const) assert.equal(new Set(layers.map((entry) => selected(entry, slot).source)).size, 6);
  }
});

test('new eye palette files preserve pupil, sclera, catchlight, outer outline and alpha', () => {
  for (const eyes of ['Round', 'Soft'] as const) {
    const original = selected(draw({ eyes }), 'eyes');
    const pixels = rgba(original);
    const { x, y, width } = original.frame;
    for (const eyeColor of appearanceOptions.eyeColor.values.filter((value) => value !== 'Amber')) {
      const colored = rgba(selected(draw({ eyes, eyeColor }), 'eyes'));
      const changed = [0, 0];
      let protectedPixels = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        assert.equal(colored[i + 3], pixels[i + 3]);
        if (!pixels[i + 3]) continue;
        const cx = x + (i / 4) % width;
        const cy = y + Math.floor(i / 4 / width);
        const side = cx < 626 ? 0 : 1;
        const withinIris = Math.abs(cx - [526, 737][side]!) <= (eyes === 'Round' ? 35 : 29) &&
          cy >= (eyes === 'Round' ? 589 : 598) && cy <= (eyes === 'Round' ? 660 : 648);
        const [r, g, b] = pixels.subarray(i, i + 3) as unknown as [number, number, number];
        const dark = r < 84;
        const neutral = Math.max(r, g, b) - Math.min(r, g, b) < 30;
        const differs = r !== colored[i] || g !== colored[i + 1] || b !== colored[i + 2];
        if (!withinIris || dark || neutral) {
          assert.equal(differs, false, `${eyes} and ${eyeColor} at ${cx},${cy}`);
          protectedPixels++;
        }
        if (differs) changed[side]!++;
      }
      assert.ok(protectedPixels > 2000);
      assert.ok(changed.every((value) => value > 1000));
    }
  }
});

test('freckles preserve sparse alpha and facial hair leaves all mouth silhouettes clear', () => {
  const specks = avatarSkinTones.map((skin) => rgba(selected(draw({ skin, freckles: 'Freckles' }), 'freckles')));
  const light = specks[0]!;
  const dark = specks.at(-1)!;
  assert.ok(light.some((value, index) => index % 4 === 3 && value > 40 && value < 255));
  assert.ok(light.some((value, index) => index % 4 !== 3 && value > dark[index]!));
  for (const tone of specks) for (let i = 3; i < light.length; i += 4) assert.equal(tone[i], light[i]);

  for (const beard of facialHairOptions.slice(1)) for (const mouth of appearanceOptions.mouth.values) {
    const layers = draw({ beard, mouth, eyes: 'Round', hair: 'Mullet', outfit: 1 });
    const hair = selected(layers, 'facialHair');
    const lip = selected(layers, 'mouth');
    const h = rgba(hair), l = rgba(lip);
    for (let y = 0; y < lip.frame.height; y++) for (let x = 0; x < lip.frame.width; x++) {
      if (l[(y * lip.frame.width + x) * 4 + 3]! < 18) continue;
      const hx = lip.frame.x + x - hair.frame.x, hy = lip.frame.y + y - hair.frame.y;
      if (hx < 0 || hy < 0 || hx >= hair.frame.width || hy >= hair.frame.height) continue;
      assert.equal(h[(hy * hair.frame.width + hx) * 4 + 3], 0, `${beard} and ${mouth}`);
    }
  }
  const lighter = rgba(selected(draw({ beard: 'Light Stubble' }), 'facialHair'));
  const heavier = rgba(selected(draw({ beard: 'Heavy Stubble' }), 'facialHair'));
  const count = (pixels: Uint8Array) => pixels.filter((a, i) => i % 4 === 3 && a > 0).length;
  assert.ok(count(lighter) > 1300 && count(heavier) > 2 * count(lighter));
});

test('facial layers respect template compatibility, missing assets and existing save fields', () => {
  const life = createLife(16);
  const appearance = { ...maleAvatarDefaults, eyes: 'Soft', eyebrows: 'Straight', nose: 'Wide', mouth: 'Small',
    freckles: 'Freckles', beard: 'Goatee', skin: 4, hairColor: 'Ash', eyeColor: 'Violet' } as const;
  life.character.appearance = appearance;
  assert.deepEqual(decodeLife(JSON.stringify(life)).character.appearance, appearance);
  for (const file of ['eyes_male_soft_amber.eye-violet', 'freckles_male_natural.skin-4', 'facial_hair_male_goatee.hair-ash']) {
    assert.equal(playableAvatar(appearance, 25, 'man', (path) => path.includes(file) ? undefined : sourceFor(path)), undefined);
  }
  assert.equal(playableAvatar(appearance, 25, 'woman', sourceFor), undefined);
  assert.equal(playableAvatar(appearance, 10, 'man', sourceFor), undefined);
});

test('Nose Reshaping previews and completed outcomes switch only the selected nose layer', () => {
  const life = createLife(16);
  life.character.age = 24;
  life.character.attributes.health = 95;
  life.year += 24;
  life.world = newWorld(life.seed, life.year, true);
  life.character.gender = 'man';
  life.character.appearance = { ...maleAvatarDefaults, eyes: 'Soft', mouth: 'Full', beard: 'Mustache', skin: 2 };
  postTransaction(life, 'Test savings', 50000, 'other');
  const procedure = findProcedure('nose')!;
  const surgeon = surgeons[1];
  const quote = cosmeticQuote(life, procedure, surgeon);
  const outcome = (seed: number) => npcRandom({ ...life, seed }, 'cosmetic:nose', life.year).integer(0, 99);
  while (outcome(life.seed) < quote.complication || outcome(life.seed) >= quote.complication + quote.satisfactory) life.seed++;
  const before = draw(life.character.appearance);
  const preview = draw(cosmeticPreview(life.character.appearance, procedure, 'Wide'));
  assert.match(selected(preview, 'nose').source, /nose_male_wide\.skin-2/);
  assert.deepEqual(preview.filter(({ slot }) => slot !== 'nose'), before.filter(({ slot }) => slot !== 'nose'));
  assert.equal(consultSurgery(life, 'nose', surgeon.id, 'Wide'), null);
  assert.equal(performSurgery(life, 'nose', surgeon.id), null);
  assert.equal(life.character.appearance.nose, 'Button');
  life.year++;
  life.character.age++;
  assert.equal(finishSurgery(life), null);
  assert.deepEqual(draw(life.character.appearance), preview);
});
