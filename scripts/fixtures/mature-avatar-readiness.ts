import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { avatarManifest, maleAvatarDefaults } from '../../src/portraits/avatarManifest.ts';
import { portraitSrc } from '../../src/portraits/portrait.ts';
import { resolvePlayableAvatar } from '../../src/portraits/avatarScene.ts';
import { WebAvatarPng } from '../../web/avatarPng.tsx';
import { webAvatarSource } from '../../web/avatarSources.ts';

const host = document.createElement('aside');
host.style.width = '144px';
document.body.append(host);
const root = createRoot(host);
const matureSources = import.meta.glob<string>([
  '../../assets/avatars/layers/aligned/aging_mature_male.png',
  '../../assets/avatars/layers/pigment/hair_male_mullet_*.png',
], { eager: true, import: 'default', query: '?url' });
const corrupt = 'data:image/png;base64,bm90LWEtcG5n';
const appearance = {
  ...maleAvatarDefaults, hair: 'Mullet', aging: 0, wear: { outfit: 'leather-jacket', hat: 'nba-snapback' },
} as const;

export function mountMatureReadiness(mode: 'delayed' | 'corrupt-garment' | 'corrupt-pigment') {
  const id = 'mature-male';
  const source = (file: string) => {
    if (mode === 'corrupt-pigment' && file.startsWith('layers/pigment/')) return corrupt;
    if (file.endsWith('/collar_male_wardrobe_leather_jacket.png')) {
      if (mode === 'corrupt-garment') return corrupt;
      if (mode === 'delayed') return '/mature-fixture-delayed-collar.png';
    }
    return webAvatarSource(file) ?? matureSources[`../../assets/avatars/${file}`];
  };
  const result = resolvePlayableAvatar(appearance, 64, 'man', source, avatarManifest, [id]);
  if (result.mode !== 'png') throw Error(result.issues.join(' '));
  root.render(createElement('div', { 'data-fixture-mode': mode },
    createElement(WebAvatarPng, {
      key: mode, scene: result.scene, templateId: id, label: 'Mature readiness fixture',
      className: 'portrait-thumbnail',
      fallback: createElement('img', { 'data-fixture-fallback': '', src: portraitSrc(appearance, 64, 'man'), alt: '' }),
    })));
}
