import { ageShadowRgb } from '../src/portraits/avatarPalettes.ts';
import type { AvatarAnchor, AvatarPoint } from '../src/portraits/avatarManifest';

type MatureLandmark = Pick<Record<AvatarAnchor, AvatarPoint>, 'leftEye' | 'rightEye' | 'nose' | 'mouth' | 'chin'>;

// Pupil cores are measured within the source iris windows. Other points are
// visible approximations, including the boundary between chin and neck shadow.
export const matureStudyLandmarks = {
  male: { leftEye: [534, 610], rightEye: [746, 611], nose: [634, 722], mouth: [633, 789], chin: [634, 890] },
  female: { leftEye: [490, 588], rightEye: [725, 588], nose: [611, 701], mouth: [611, 771], chin: [613, 875] },
} as const satisfies Record<'male' | 'female', MatureLandmark>;

export const ageDetailRegions = [
  { id: 'forehead', label: 'Forehead / glabella' },
  { id: 'under-eye', label: 'Under-eye creases' },
  { id: 'nasolabial', label: 'Nasolabial creases' },
] as const;

export function ageShadowColor(tone: number) {
  return `rgb(${ageShadowRgb(tone).join(', ')})`;
}
