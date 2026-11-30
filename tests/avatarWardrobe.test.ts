import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { femaleBasicOutfits, maleBasicOutfits, styleItems } from '../src/data/personalStyle.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { applyStyle, basicOutfitLabels, outfitDefaults, stylePreview, styleQuote } from '../src/engine/personalStyle.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { playableAvatar } from '../src/portraits/avatarScene.ts';
import type { AvatarLayer } from '../src/portraits/avatarScene.ts';
import { maleWardrobeFrames } from '../src/portraits/maleWardrobeFrames.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';

const wardrobe = ['casual-tee', 'ferrari-jacket', 'itadori-hoodie', 'jester-hoodie', 'korean-tshirt', 'leather-jacket',
  'manchester-united', 'spidey-hoodie', 'spidey-shirt', 'white-hoodie', 'white-sweatshirt'] as const;
const legacyOutfits = ['canvas-crew', 'harbor-suit', 'track-zip', 'night-pass', 'shop-coat', 'festival-wrap', 'velvet-collar'] as const;
const disk = (file: string) => new URL(`../assets/avatars/${file}`, import.meta.url);
const fromDisk = (file: string) => existsSync(disk(file)) ? file : undefined;
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (path: URL, size: [number, number]) => Uint8Array;
};
const rgba = ({ source, frame }: AvatarLayer<string>) => readRgba(disk(source), [frame.width, frame.height]);

test('all sixteen male outfit choices resolve as fixed registered body and collar pairs', () => {
  assert.deepEqual(Object.keys(avatarManifest.catalog['adult-male']!.outfit!), ['0', '1', '2', '3', '4', ...wardrobe]);
  assert.equal(Object.keys(maleWardrobeFrames).length, 14);
  const choices = [...maleBasicOutfits.map((_, outfit) => ({ outfit })), ...wardrobe.map((outfit) => ({ outfit: 3, wear: { outfit } }))];
  for (const [index, choice] of choices.entries()) {
    const appearance = { ...maleAvatarDefaults, ...choice, skin: index % 6,
      hair: index % 2 ? 'Mullet' as const : 'Buzz Cut' as const, beard: index % 3 ? 'Full Beard' as const : 'Mustache' as const };
    const scene = playableAvatar(appearance, 24, 'man', fromDisk);
    assert.ok(scene);
    const body = scene.layers.find(({ slot }) => slot === 'outfit')!;
    const collar = scene.layers.find(({ slot }) => slot === 'collar')!;
    assert.deepEqual(body.frame, collar.frame);
    assert.equal(body.frame.y + body.frame.height, 1254);
    assert.equal(avatarManifest.layers[body.id]?.sourceFile, avatarManifest.layers[collar.id]?.sourceFile);
    assert.ok(existsSync(disk(avatarManifest.layers[body.id]!.sourceFile!)));
    assert.equal(avatarManifest.layers[body.id]?.palette, undefined);
    assert.equal(avatarManifest.layers[collar.id]?.palette, undefined);
    assert.ok(scene.layers.indexOf(body) < scene.layers.findIndex(({ slot }) => slot === 'head'));
    assert.ok(scene.layers.indexOf(collar) > scene.layers.findIndex(({ slot }) => slot === 'head'));
    assert.equal(playableAvatar(appearance, 24, 'man', (file) => file === collar.source ? undefined : fromDisk(file)), undefined);
    assert.equal(playableAvatar(appearance, 24, 'woman', fromDisk), undefined);
    assert.equal(playableAvatar(appearance, 15, 'man', fromDisk), undefined);
    assert.match(portraitSrc(appearance, 52, 'man'), /^data:image\/png/);
    if (index < 2) continue;
    const torso = rgba(body);
    const neckline = rgba(collar);
    let collarPixels = 0;
    for (let i = 3; i < torso.length; i += 4) {
      if (!neckline[i]) continue;
      assert.equal(torso[i], 0);
      const canvasY = collar.frame.y + Math.floor(i / 4 / collar.frame.width);
      assert.ok(canvasY >= 900 && canvasY < 1102);
      collarPixels++;
    }
    assert.ok(collarPixels > 100, body.id);
  }
});

test('the three fitted collars cover both neck edges while leaving the chin and opening exposed', () => {
  const refits = [
    ['korean-tshirt', 947, 957],
    ['ferrari-jacket', 930, 938],
    ['white-sweatshirt', 939, 948],
  ] as const;
  for (const [outfit, minimumRim, maximumRim] of refits) {
    const layer = playableAvatar({ ...maleAvatarDefaults, wear: { outfit } }, 25, 'man', fromDisk)!
      .layers.find(({ slot }) => slot === 'collar')!;
    const { x, y, width } = layer.frame;
    const pixels = rgba(layer);
    const alphaAt = (column: number, row: number) => row < y ? 0 : pixels[((row - y) * width + column - x) * 4 + 3]!;
    const firstOpaque = (column: number) => {
      for (let row = 880; row < 1000; row++) {
        if (alphaAt(column, row) >= 128 && alphaAt(column, row + 3) >= 128) return row;
      }
      return Infinity;
    };
    for (const edge of [497, 754]) {
      assert.ok(firstOpaque(edge) >= 900 && firstOpaque(edge) <= 922, `${outfit} contact at x=${edge}`);
      for (let row = 925; row <= 960; row++) assert.ok(alphaAt(edge, row) >= 220, `${outfit} neck outline at ${edge},${row}`);
    }
    assert.ok(firstOpaque(626) >= minimumRim && firstOpaque(626) <= maximumRim, `${outfit} center rim`);
    for (let skin = 0; skin < 6; skin++) {
      for (const beard of ['Clean Shaven', 'Full Beard'] as const) {
        const appearance = {
          ...maleAvatarDefaults, skin, beard, hair: (['Side Part', 'Mullet', 'Low Fade'] as const)[skin % 3]!,
          accessories: skin % 2 ? { hat: 'Fedora', glasses: 'Square Frames' } as const : undefined,
        };
        const base = playableAvatar(appearance, 25, 'man', fromDisk)!;
        const dressed = playableAvatar({ ...appearance, wear: { outfit } }, 25, 'man', fromDisk)!;
        const unaffected = (scene: typeof base) => scene.layers.filter(({ slot }) => slot !== 'outfit' && slot !== 'collar');
        assert.deepEqual(unaffected(dressed), unaffected(base));
        assert.deepEqual(dressed.layers.find(({ slot }) => slot === 'collar'), layer);
      }
    }
  }
});

test('the Leather Jacket follows the neck on both sides and preserves the open V and zipper', () => {
  const scene = playableAvatar({ ...maleAvatarDefaults, hair: 'Bald', wear: { outfit: 'leather-jacket' } }, 25, 'man', fromDisk)!;
  const body = scene.layers.find(({ slot }) => slot === 'outfit')!;
  const collar = scene.layers.find(({ slot }) => slot === 'collar')!;
  const rear = rgba(body), front = rgba(collar);
  const { x, y, width } = collar.frame;
  const alpha = (pixels: Uint8Array, column: number, row: number) => pixels[((row - y) * width + column - x) * 4 + 3]!;
  for (const edge of [497, 754]) {
    assert.ok(alpha(rear, edge, 898) >= 220);
    assert.equal(alpha(front, edge, 898), 0);
    assert.ok(alpha(front, edge, 926) >= 220);
  }
  for (let row = 933; row <= 1028; row++) {
    // Each front edge is one continuous run from the neck side into the V.
    for (const edge of [497, 754]) {
      const side = Math.sign(626 - edge);
      let opening = false;
      for (let column = edge; column !== 626; column += side) {
        // Retain the original antialiased transition along the stepped fold.
        const covered = alpha(front, column, row) >= 96;
        assert.ok(!opening || !covered, `isolated collar pixel at ${column},${row}`);
        opening ||= !covered;
      }
    }
    assert.equal(alpha(front, 626, row), 0);
  }
  assert.ok(alpha(front, 626, 1042) >= 220);
  assert.ok(alpha(rear, 626, 1145) >= 220);
});

test('purchase, equip, reload and unequip preserve charges, ownership and the chosen basic index', () => {
  let life = createLife(16);
  life.character.age = 24;
  life.character.gender = 'man';
  life.year += 24;
  life.world = newWorld(life.seed, life.year, true);
  life.character.appearance = { ...maleAvatarDefaults, outfit: 3 };
  postTransaction(life, 'Test savings', 50000, 'other');
  assert.deepEqual(basicOutfitLabels(life.character), maleBasicOutfits);
  assert.deepEqual(basicOutfitLabels({ age: 24, gender: 'woman' }), femaleBasicOutfits);
  assert.deepEqual(basicOutfitLabels({ age: 9, gender: 'man' }), outfitDefaults);

  const item = 'itadori-hoodie';
  const buy = { type: 'personal-style', change: 'buy', item } as const;
  const equip = { type: 'personal-style', change: 'wear', slot: 'outfit', item } as const;
  const unequip = { type: 'personal-style', change: 'wear', slot: 'outfit' } as const;
  const balance = life.character.bank;
  const price = styleQuote(life, buy).fee;
  const before = JSON.stringify(life);
  assert.equal(stylePreview(life, buy).wear?.outfit, item);
  assert.equal(JSON.stringify(life), before);
  assert.match(applyStyle(life, equip) ?? '', /owned item/);
  assert.equal(applyStyle(life, buy), null);
  assert.equal(life.character.appearance.wear, undefined);
  assert.equal(life.character.bank, balance - price);
  assert.match(applyStyle(life, buy) ?? '', /already own/);
  assert.equal(applyStyle(life, equip), null);
  assert.equal(life.character.appearance.outfit, 3);
  life = decodeLife(JSON.stringify(life));
  assert.equal(life.character.appearance.wear?.outfit, item);
  assert.equal(life.personalCare?.style?.owned?.[item]?.paid, price);
  const dressed = () => playableAvatar(life.character.appearance, 24, 'man', fromDisk)?.layers.find(({ slot }) => slot === 'outfit')?.source;
  assert.match(dressed() ?? '', /wardrobe_itadori_hoodie/);
  assert.equal(applyStyle(life, unequip), null);
  assert.equal(life.character.appearance.outfit, 3);
  assert.match(dressed() ?? '', /basic_denim_jacket/);
  assert.equal(life.character.bank, balance - price);
  assert.equal(life.transactions.filter(({ category }) => category === 'personal').length, 1);
  assert.equal(applyStyle(life, { type: 'personal-style', change: 'outfit', index: 4 }), null);
  assert.equal(life.character.bank, balance - price);
  assert.match(dressed() ?? '', /basic_hoodie/);
});

test('existing wardrobe ownership IDs remain valid and use their complete procedural portraits', () => {
  const life = createLife(16);
  postTransaction(life, 'Test savings', 100000, 'other');
  life.character.age = 24;
  life.year += 24;
  life.world = newWorld(life.seed, life.year, true);
  for (const item of legacyOutfits) {
    assert.equal(styleItems[item].slot, 'outfit');
    assert.equal(applyStyle(life, { type: 'personal-style', change: 'buy', item }), null);
    assert.equal(applyStyle(life, { type: 'personal-style', change: 'wear', slot: 'outfit', item }), null);
    const saved = decodeLife(JSON.stringify(life));
    assert.ok(saved.personalCare?.style?.owned?.[item]);
    const appearance = { ...maleAvatarDefaults, wear: saved.character.appearance.wear };
    assert.equal(playableAvatar(appearance, 24, 'man', fromDisk), undefined);
    assert.match(portraitSrc(appearance, 24, 'man'), /^data:image\/png/);
  }
});
