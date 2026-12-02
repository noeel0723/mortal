import type { AvatarAnchor, AvatarPoint } from '../src/portraits/avatarManifest';

type VisibleLandmarks = Pick<Record<AvatarAnchor, AvatarPoint>, 'leftEye' | 'rightEye' | 'nose' | 'mouth' | 'chin'>;

// The audit measures dark pupil cores. The other points are approximate centers
// of visible pigment and the chin-to-neck shadow transition.
export const elderStudyLandmarks = {
  male: { leftEye: [534, 611], rightEye: [746, 610], nose: [634, 724], mouth: [634, 788], chin: [632, 892] },
  female: { leftEye: [493, 588], rightEye: [725, 588], nose: [611, 702], mouth: [611, 770], chin: [612, 876] },
} as const satisfies Record<'male' | 'female', VisibleLandmarks>;

export const elderRegionLabels = {
  'under-eye': 'Under-eye creases',
  'outer-eye': 'Outer-eye lines',
  nasolabial: 'Nasolabial folds',
  glabella: 'Glabella',
  'lower-face': 'Lower-face creases',
} as const;
