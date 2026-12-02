import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { basicOutfitLabels, outfitDefaults } from '../src/engine/personalStyle.ts';
import { avatarManifest, femaleAvatarDefaults, hairstyleReviewedForTeenOutfit, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { Appearance } from '../src/engine/appearance.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { composeAvatar, resolveAvatarFace, resolveAvatarHairstyle, resolveAvatarPrototype, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { teenOutfitFrames } from '../src/portraits/teenOutfitFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const fromDisk = (file: string) => existsSync(new URL(file, root)) ? file : undefined;
const cases = [
  ['teen-male', 'adult-male', 'man', maleAvatarDefaults, '2'],
  ['teen-female', 'adult-female', 'woman', femaleAvatarDefaults, '3'],
] as const;
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (file: URL, size: readonly [number, number]) => Uint8Array;
};
const fabric = (slot: string) => slot === 'outfit' || slot === 'collar';
const indices = [0, 1, 2, 3, 4] as const;
const baselineZero = {
  collar_teen_female_basic_0: '94c4c29cc0d3c0f4599e20f90fae01bf95a0ba2827a641194283e9c43d4190fb',
  collar_teen_male_basic_0: 'a8fddbc6a56e26533d6803f466da37bcc93e268aa14c93b94633c3fb0a47780b',
  outfit_teen_female_basic_0: '28e4b63be15420f4d1274faffd003aa9c02f5bf7b7d9a0eb1b444f32c9d75a1b',
  outfit_teen_male_basic_0: 'e1e88482a1cda2b64b4e427e7655321caa4aea53647d2dd814d8e7648796f5ff',
};

function samplePolyline(points: readonly (readonly [number, number])[], value: number) {
  const next = points.findIndex(([key]) => value <= key);
  const i = next < 0 ? points.length - 1 : Math.max(next, 1);
  const [a, first] = points[i - 1]!;
  const [b, second] = points[i]!;
  return first + (second - first) * (value - a) / (b - a);
}

test('all ten Teen basics resolve their labeled fitted passes while preserving the original basic 0 bytes', () => {
  for (const [[id, adult, gender, defaults, adultChoice], index] of cases.flatMap((entry) => indices.map((index) => [entry, index] as const))) {
    const fit = teenOutfitFrames[id][index];
    const appearance = { ...defaults, outfit: index };
    const template = avatarManifest.templates[id]!;
    const source = avatarManifest.layers[avatarManifest.catalog[adult]!.outfit![adultChoice]!.outfit!]!;
    assert.equal(teenOutfitFrames[id][0].sourceFile, source.sourceFile);
    assert.deepEqual(source.templates, [adult, adult.replace('adult-', 'mature-'), adult.replace('adult-', 'elder-')]);
    assert.deepEqual(Object.keys(avatarManifest.catalog[id]!.outfit!), indices.map(String));
    assert.equal(basicOutfitLabels({ age: 15, gender })[index], outfitDefaults[index]);
    const fittedBody = avatarManifest.catalog[id]!.outfit![index]!.outfit!;
    assert.equal(avatarManifest.layers[fittedBody]?.label, fit.label);
    assert.equal(basicOutfitLabels({ age: 25, gender })[0], 'Formal Suit');
    assert.notEqual(avatarManifest.catalog[adult]!.outfit!['0']!.outfit, avatarManifest.catalog[id]!.outfit!['0']!.outfit);
    const original = JSON.stringify(appearance);
    const scene = resolveAvatarPrototype(id, appearance, fromDisk);
    assert.deepEqual(scene.issues, []);
    assert.deepEqual(scene.layers.filter(({ slot }) => !fabric(slot)).map(({ id }) => id),
      resolveAvatarHairstyle(id, appearance, fromDisk).layers.map(({ id }) => id));
    const head = scene.layers.find(({ slot }) => slot === 'head')!;
    assert.deepEqual(head.clipShape, 'neckAperture' in fit ? fit.neckAperture : undefined);
    if (head.clipShape) {
      assert.deepEqual(head.clipShape.slice(0, 2), [[0, 0], [1254, 0]]);
      assert.equal(Math.max(...head.clipShape.map(([, y]) => y)), fit.necklineY);
    }
    assert.equal(resolveAvatarFace(id, appearance, fromDisk).layers.length, 5);
    assert.equal(scene.layers.some(({ slot }) => slot === 'upperBody'), false);
    const order = scene.layers.map(({ slot }) => slot);
    assert.ok(order.indexOf('backHair') < order.indexOf('outfit'));
    assert.ok(order.indexOf('outfit') < order.indexOf('head'));
    assert.ok(order.indexOf('head') < order.indexOf('collar'));
    assert.ok(order.indexOf('collar') < order.indexOf('frontHair'));
    for (const { id: asset, slot, frame: [x, y, width, height] } of fit.layers) {
      const part = avatarManifest.layers[asset]!;
      const png = readFileSync(new URL(part.file, root));
      if (index === 0) assert.equal(createHash('sha256').update(png).digest('hex'), baselineZero[asset as keyof typeof baselineZero]);
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
      assert.deepEqual(part.templates, [id]);
      assert.equal(part.sourceFile, fit.sourceFile);
      assert.equal(part.anchor, 'neck');
      assert.deepEqual(part.pivot, [template.anchors.neck[0] - x, template.anchors.neck[1] - y]);
      assert.deepEqual(scene.layers.find((entry) => entry.id === asset)?.frame, { x, y, width, height });
      assert.equal(avatarManifest.catalog[id]?.outfit?.[index]?.[slot], asset);
    }
    assert.equal(JSON.stringify(appearance), original);
  }
});

test('collar uses the same garment pixels as the body and covers wider neck flares on every skin palette', () => {
  for (const [id, index] of cases.flatMap(([id]) => indices.map((index) => [id, index] as const))) {
    const fit = teenOutfitFrames[id][index];
    const template = avatarManifest.templates[id]!;
    const [width, height] = template.size;
    const [neckX] = template.anchors.neck;
    const head = avatarManifest.layers[template.base]!;
    const headPixels = readRgba(new URL(head.file, root), head.size);
    const raw = readRgba(new URL(fit.sourceFile, root), [1254, 1254]);
    const inverse = fit.rows.map(([sourceY, outputY]) => [outputY, sourceY] as const);
    const [body, collar] = fit.layers.map(({ id: asset, frame }) => ({
      frame, pixels: readRgba(new URL(avatarManifest.layers[asset]!.file, root), [frame[2], frame[3]]),
    }));
    const empty = new Uint8Array(4);
    const pixel = (layer: NonNullable<typeof body>, x: number, y: number) => {
      const [left, top, w, h] = layer.frame;
      if (x < left || x >= left + w || y < top || y >= top + h) return empty;
      const i = ((y - top) * w + x - left) * 4;
      return layer.pixels.subarray(i, i + 4);
    };
    const yStart = Math.min(body!.frame[1], collar!.frame[1]);
    let frontPixels = 0;
    let uncovered = 0;
    for (let y = yStart; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const b = pixel(body!, x, y), c = pixel(collar!, x, y);
        const neckAlpha = headPixels[(y * width + x) * 4 + 3]!;
        if (b[3]) assert.equal(neckAlpha, 0);
        if (c[3]) {
          assert.ok(neckAlpha > 0 && !b[3]);
          frontPixels++;
        }
        if (y >= fit.necklineY && neckAlpha >= 128 && c[3]! < 128) uncovered++;
        const fabricPixel = c[3] ? c : b;
        if (!fabricPixel[3] || (x + 11 * y) % 25 !== 0) continue;
        const dx = x + .5 - neckX;
        const lift = Math.max(0, samplePolyline(fit.shoulderLift, Math.abs(dx)));
        const sx = Math.floor(fit.sourceCenter + dx / fit.scaleX);
        const sy = Math.floor(samplePolyline(inverse, y + .5 + lift * Math.max(0, Math.min(1, (1045 - y - .5) / 79))));
        const i = (sy * 1254 + sx) * 4;
        assert.deepEqual(fabricPixel, raw.subarray(i, i + 4));
      }
    }
    assert.ok(frontPixels > 1000);
    assert.equal(uncovered, 0);
    assert.ok(pixel(collar!, neckX, fit.necklineY)[3]! >= 128);
    assert.ok(pixel(body!, neckX, height - 1)[3]! >= 128);
    for (const tone of index === 0 ? head.palette!.variants : []) {
      const variant = readRgba(new URL(avatarVariantFile(head.file, 'skin', tone), root), head.size);
      for (let y = yStart; y <= 1005; y++) {
        for (let x = 450; x <= 805; x++) {
          const i = (y * width + x) * 4 + 3;
          assert.equal(variant[i], headPixels[i]);
        }
      }
    }
  }
});

test('only the reviewed hair and outfit pairings are marked checked, and missing outfits stay diagnostic', () => {
  let reviewed = 0;
  for (const [id, adult, gender, appearance] of cases) {
    const fit = teenOutfitFrames[id][0];
    const styles = Object.keys(avatarManifest.catalog[id]!.hair!) as Appearance['hair'][];
    for (const index of indices) for (const style of styles) {
      assert.ok(hairstyleReviewedForTeenOutfit(id, String(index), style));
      assert.equal(hairstyleReviewedForTeenOutfit(id, 'leather-jacket', style), false);
      assert.equal(hairstyleReviewedForTeenOutfit(adult, String(index), style), false);
      const gameplay = resolvePlayableAvatar({ ...appearance, outfit: index, hair: style }, 15, gender, fromDisk,
        avatarManifest, webAvatarTemplateSupport);
      assert.equal(gameplay.mode, 'png');
      assert.equal(gameplay.templateId, id);
      reviewed++;
    }
    const unknown = resolveAvatarPrototype(id, { ...appearance, wear: { outfit: 'leather-jacket' } }, fromDisk);
    assert.match(unknown.issues.join(), /No PNG mapping for outfit: leather-jacket/);
    assert.equal(unknown.compatibility?.find(({ component }) => component === 'outfit')?.status, 'unresolved');
    const absent = resolveAvatarPrototype(id, appearance, (file) => file.includes('collar_teen_') ? undefined : fromDisk(file));
    assert.match(absent.issues.join(), /Missing PNG:.*collar_teen/);
    const wrong = composeAvatar(adult, { outfit: fit.layers[0].id }, fromDisk);
    assert.match(wrong.issues.join(), /incompatible/);
    for (const age of [12, 17]) {
      const gameplay = resolvePlayableAvatar(appearance, age, gender, fromDisk, avatarManifest, webAvatarTemplateSupport);
      assert.equal(gameplay.mode, 'png');
      assert.equal(gameplay.templateId, id);
    }
    assert.equal(resolvePlayableAvatar(appearance, 18, gender, fromDisk, avatarManifest, webAvatarTemplateSupport).mode, 'png');
  }
  assert.equal(reviewed, 90);
});
