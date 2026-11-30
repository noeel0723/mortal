import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { femaleBasicOutfits, femaleWardrobeArtwork } from '../src/data/personalStyle.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { applyStyle, styleQuote } from '../src/engine/personalStyle.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarPoint } from '../src/portraits/avatarManifest.ts';
import { playableAvatar } from '../src/portraits/avatarScene.ts';
import type { AvatarLayer } from '../src/portraits/avatarScene.ts';
import { femaleNeckJoin } from '../src/portraits/femaleUpperBodyFrame.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';

const disk = (file: string) => new URL(`../assets/avatars/${file}`, import.meta.url);
const load = (file: string) => existsSync(disk(file)) ? file : undefined;
const render = (appearance = femaleAvatarDefaults, age = 24, source = load) =>
  playableAvatar(appearance, age, 'woman', source, avatarManifest, true);
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (file: URL, size: [number, number]) => Uint8Array;
};
function sample(layer: AvatarLayer<string>, x: number, y: number) {
  const index = ((y - layer.frame.y) * layer.frame.width + x - layer.frame.x) * 4;
  return index;
}

function alphaSampler(layer: AvatarLayer<string>) {
  const { x, y, width, height } = layer.frame;
  const pixels = readRgba(disk(layer.source), [width, height]);
  return (column: number, row: number) => column < x || column >= x + width || row < y || row >= y + height ?
    0 : pixels[sample(layer, column, row) + 3]!;
}

function insideAperture(points: readonly AvatarPoint[], x: number, y: number) {
  return points.reduce((inside, [ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]!;
    if ((ay > y) === (by > y)) return inside;
    return x < ax + (bx - ax) * (y - ay) / (by - ay) ? !inside : inside;
  }, false);
}

const wardrobeIds = Object.keys(femaleWardrobeArtwork) as (keyof typeof femaleWardrobeArtwork)[];
const open = new Set(['4', 'female-blue-dress', 'female-black-halter', 'female-off-shoulder', 'female-sports-bra']);

test('the fourteen female outfits load their own artwork and only five resolve a masked upper body', () => {
  const catalog = avatarManifest.catalog['adult-female']!.outfit!;
  assert.equal(Object.keys(catalog).length, 14);
  for (const outfit of [...femaleBasicOutfits.keys(), ...wardrobeIds]) {
    const appearance = typeof outfit === 'number' ? { ...femaleAvatarDefaults, outfit } :
      { ...femaleAvatarDefaults, wear: { outfit } };
    const scene = render({ ...appearance, tattoo: 'sprig', wear: { ...appearance.wear, neck: 'heart-pendant' } })!;
    const garment = scene.layers.find(({ slot }) => slot === 'outfit')!;
    assert.equal(garment.frame.y + garment.frame.height, 1254);
    assert.ok(existsSync(disk(avatarManifest.layers[garment.id]!.sourceFile!)));
    const slots = scene.layers.map(({ slot }) => slot);
    const required = open.has(String(outfit));
    assert.equal(slots.includes('upperBody'), required);
    assert.equal(!!scene.layers.find(({ slot }) => slot === 'head')?.clipShape, required);
    if (required) {
      assert.ok(slots.indexOf('upperBody') < slots.indexOf('head'));
      assert.ok(slots.indexOf('tattoo') < slots.indexOf('outfit'));
      assert.ok(scene.layers.find(({ slot }) => slot === 'upperBody')?.clipShape);
    } else {
      assert.ok(slots.includes('collar'));
      assert.ok(slots.indexOf('tattoo') < slots.indexOf('collar'));
    }
    const chain = scene.layers.find(({ slot }) => slot === 'neckAccessory')!;
    assert.equal(chain.source.includes('_tucked'), !required || outfit === 'female-black-halter');
    if (outfit === 'female-black-halter') assert.ok(slots.indexOf('neckAccessory') < slots.indexOf('outfit'));
  }
});

test('the prepared neck and upper-body seam matches in all six skin tones', () => {
  for (let skin = 0; skin < 6; skin++) {
    const scene = render({ ...femaleAvatarDefaults, skin, outfit: 4 })!;
    const head = scene.layers.find(({ slot }) => slot === 'head')!;
    const body = scene.layers.find(({ slot }) => slot === 'upperBody')!;
    assert.equal(body.frame.y, femaleNeckJoin);
    assert.equal(body.source, skin ? `layers/palettes/body_female_adult_upper.skin-${skin}.png` :
      'layers/aligned/body_female_adult_upper.png');
    const pixels = (layer: AvatarLayer<string>) => readRgba(disk(layer.source), [layer.frame.width, layer.frame.height]);
    const h = pixels(head), b = pixels(body);
    for (let x = 520; x <= 733; x++) {
      const above = sample(head, x, femaleNeckJoin - 1);
      const below = sample(body, x, femaleNeckJoin);
      assert.deepEqual(b.subarray(below, below + 4), h.subarray(above, above + 4), `skin ${skin}, x=${x}`);
    }
  }
});

test('sleeveless outfits retain the authored upper arms through the bottom edge', () => {
  const original = readRgba(disk('layers/body/body_female_adult_upper.png'), [1254, 1254]);
  for (const outfit of [4, 'female-sports-bra', 'female-black-halter', 'female-off-shoulder'] as const) {
    const scene = render(typeof outfit === 'number' ? { ...femaleAvatarDefaults, outfit } :
      { ...femaleAvatarDefaults, wear: { outfit } })!;
    const upperBody = scene.layers.find(({ slot }) => slot === 'upperBody')!;
    const arm = alphaSampler(upperBody);
    const fabric = alphaSampler(scene.layers.find(({ slot }) => slot === 'outfit')!);
    for (let y = 1095; y < 1254; y++) {
      // Both arms remain painted and exposed below the fabric's shoulder join.
      for (const x of [290, 964]) {
        assert.ok(arm(x, y) >= 220 && insideAperture(upperBody.clipShape!, x + .5, y + .5), `${outfit} arm at ${x},${y}`);
        assert.ok(fabric(x, y) < 24, `${outfit} fabric should leave the arm at ${x},${y} exposed`);
      }
      for (let x = 250; x <= 1003; x++) {
        // Below the seam blend, opaque outline and body geometry match the
        // translated source on every row rather than retreating toward center.
        const source = original[((y - 30) * 1254 + x) * 4 + 3]!;
        assert.equal(arm(x, y) >= 128, source >= 128, `authored silhouette at ${x},${y}`);
        if (source >= 128 && fabric(x, y) < 24) assert.ok(insideAperture(upperBody.clipShape!, x + .5, y + .5));
      }
    }
  }
});

test('the Blue Dress shows the shoulders above the sleeves and covers skin below their join', () => {
  const scene = render({ ...femaleAvatarDefaults, wear: { outfit: 'female-blue-dress' } })!;
  const upperBody = scene.layers.find(({ slot }) => slot === 'upperBody')!;
  const arm = alphaSampler(upperBody);
  const fabric = alphaSampler(scene.layers.find(({ slot }) => slot === 'outfit')!);
  for (const x of [286, 968]) {
    assert.ok(arm(x, 1080) >= 220 && insideAperture(upperBody.clipShape!, x, 1080));
    assert.ok(fabric(x, 1080) < 24);
    assert.ok(fabric(x, 1145) >= 220);
  }
  for (const x of [264, 990]) {
    assert.ok(arm(x, 1155) >= 220);
    assert.equal(insideAperture(upperBody.clipShape!, x, 1155), false);
  }
});

test('the Fur Collar Hoodie keeps the rear tips behind the neck and the lower flare behind front fabric', () => {
  const scene = render({ ...femaleAvatarDefaults, wear: { outfit: 'female-fur-hoodie' } })!;
  const fabric = alphaSampler(scene.layers.find(({ slot }) => slot === 'outfit')!);
  const collar = alphaSampler(scene.layers.find(({ slot }) => slot === 'collar')!);
  for (const x of [501, 753]) {
    assert.ok(fabric(x, 929) >= 220);
    assert.equal(collar(x, 929), 0);
  }
  for (const x of [517, 737]) assert.ok(collar(x, 950) >= 220);
  assert.equal(collar(627, 975), 0);
  assert.ok(collar(627, 1001) >= 220);
  for (const x of [430, 824]) assert.ok(collar(x, 1024) >= 220);
  for (let y = 912; y < 1100; y++) for (let x = 410; x < 844; x++) {
    assert.ok(!fabric(x, y) || !collar(x, y), `duplicated fabric at ${x},${y}`);
  }
  assert.equal(scene.layers.some(({ slot }) => slot === 'upperBody'), false);
});

test('the web opt-in supports ages 18–44 with complete fallback on an unsupported or incomplete portrait', () => {
  for (const age of [18, 24, 44]) assert.equal(render(femaleAvatarDefaults, age)?.template, avatarManifest.templates['adult-female']);
  for (const age of [0, 17, 45, 74]) assert.equal(render(femaleAvatarDefaults, age), undefined);
  assert.equal(playableAvatar(femaleAvatarDefaults, 24, 'woman', load), undefined);
  assert.equal(render({ ...femaleAvatarDefaults, hair: 'Sweep' }), undefined);
  const tank = { ...femaleAvatarDefaults, outfit: 4 };
  for (const missing of ['body_female_adult_upper', 'outfit_female_basic_tanktop']) {
    assert.equal(render(tank, 24, (file) => file.includes(missing) ? undefined : load(file)), undefined);
  }
  assert.ok(render(femaleAvatarDefaults, 24, (file) => file.includes('body_female_adult_upper') ? undefined : load(file)));
  assert.equal(playableAvatar({ ...maleAvatarDefaults, wear: { outfit: 'female-blue-dress' } }, 24, 'man', load), undefined);
});

test('new wardrobe ownership, costs and selected outfits persist without adding an anatomy field to saves', () => {
  let life = createLife(18);
  life.character.age = 23;
  life.character.gender = 'woman';
  life.character.appearance = { ...femaleAvatarDefaults, outfit: 4 };
  life.year += 23;
  life.world = newWorld(life.seed, life.year, true);
  postTransaction(life, 'Wardrobe test savings', 50000, 'other');
  let balance = life.character.bank;
  for (const item of wardrobeIds) {
    const wear = { type: 'personal-style', change: 'wear', slot: 'outfit', item } as const;
    const buy = { type: 'personal-style', change: 'buy', item } as const;
    assert.match(applyStyle(life, wear) ?? '', /owned item/);
    balance -= styleQuote(life, buy).fee;
    assert.equal(applyStyle(life, buy), null);
    assert.equal(applyStyle(life, wear), null);
    life = decodeLife(JSON.stringify(life));
    const { appearance } = life.character;
    assert.equal(appearance.wear?.outfit, item);
    assert.equal(appearance.outfit, 4);
    assert.equal(Object.hasOwn(appearance, 'upperBody'), false);
    assert.ok(render(appearance));
    assert.match(portraitSrc(appearance, 23, 'woman'), /^data:image\/png/);
    assert.equal(applyStyle(life, { type: 'personal-style', change: 'wear', slot: 'outfit' }), null);
    assert.equal(life.character.appearance.wear?.outfit, undefined);
  }
  assert.equal(life.character.bank, balance);
  assert.equal(applyStyle(life, { type: 'personal-style', change: 'outfit', index: 1 }), null);
  assert.equal(life.personalCare?.style?.history?.at(-1)?.detail, 'Ribbon Blouse');
});
