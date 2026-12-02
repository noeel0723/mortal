import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarBackgrounds, avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const runtime = new Set(webAvatarRuntimeFiles());
const fromRuntime = (file: string) => runtime.has(file) ? file : undefined;
const fixtures = [
  ['teen-male', 'man', { ...maleAvatarDefaults, hair: 'Sweep' as const }],
  ['teen-female', 'woman', { ...femaleAvatarDefaults, hair: 'Wavy Hair' as const }],
] as const;

test('the web production catalog emits all approved Teen layers and palettes with their declared PNG dimensions', () => {
  assert.equal(avatarBackgrounds.length, 6);
  for (const [id] of fixtures) {
    const manifest = avatarManifest.catalog[id]!;
    const counts = { eyes: 4, eyebrows: 3, nose: 4, mouth: 4, outfit: 5 };
    for (const [component, count] of Object.entries(counts)) {
      assert.equal(Object.keys(manifest[component as keyof typeof counts]!).length, count);
    }
    const files = webAvatarRuntimeFiles(avatarManifest, [id]);
    const layers = Object.values(avatarManifest.layers).filter((asset) => asset.templates.includes(id));
    for (const asset of layers) {
      if (asset.palette) assert.equal(asset.palette.variants.length, 5);
      const paths = [asset.file, ...(asset.palette?.variants.map((value) =>
        avatarVariantFile(asset.file, asset.palette!.family, value)) ?? [])];
      for (const path of paths) {
        assert.ok(files.includes(path) && runtime.has(path), path);
        const png = readFileSync(new URL(path, root));
        assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], asset.size);
      }
    }
  }
  assert.ok([...runtime].every((path) => !/_reference\.png$/.test(path) && !path.startsWith('layers/outfits/')));
  assert.ok(webAvatarRuntimeFiles(avatarManifest, ['adult-male', 'adult-female']).every((path) => !path.includes('_teen_')));
});

test('Teen gameplay keeps approved substitutes and falls back for unsupported choices and invalid metadata', () => {
  for (const [id, gender, appearance] of fixtures) {
    const result = resolvePlayableAvatar(appearance, 15, gender, fromRuntime, avatarManifest, webAvatarTemplateSupport);
    assert.equal(result.mode, 'png');
    assert.equal(result.templateId, id);
    assert.equal(result.scene.compatibility?.find(({ component }) => component === 'hair')?.status, 'substituted');
    const prescription = resolvePlayableAvatar({ ...appearance, accessories: { hat: 'None', glasses: 'Prescription Frames' } },
      15, gender, fromRuntime, avatarManifest, webAvatarTemplateSupport);
    assert.equal(prescription.mode, 'png');
    assert.equal(prescription.scene.compatibility?.find(({ component }) => component === 'glasses')?.status, 'exact');
    const failures = [
      [{ ...appearance, hair: 'Long' as const }, /No PNG mapping for hair/],
      [{ ...appearance, accessories: { hat: 'None' as const, glasses: 'Aviators' as const } }, /No PNG mapping for glasses/],
    ] as const;
    for (const [selection, reason] of failures) {
      const unsupported = resolvePlayableAvatar(selection, 15, gender, fromRuntime, avatarManifest, webAvatarTemplateSupport);
      assert.equal(unsupported.mode, 'procedural');
      assert.match(unsupported.issues.join(' '), reason);
    }
    const baseId = avatarManifest.templates[id]!.base;
    const broken = { ...avatarManifest, layers: { ...avatarManifest.layers,
      [baseId]: { ...avatarManifest.layers[baseId]!, size: [0, 1254] as const },
    } };
    const invalid = resolvePlayableAvatar(appearance, 15, gender, fromRuntime, broken, webAvatarTemplateSupport);
    assert.equal(invalid.mode, 'procedural');
    assert.match(invalid.issues.join(' '), /Invalid PNG frame/);
  }
});
