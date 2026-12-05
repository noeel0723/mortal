import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { creationAppearance } from '../src/engine/appearance.ts';
import { webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { faceViewport } from '../web/portraitFraming.ts';
import { resolveWebPortrait } from '../web/resolvePortrait.ts';

const source = (file: string) => file;

test('new web portraits resolve modular PNGs across all six age stages', () => {
  for (const [stage, age] of [['infant', 0], ['child', 7], ['teen', 15], ['adult', 24], ['mature', 55], ['elder', 75]] as const) {
    for (const [gender, suffix] of [['man', 'male'], ['woman', 'female']] as const) {
      const result = resolveWebPortrait(creationAppearance, age, gender, source);
      assert.equal(result.mode, 'png');
      assert.equal(result.templateId, `${stage}-${suffix}`);
      assert.ok(result.scene.layers.some(({ slot }) => slot === 'head'));
      assert.ok(result.scene.layers.some(({ slot }) => slot === 'outfit'));
    }
  }
});

test('legacy web choices use stage-appropriate PNG artwork and retain compatible traits', () => {
  const appearance = Object.freeze({
    ...creationAppearance, hair: 'Curly Hair', eyes: 'Sharp', skin: 5, eyeColor: 'Violet',
    accessories: Object.freeze({ hat: 'Black Cap', glasses: 'None' }),
  } as const);
  const before = structuredClone(appearance);
  const result = resolveWebPortrait(appearance, 0, 'woman', source);
  assert.equal(result.mode, 'png');
  assert.equal(result.templateId, 'infant-female');
  assert.equal(result.adapted, true);
  const layer = (slot: string) => result.scene.layers.find((entry) => entry.slot === slot)?.source;
  assert.match(layer('head') ?? '', /skin-5/);
  assert.match(layer('frontHair') ?? '', /tousled.*hair-ink/);
  assert.match(layer('eyes') ?? '', /almond.*eye-violet/);
  assert.deepEqual(appearance, before);

  const legacy = resolveWebPortrait(appearance, 0, 'nonbinary', source);
  const adult = resolveWebPortrait(appearance, 24, 'nonbinary', source);
  assert.equal(legacy.mode, 'png');
  assert.equal(adult.mode, 'png');
  assert.equal(legacy.templateId.replace('infant-', ''), adult.templateId.replace('adult-', ''));
});

test('close-up portraits keep the crown of rear-layer hairstyles in view', () => {
  for (const hair of ['Bun', 'Ponytail'] as const) {
    for (const age of [7, 15, 24, 55, 75]) {
      const result = resolveWebPortrait({ ...creationAppearance, hair }, age, 'woman', source);
      assert.equal(result.mode, 'png');
      const rear = result.scene.layers.find(({ slot, pigment }) => slot === 'backHair' && !pigment);
      assert.ok(rear);
      const viewport = faceViewport(result.scene);
      assert.ok(rear.frame.y - viewport.y >= 20, `${hair} at age ${age} needs room above the rear hair layer`);
      assert.ok(viewport.y + viewport.height > result.scene.template.anchors.neck[1], 'the portrait keeps the neckline');
    }
  }
});

test('missing web layers select bundled recovery PNGs for the same age template', () => {
  assert.deepEqual(resolveWebPortrait(creationAppearance, 0, 'woman', () => undefined),
    { mode: 'fallback-image', templateId: 'infant-female' });
  for (const templateId of webAvatarTemplateSupport) {
    const png = readFileSync(new URL(`../web/portrait-recovery/${templateId}.png`, import.meta.url));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), 120);
    assert.equal(png.readUInt32BE(20), 120);
    assert.equal(png[25], 6);
  }
});
