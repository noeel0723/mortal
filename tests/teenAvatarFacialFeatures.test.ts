import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarHairRamps, avatarIrisRamps, avatarSkinTones, avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { composeAvatar, resolveAvatarFace, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { teenFacialFrames } from '../src/portraits/teenFacialFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const source = (file: string) => existsSync(new URL(file, root)) ? file : undefined;
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (file: URL, size: readonly [number, number]) => Uint8Array;
};
const sexes = ['male', 'female'] as const;
const eyes = ['Almond', 'Round', 'Sharp', 'Soft'] as const;
const brows = ['Classic', 'Straight', 'Arched'] as const;
const noses = ['Button', 'Straight', 'Wide', 'Upturned'] as const;
const mouths = ['Natural', 'Smile', 'Full', 'Small'] as const;
const slots = ['head', 'eyebrows', 'eyes', 'nose', 'mouth'];
const defaults = { male: maleAvatarDefaults, female: femaleAvatarDefaults };

function assertRgbaPng(file: string, size: readonly number[]) {
  const png = readFileSync(new URL(file, root));
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
  assert.equal(png.toString('ascii', 12, 16), 'IHDR', file);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], size, file);
  assert.deepEqual([...png.subarray(24, 29)], [8, 6, 0, 0, 0], file);
}

test('all 32 Teen source and prepared files register at their independently calibrated frames', () => {
  for (const sex of sexes) {
    const id = `teen-${sex}` as const;
    const template = avatarManifest.templates[id]!;
    assertRgbaPng(template.reference.file, [1254, 1254]);
    const frames = Object.entries(teenFacialFrames[sex]);
    assert.equal(frames.length, 16);
    for (const [assetId, { source: original, frame: [x, y, width, height], slot }] of frames) {
      const asset = avatarManifest.layers[assetId]!;
      assert.equal(asset.sourceFile, original);
      assert.equal(asset.slot, slot);
      assert.deepEqual(asset.templates, [id]);
      assert.ok(asset.palette);
      assertRgbaPng(original, [1254, 1254]);
      assertRgbaPng(asset.file, [width, height]);
      const composition = composeAvatar(id, { [slot]: assetId }, source);
      const frame = composition.layers.find((layer) => layer.id === assetId)?.frame;
      assert.deepEqual(frame, { x, y, width, height });
    }
  }
  assert.equal(avatarManifest.layers.eyebrows_teen_female_straight!.sourceFile, 'layers/eyebrows/eyebrows_teen_female_arched.png');
  assert.equal(avatarManifest.layers.eyebrows_teen_female_arched!.sourceFile, 'layers/eyebrows/eyebrows_teen_female_straight.png');
  assert.deepEqual(avatarManifest.layers.nose_teen_male_upturned!.size, [39, 22]);
});

test('384 Teen facial shape combinations resolve independently with all six values for each palette', () => {
  let count = 0;
  for (const sex of sexes) {
    const id = `teen-${sex}` as const;
    for (const [eye, eyebrow, nose, mouth] of eyes.flatMap((eye) => brows.flatMap((eyebrow) =>
      noses.flatMap((nose) => mouths.map((mouth) => [eye, eyebrow, nose, mouth] as const))))) {
      const scene = resolveAvatarFace(id, { ...defaults[sex], eyes: eye, eyebrows: eyebrow, nose, mouth }, source);
      assert.deepEqual(scene.issues, []);
      assert.deepEqual(scene.layers.map(({ slot }) => slot), slots);
      assert.deepEqual(scene.layers.slice(1).map(({ id: assetId }) => avatarManifest.layers[assetId]!.label), [eyebrow, eye, nose, mouth]);
      const [, browLayer, eyeLayer, noseLayer, mouthLayer] = scene.layers;
      assert.ok(browLayer!.frame.y + browLayer!.frame.height <= eyeLayer!.frame.y, `${id}: ${eyebrow} / ${eye}`);
      assert.ok(eyeLayer!.frame.y + eyeLayer!.frame.height <= noseLayer!.frame.y);
      assert.ok(noseLayer!.frame.y + noseLayer!.frame.height <= mouthLayer!.frame.y);
      count++;
    }
    for (const [index, skin] of avatarSkinTones.entries()) {
      const eyeColor = (Object.keys(avatarIrisRamps) as (keyof typeof avatarIrisRamps)[])[index]!;
      const hairColor = (Object.keys(avatarHairRamps) as (keyof typeof avatarHairRamps)[])[index]!;
      const scene = resolveAvatarFace(id, { ...defaults[sex], hairColor, eyeColor, skin, background: skin }, source);
      assert.deepEqual(scene.issues, []);
      assert.match(scene.background!, /^#[a-f\d]{6}$/);
      for (const layer of scene.layers) {
        const asset = avatarManifest.layers[layer.id]!;
        assertRgbaPng(layer.source, asset.size);
        if (asset.palette!.original === (layer.slot === 'eyes' ? eyeColor : layer.slot === 'eyebrows' ? hairColor : skin)) {
          assert.equal(layer.source, asset.file);
        } else {
          assert.notEqual(layer.source, asset.file);
        }
      }
    }
  }
  assert.equal(count, 384);
});

test('the repaired Upturned Nose retains only original nose pixels and their edge alpha', () => {
  const asset = avatarManifest.layers.nose_teen_male_upturned!;
  const original = readRgba(new URL(asset.sourceFile!, root), [1254, 1254]);
  const fitted = readRgba(new URL(asset.file, root), asset.size);
  const [x, y, width] = teenFacialFrames.male.nose_teen_male_upturned.frame;
  assert.ok(original[3]! < 128);
  assert.ok(original.some((value, index) => index % 4 === 3 && index < 1254 * 650 * 4 && value > 0));
  let count = 0;
  let soft = 0;
  for (let index = 0; index < fitted.length; index += 4) {
    if (!fitted[index + 3]) continue;
    const srcX = x + (index / 4) % width + 1;
    const srcY = y + Math.floor(index / 4 / width) + 12;
    const sourceIndex = (srcY * 1254 + srcX) * 4;
    assert.deepEqual(fitted.subarray(index, index + 4), original.subarray(sourceIndex, sourceIndex + 4));
    assert.ok(fitted[index]! - fitted[index + 2]! > 20);
    if (fitted[index + 3]! < 128) soft++;
    count++;
  }
  assert.equal(count, 624);
  assert.ok(soft > 0);
});

test('Teen eye variants recolor iris pigment while preserving pupil, sclera and alpha', () => {
  for (const sex of sexes) {
    const id = `teen-${sex}` as const;
    const [pupilX, pupilY] = avatarManifest.templates[id]!.anchors.leftEye;
    for (const [assetId, frame] of Object.entries(teenFacialFrames[sex])) {
      if (frame.slot !== 'eyes') continue;
      const asset = avatarManifest.layers[assetId]!;
      const [x, y, width] = frame.frame;
      const original = readRgba(new URL(asset.file, root), asset.size);
      const pupil = ((pupilY - y) * width + pupilX - x) * 4;
      assert.ok(original[pupil]! < 76);
      for (const variant of asset.palette!.variants) {
        const pixels = readRgba(new URL(avatarVariantFile(asset.file, 'eye', variant), root), asset.size);
        assert.deepEqual(pixels.subarray(pupil, pupil + 4), original.subarray(pupil, pupil + 4));
        let changed = 0;
        for (let index = 0; index < pixels.length; index += 4) {
          assert.equal(pixels[index + 3], original[index + 3]);
          const [r, g, b] = original.subarray(index, index + 3);
          if (pixels[index] === r && pixels[index + 1] === g && pixels[index + 2] === b) continue;
          const px = (index / 4) % width, py = Math.floor(index / 4 / width);
          assert.ok(frame.iris.some(([left, top, right, bottom]: readonly number[]) =>
            px >= left! && px <= right! && py >= top! && py <= bottom!));
          assert.ok(r! >= 76 && r! - b! >= 41 && g! - b! >= 12);
          changed++;
        }
        assert.ok(changed > 1500, `${assetId} / ${variant}`);
      }
    }
  }
});

test('web gameplay uses complete Teen faces from age 12 through 17 and diagnoses missing or invalid choices', () => {
  for (const [sex, gender] of [['male', 'man'], ['female', 'woman']] as const) {
    const id = `teen-${sex}` as const;
    const appearance = defaults[sex];
    for (const age of [12, 15, 17]) {
      const result = resolvePlayableAvatar(appearance, age, gender, source, avatarManifest, webAvatarTemplateSupport);
      assert.equal(result.mode, 'png');
      assert.equal(result.stage, 'teen');
      assert.equal(result.templateId, id);
      assert.ok(result.scene.layers.some(({ slot }) => slot === 'collar'));
    }
    const optedIn = resolvePlayableAvatar({ ...appearance, wear: { outfit: 'leather-jacket' } }, 15, gender, source, avatarManifest, webAvatarTemplateSupport);
    assert.equal(optedIn.mode, 'procedural');
    assert.match(optedIn.issues.join(' '), /No PNG mapping for outfit/);
    const missing = resolveAvatarFace(id, { ...appearance, mouth: 'Full' }, (file) => file.includes('_full') ? undefined : source(file));
    assert.match(missing.issues.join(' '), /Missing PNG:.*_full/);
    const invalid = resolveAvatarFace(id, appearance, source, { ...avatarManifest, catalog: {
      ...avatarManifest.catalog, [id]: { ...avatarManifest.catalog[id], eyes: { Almond: { eyes: 'male-almond-amber-eyes' } } },
    } });
    assert.match(invalid.issues.join(' '), /incompatible/);
  }
  const opposite = composeAvatar('teen-female', { eyes: 'eyes_teen_male_almond_amber' }, source);
  assert.match(opposite.issues.join(' '), /incompatible/);
});
