import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readRgba } from '../scripts/lib/avatar-png.mjs';
import { avatarManifest, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarSkinMidtones } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { portraitAgeStages } from '../src/portraits/portraitAge.ts';
import { ageDetailRegions, ageShadowColor, matureStudyLandmarks } from '../web/matureStudy.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const sourceHashes = {
  male: '00d6c3e53c42fd8c70ed49572d2cb643b1f6102cee85f316fa1bee9033b4ce16',
  female: '583a7327c21e0fcdae84f7148db8c3d470b19e4c5517f493630ffc1367565b79',
};
const sexes = ['male', 'female'] as const;

test('Mature study uses the original references and localized, alpha-only shadow masks', () => {
  for (const sex of sexes) {
    const source = new URL('references/' + sex + '_mature_reference.png', root);
    assert.equal(createHash('sha256').update(readFileSync(source)).digest('hex'), sourceHashes[sex]);
    const original = readRgba(source, 1254);
    assert.ok(original.some((value, index) => index % 4 === 3 && value === 0));
    const base = readRgba(new URL('references/' + sex + '_adult_base.png', root), 1254);
    const { leftEye, rightEye, nose } = matureStudyLandmarks[sex];
    assert.ok(leftEye[0] < nose[0] && nose[0] < rightEye[0]);
    assert.ok(Math.abs(leftEye[1] - rightEye[1]) <= 1);
    for (const { id } of ageDetailRegions) {
      const pixels = readRgba(new URL('diagnostics/mature/' + sex + '_' + id + '.png', root), 1254);
      let count = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        const alpha = pixels[i];
        if (!alpha) continue;
        count++;
        assert.ok(alpha <= 120 && (base[i] ?? 0) >= 245);
        assert.ok(!pixels[i - 3] && !pixels[i - 2] && !pixels[i - 1]);
        const x = ((i - 3) / 4) % 1254;
        const y = Math.floor((i - 3) / 4 / 1254);
        assert.ok(x > 440 && x < 800 && y > 460 && y < 820);
      }
      assert.ok(count > 100 && count < 1600, id);
    }
  }
  assert.equal(new Set(avatarSkinMidtones.map((_, tone) => ageShadowColor(tone))).size, 6);
  for (const [tone, midtone] of avatarSkinMidtones.entries()) {
    assert.equal(ageShadowColor(tone), 'rgb(' + [16, 8, 0].map((shift) =>
      Math.round(((midtone >> shift) & 255) * 0.68)).join(', ') + ')');
  }
});

test('Mature preview age does not change stage boundaries or production eligibility', () => {
  assert.deepEqual(portraitAgeStages.find(({ id }) => id === 'mature'), {
    id: 'mature', label: 'Mature', from: 45, previewAge: 55,
  });
  assert.ok(webAvatarTemplateSupport.includes('mature-male') && webAvatarTemplateSupport.includes('mature-female'));
  for (const gender of ['man', 'woman'] as const) {
    const result = resolvePlayableAvatar(Object.freeze({ ...maleAvatarDefaults }), 55, gender, (file) => file);
    assert.equal(result.mode, 'procedural');
    assert.equal(result.templateId, gender === 'man' ? 'mature-male' : 'mature-female');
    assert.ok(avatarManifest.templates[result.templateId]?.aging);
  }
  assert.ok(webAvatarRuntimeFiles().every((file) => !/diagnostics|_reference\.png/.test(file)));
});
