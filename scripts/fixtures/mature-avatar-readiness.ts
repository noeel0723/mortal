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
const developmentSources = import.meta.glob<string>([
  '../../assets/avatars/layers/aligned/aging_mature_male.png',
  '../../assets/avatars/layers/aligned/aging_elder_male.png',
  '../../assets/avatars/layers/pigment/hair_male_mullet_*.png',
  '../../assets/avatars/layers/pigment/male-tousled-front.*.png',
], { eager: true, import: 'default', query: '?url' });
const corrupt = 'data:image/png;base64,bm90LWEtcG5n';

export function mountMatureReadiness(mode: 'delayed' | 'corrupt-garment' | 'corrupt-pigment') {
  mountReadiness('mature', mode);
}

export function mountElderReadiness(mode: 'valid' | 'corrupt-pigment') {
  mountReadiness('elder', mode);
}

function mountReadiness(stage: 'mature' | 'elder', mode: 'delayed' | 'valid' | 'corrupt-garment' | 'corrupt-pigment') {
  const id = `${stage}-male` as const;
  const age = stage === 'elder' ? 75 : 64;
  const label = stage === 'elder' ? 'Elder readiness fixture' : 'Mature readiness fixture';
  const appearance = {
    ...maleAvatarDefaults, hair: stage === 'elder' ? 'Tousled' : 'Mullet', aging: 0,
    wear: { outfit: 'leather-jacket', hat: 'nba-snapback' },
  } as const;
  const source = (file: string) => {
    if (mode === 'corrupt-pigment' && (stage === 'elder' ? file.endsWith('.elder-gray-4.png') : file.startsWith('layers/pigment/'))) return corrupt;
    if (file.endsWith('/collar_male_wardrobe_leather_jacket.png')) {
      if (mode === 'corrupt-garment') return corrupt;
      if (mode === 'delayed') return '/mature-fixture-delayed-collar.png';
    }
    return webAvatarSource(file) ?? developmentSources[`../../assets/avatars/${file}`];
  };
  const result = resolvePlayableAvatar(appearance, age, 'man', source, avatarManifest, [id]);
  if (result.mode !== 'png') throw Error(result.issues.join(' '));
  root.render(createElement('div', { 'data-fixture-mode': mode },
    createElement(WebAvatarPng, {
      key: `${stage}/${mode}`, scene: result.scene, templateId: id, label,
      className: 'portrait-thumbnail',
      fallback: createElement('img', { 'data-fixture-fallback': '', src: portraitSrc(appearance, age, 'man'), alt: '' }),
    })));
}
