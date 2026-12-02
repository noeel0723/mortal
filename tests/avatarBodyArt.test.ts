import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { validAppearance } from '../src/engine/appearance.ts';
import type { Appearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarAppearanceFields } from '../src/portraits/avatarOptions.ts';
import { playableAvatar } from '../src/portraits/avatarScene.ts';
import type { AvatarLayer } from '../src/portraits/avatarScene.ts';

const disk = (path: string) => new URL(`../assets/avatars/${path}`, import.meta.url);
const source = (file: string) => existsSync(disk(file)) ? file : undefined;
const pose = (appearance: Partial<Appearance> = {}, load = source) =>
  playableAvatar({ ...maleAvatarDefaults, ...appearance }, 28, 'man', load);
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (path: URL, size: [number, number]) => Uint8Array;
};
const read = ({ frame, source }: AvatarLayer<string>) => readRgba(disk(source), [frame.width, frame.height]);
const alphaAt = (layer: AvatarLayer<string>, pixels: Uint8Array, x: number, y: number) => {
  const { frame } = layer;
  if (x < frame.x || y < frame.y || x >= frame.x + frame.width || y >= frame.y + frame.height) return 0;
  return pixels[((y - frame.y) * frame.width + x - frame.x) * 4 + 3]!;
};
const catalog = avatarManifest.catalog['adult-male']!;

test('all sixteen source files have adult-male mappings, and the new glasses preserve their five distinct lens designs', () => {
  const added = {
    glasses: {
      'Round Frames': 'eyewear_male_basic_round_frames',
      Aviators: 'eyewear_male_basic_aviators',
      'Prescription Frames': 'eyewear_male_basic_prescription',
      'tide-frames': 'eyewear_male_wardrobe_tide_frames',
      'dusk-frames': 'eyewear_male_wardrobe_dusk_shades',
    },
    ear: { 'seed-earclips': 'jewelry_male_amber_ear_clips', 'kite-earclips': 'jewelry_male_kite_ear_clips' },
    neck: { 'moon-chain': 'jewelry_male_moon_pendant', 'woven-chain': 'jewelry_male_woven_cord' },
    tattoo: { sprig: 'tattoo_male_fern_sprig', comet: 'tattoo_male_tiny_comet', waves: 'tattoo_male_harbor_waves' },
    piercing: { stud: 'piercing_male_silver_stud', ring: 'piercing_male_copper_ring', gem: 'piercing_male_blue_gem' },
    makeup: { On: 'makeup_male_natural' },
  } as const;
  for (const component of Object.keys(added) as (keyof typeof added)[]) {
    for (const [key, id] of Object.entries(added[component])) {
      assert.ok(Object.values(catalog[component]![key]!).includes(id));
      const asset = avatarManifest.layers[id]!;
      assert.deepEqual(asset.templates, ['adult-male', 'mature-male', 'elder-male']);
      assert.match(asset.sourceFile ?? '', new RegExp(`/${id}\\.png$`));
      assert.ok(source(asset.sourceFile!));
      assert.ok(source(asset.file));
    }
  }
  assert.equal(Object.keys(catalog.glasses!).length, 8);
  for (const choice of Object.keys(added.glasses) as (keyof typeof added.glasses)[]) {
    const id = added.glasses[choice];
    const eyewear: Partial<Appearance> = choice === 'tide-frames' || choice === 'dusk-frames' ? { wear: { glasses: choice } } :
      { accessories: { hat: 'None', glasses: choice } };
    const layer = pose(eyewear)!.layers.find(({ id: key }) => key === id)!;
    const pixels = read(layer);
    for (const x of [526, 737]) {
      const alpha = alphaAt(layer, pixels, x, 618);
      if (choice === 'Aviators') assert.equal(alpha, 255);
      else if (choice === 'dusk-frames') assert.ok(alpha > 120 && alpha < 255);
      else assert.equal(alpha, 0);
    }
  }
});

test('paired earrings and right-ear piercings preserve their placement, and the workbench matches engine exclusion', () => {
  for (const ear of ['seed-earclips', 'kite-earclips'] as const) {
    const scene = pose({ wear: { ear } })!;
    const layer = scene.layers.find(({ slot }) => slot === 'earrings')!;
    const pixels = read(layer);
    for (const x of [418, 834]) assert.ok(alphaAt(layer, pixels, x, 705) >= 128);
    assert.equal(alphaAt(layer, pixels, 626, 705), 0);
    assert.ok(scene.layers.indexOf(layer) < scene.layers.findIndex(({ slot }) => slot === 'frontHair'));
  }
  for (const piercing of ['stud', 'ring', 'gem'] as const) {
    const layer = pose({ piercing })!.layers.find(({ slot }) => slot === 'piercing')!;
    const pixels = read(layer);
    const [x, y] = piercing === 'gem' ? [882, 620] : [834, 705];
    assert.ok(alphaAt(layer, pixels, x, y) >= 128);
    if (piercing === 'ring') assert.equal(alphaAt(layer, pixels, 838, 727), 0);
  }
  const option = (label: string, id: string) => avatarAppearanceFields.find((field) => field.label === label)!.options
    .find((choice) => choice.id === id)!;
  const piercing = option('Piercing', 'ring').apply({ ...maleAvatarDefaults, wear: { ear: 'seed-earclips' } });
  assert.equal(piercing.wear?.ear, undefined);
  const ear = option('Earrings', 'kite-earclips').apply(piercing);
  assert.equal(ear.piercing, undefined);
  assert.ok(validAppearance(ear));
  assert.equal(validAppearance({ ...ear, piercing: 'gem' }), false);
});

test('tattoos stay on skin and go under the front collar, while necklaces select the correct pass for the outfit', () => {
  for (const outfit of [0, 1, 2, 4, 'korean-tshirt', 'ferrari-jacket', 'white-sweatshirt'] as const) {
    const appearance: Partial<Appearance> = typeof outfit === 'number' ? { outfit, wear: { neck: 'moon-chain' } } :
      { wear: { outfit, neck: 'woven-chain' } };
    const scene = pose({ ...appearance, tattoo: 'waves' })!;
    const head = scene.layers.find(({ slot }) => slot === 'head')!;
    const ink = scene.layers.find(({ slot }) => slot === 'tattoo')!;
    const collar = scene.layers.find(({ slot }) => slot === 'collar')!;
    const necklace = scene.layers.find(({ slot }) => slot === 'neckAccessory')!;
    assert.ok(scene.layers.indexOf(head) < scene.layers.indexOf(ink));
    assert.ok(scene.layers.indexOf(ink) < scene.layers.indexOf(collar));
    if (outfit === 2) {
      assert.ok(scene.layers.indexOf(necklace) > scene.layers.indexOf(collar));
      assert.doesNotMatch(necklace.source, /_tucked/);
      assert.ok(alphaAt(necklace, read(necklace), 626, 1127) > 0);
    } else {
      assert.ok(scene.layers.indexOf(necklace) < scene.layers.indexOf(collar));
      assert.match(necklace.source, /_tucked/);
      const pixels = read(necklace);
      const skin = read(head);
      for (let y = necklace.frame.y; y < necklace.frame.y + necklace.frame.height; y++) {
        for (let x = necklace.frame.x; x < necklace.frame.x + necklace.frame.width; x++) {
          assert.ok(alphaAt(necklace, pixels, x, y) <= alphaAt(head, skin, x, y));
        }
      }
    }
    const pixels = read(collar);
    if (outfit === 1 || outfit === 'ferrari-jacket') {
      const inkPixels = read(ink);
      let visible = 0;
      for (let y = 972; y <= 1004; y++) for (let x = 596; x <= 655; x++) {
        if (alphaAt(ink, inkPixels, x, y) && alphaAt(collar, pixels, x, y) < 240) visible++;
      }
      assert.equal(visible === 0, outfit === 'ferrari-jacket');
    }
  }
  assert.equal(pose({ wear: { neck: 'moon-chain' } }, (file) => file.includes('_tucked') ? undefined : source(file)), undefined);
});

test('natural makeup preserves every other layer across skin tones and survives the current save codec', () => {
  for (let skin = 0; skin < 6; skin++) {
    const appearance = { skin, beard: 'Light Stubble', freckles: 'Freckles', piercing: 'stud', tattoo: 'sprig',
      eyes: (['Almond', 'Round', 'Sharp', 'Soft'] as const)[skin % 4]!,
      nose: (['Button', 'Straight', 'Wide', 'Upturned'] as const)[skin % 4]!,
      mouth: (['Natural', 'Smile', 'Full', 'Small'] as const)[skin % 4]! } as const;
    const bare = pose(appearance)!;
    const madeUp = pose({ ...appearance, makeup: true })!;
    assert.deepEqual(madeUp.layers.filter(({ slot }) => slot !== 'makeup'), bare.layers);
    const overlay = madeUp.layers.find(({ slot }) => slot === 'makeup')!;
    const cells = read(overlay);
    let peak = 0;
    for (let i = 3; i < cells.length; i += 4) peak = Math.max(peak, cells[i]!);
    assert.ok(peak > 0 && peak <= 22);
    assert.ok(madeUp.layers.indexOf(overlay) < madeUp.layers.findIndex(({ slot }) => slot === 'freckles'));
    const life = createLife(1);
    life.character.age = 28;
    life.character.gender = 'man';
    life.year += 28;
    life.family.forEach((person) => { person.age += 28; });
    life.world = newWorld(life.seed, life.year, true);
    life.character.appearance = { ...maleAvatarDefaults, ...appearance, makeup: true, wear: { neck: 'moon-chain', glasses: 'tide-frames' } };
    life.personalCare = { baseline: life.character.attributes.looks, style: {
      bodyArt: { year: life.year },
      services: { makeup: life.year },
      owned: { 'moon-chain': { year: life.year, paid: 2050 }, 'tide-frames': { year: life.year, paid: 1000 } },
    } };
    assert.deepEqual(decodeLife(JSON.stringify(life)).character.appearance, life.character.appearance);
  }
  assert.equal(pose({ makeup: true }, (file) => file.includes('makeup') ? undefined : source(file)), undefined);
});
