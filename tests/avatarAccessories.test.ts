import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { styleItems } from '../src/data/personalStyle.ts';
import { accessoryIssue, applyAccessories } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { applyStyle } from '../src/engine/personalStyle.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { playableAvatar } from '../src/portraits/avatarScene.ts';
import type { Accessories, Appearance } from '../src/engine/appearance.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';

const catalog = avatarManifest.catalog['adult-male']!;
const basicHats = ['Black Cap', 'White Cap', 'New Era Cap', 'Fedora'] as const;
const shopHats = ['ducati-cap', 'ferrari-racing-cap', 'monsters-university-cap',
  'mugiwara-straw-hat', 'nba-snapback', 'spidey-cap'] as const;
const glasses = ['Cat-Eye Frames', 'Square Frames', 'Tony Stark Glasses'] as const;
const disk = (file: string) => new URL(`../assets/avatars/${file}`, import.meta.url);
const fromDisk = (file: string) => existsSync(disk(file)) ? file : undefined;
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (path: URL, size: [number, number]) => Uint8Array;
};

test('each of ten hats fits the ten supported hairstyle choices with all hair palettes', () => {
  const outfits: Partial<Appearance>[] = [
    ...basicHats.map((hat) => ({ accessories: { hat, glasses: 'None' } as const })),
    ...shopHats.map((hat) => ({ wear: { hat } })),
  ];
  assert.deepEqual(Object.keys(catalog.hat!).sort(), [...basicHats, ...shopHats].sort());
  for (const hair of Object.keys(catalog.hair!) as Appearance['hair'][]) {
    for (const hairColor of ['Ink', 'Chestnut', 'Copper', 'Honey', 'Ash', 'Plum'] as const) {
      const appearance = { ...maleAvatarDefaults, hair, hairColor };
      const uncovered = playableAvatar(appearance, 27, 'man', fromDisk)!;
      for (const outfit of outfits) {
        const covered = playableAvatar({ ...appearance, ...outfit }, 27, 'man', fromDisk)!;
        const hat = covered.layers.find(({ slot }) => slot === 'headwear')!;
        const bands = avatarManifest.layers[hat.id]!.hairOcclusion!;
        assert.ok(bands.length > 1);
        assert.equal(bands[0]![0], 0);
        assert.equal(bands.at(-1)![1], 1254);
        assert.ok(hat.frame.y + hat.frame.height < 600);
        assert.equal(covered.layers.at(-1), hat);
        for (const original of uncovered.layers) {
          const clipped = covered.layers.find(({ id }) => id === original.id)!;
          assert.equal(clipped.source, original.source);
          assert.deepEqual(clipped.frame, original.frame);
          assert.equal(original.clips, undefined);
          if (hair === 'Mullet' && original.slot === 'backHair') {
            assert.ok(clipped.clips === undefined || clipped.clips.some(({ y, height }) => y < 750 && y + height > 850));
          }
          if (hair === 'Tousled' && original.slot === 'frontHair') {
            assert.ok(clipped.clips?.length);
            assert.ok(clipped.clips.every(({ y }) => y > original.frame.y && y < 630));
          }
        }
        if (hair === 'Bald') assert.ok(!covered.layers.some(({ slot }) => slot === 'frontHair' || slot === 'backHair'));
      }
    }
  }
});

test('eyewear slots fit every eye and nose shape and preserve the artwork lens alpha', () => {
  for (const choice of glasses) {
    for (const eyes of Object.keys(catalog.eyes!) as Appearance['eyes'][]) {
      for (const nose of Object.keys(catalog.nose!) as Appearance['nose'][]) {
        const scene = playableAvatar({ ...maleAvatarDefaults, eyes, nose, accessories: { hat: 'Fedora', glasses: choice } },
          26, 'man', fromDisk)!;
        const layer = scene.layers.find(({ slot }) => slot === 'glasses')!;
        assert.ok(scene.layers.indexOf(layer) > scene.layers.findIndex(({ slot }) => slot === 'eyes'));
        assert.ok(scene.layers.indexOf(layer) < scene.layers.findIndex(({ slot }) => slot === 'frontHair'));
      }
    }
    const id = catalog.glasses![choice]!.glasses!;
    const layer = playableAvatar({ ...maleAvatarDefaults, accessories: { hat: 'None', glasses: choice } }, 26, 'man', fromDisk)!
      .layers.find((entry) => entry.id === id)!;
    const { x, y, width, height } = layer.frame;
    const bytes = readRgba(disk(layer.source), [width, height]);
    for (const pupil of [526, 737]) {
      const alpha = bytes[((624 - y) * width + pupil - x) * 4 + 3]!;
      assert.ok(choice === 'Tony Stark Glasses' ? alpha >= 240 : alpha <= 16, `${choice}: ${alpha}`);
    }
  }
});

test('shop headwear persists separately from basic hats and falls back on unsupported portraits', () => {
  let life = createLife(4);
  life.character.age = 27;
  life.character.gender = 'man';
  life.year += 27;
  life.world = newWorld(life.seed, life.year, true);
  const accessories: Accessories = { hat: 'Black Cap', glasses: 'Square Frames' };
  life.character.appearance = applyAccessories({ ...maleAvatarDefaults, hair: 'Mullet' }, accessories);
  postTransaction(life, 'Test savings', 10000, 'other');
  for (const item of shopHats) assert.equal(styleItems[item].slot, 'hat');
  const item = 'ferrari-racing-cap';
  const equip = { type: 'personal-style', change: 'wear', slot: 'hat', item } as const;
  assert.match(applyStyle(life, equip) ?? '', /owned item/);
  assert.equal(applyStyle(life, { type: 'personal-style', change: 'buy', item }), null);
  assert.equal(applyStyle(life, equip), null);
  life = decodeLife(JSON.stringify(life));
  const { appearance } = life.character;
  assert.equal(appearance.hair, 'Mullet');
  assert.equal(appearance.wear?.hat, item);
  assert.deepEqual(appearance.accessories, accessories);
  assert.ok(life.personalCare?.style?.owned?.[item]);
  assert.equal(playableAvatar(appearance, 27, 'woman', fromDisk), undefined);
  assert.equal(playableAvatar(appearance, 12, 'man', fromDisk), undefined);
  assert.equal(playableAvatar(appearance, 27, 'man', (file) => file.includes('wardrobe_ferrari.png') ? undefined : fromDisk(file)), undefined);
  assert.match(portraitSrc(appearance, 27, 'woman'), /^data:image\/png/);
  assert.equal(applyStyle(life, { type: 'personal-style', change: 'wear', slot: 'hat' }), null);
  const restored = life.character.appearance;
  assert.equal(restored.wear?.hat, undefined);
  assert.equal(restored.hair, 'Mullet');
  assert.match(playableAvatar(restored, 27, 'man', fromDisk)!.layers.find(({ slot }) => slot === 'headwear')!.source, /basic_black_cap/);
  assert.equal(playableAvatar({ ...restored, accessories: { ...accessories, hat: 'Ferrari Edition Cap' } }, 27, 'man', fromDisk), undefined);
  assert.notEqual(accessoryIssue(life, { ...accessories, glasses: 'Prescription Frames' }), null);
});
