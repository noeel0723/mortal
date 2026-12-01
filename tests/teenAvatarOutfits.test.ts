import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { avatarManifest, femaleAvatarDefaults, hairstyleNeedsOutfitReview, hairstyleReviewedForTeenOutfit, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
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

function samplePolyline(points: readonly (readonly [number, number])[], value: number) {
  const next = points.findIndex(([key]) => value <= key);
  const i = next < 0 ? points.length - 1 : Math.max(next, 1);
  const [a, first] = points[i - 1]!;
  const [b, second] = points[i]!;
  return first + (second - first) * (value - a) / (b - a);
}

test('Teen basic 0 resolves each fitted pass with existing appearance and with no upper body requirement', () => {
  for (const [id, adult, , appearance, adultChoice] of cases) {
    const fit = teenOutfitFrames[id];
    const template = avatarManifest.templates[id]!;
    const source = avatarManifest.layers[avatarManifest.catalog[adult]!.outfit![adultChoice]!.outfit!]!;
    assert.equal(fit.sourceFile, source.sourceFile);
    assert.deepEqual(source.templates, [adult]);
    assert.deepEqual(Object.keys(avatarManifest.catalog[id]!.outfit!), ['0']);
    assert.notEqual(avatarManifest.catalog[adult]!.outfit!['0']!.outfit, avatarManifest.catalog[id]!.outfit!['0']!.outfit);
    const original = JSON.stringify(appearance);
    const scene = resolveAvatarPrototype(id, appearance, fromDisk);
    assert.deepEqual(scene.issues, []);
    assert.deepEqual(scene.layers.filter(({ slot }) => !fabric(slot)), resolveAvatarHairstyle(id, appearance, fromDisk).layers);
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
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
      assert.deepEqual(part.templates, [id]);
      assert.equal(part.sourceFile, fit.sourceFile);
      assert.equal(part.anchor, 'neck');
      assert.deepEqual(part.pivot, [template.anchors.neck[0] - x, template.anchors.neck[1] - y]);
      assert.deepEqual(scene.layers.find((entry) => entry.id === asset)?.frame, { x, y, width, height });
      assert.equal(avatarManifest.catalog[id]?.outfit?.['0']?.[slot], asset);
    }
    assert.equal(JSON.stringify(appearance), original);
  }
});

test('collar uses the same garment pixels as the body and covers wider neck flares on every skin palette', () => {
  for (const [id] of cases) {
    const fit = teenOutfitFrames[id];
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
    for (const tone of head.palette!.variants) {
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
    const fit = teenOutfitFrames[id];
    for (const style of fit.checkedHair) {
      assert.ok(hairstyleNeedsOutfitReview(id, style));
      assert.ok(hairstyleReviewedForTeenOutfit(id, '0', style));
      assert.equal(hairstyleReviewedForTeenOutfit(id, '1', style), false);
      assert.equal(hairstyleReviewedForTeenOutfit(adult, '0', style), false);
      assert.deepEqual(resolveAvatarPrototype(id, { ...appearance, hair: style }, fromDisk).issues, []);
      reviewed++;
    }
    const unknown = resolveAvatarPrototype(id, { ...appearance, outfit: 1 }, fromDisk);
    assert.match(unknown.issues.join(), /No PNG mapping for outfit: 1/);
    const absent = resolveAvatarPrototype(id, appearance, (file) => file.includes('collar_teen_') ? undefined : fromDisk(file));
    assert.match(absent.issues.join(), /Missing PNG:.*collar_teen/);
    const wrong = composeAvatar(adult, { outfit: fit.layers[0].id }, fromDisk);
    assert.match(wrong.issues.join(), /incompatible/);
    for (const age of [12, 17]) {
      const gameplay = resolvePlayableAvatar(appearance, age, gender, () => assert.fail('Gameplay loaded Teen garment PNGs.'), avatarManifest, webAvatarTemplateSupport);
      assert.equal(gameplay.mode, 'procedural');
    }
    assert.equal(resolvePlayableAvatar(appearance, 18, gender, fromDisk, avatarManifest, webAvatarTemplateSupport).mode, 'png');
  }
  assert.equal(reviewed, 6);
});
