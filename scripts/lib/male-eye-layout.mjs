// Viewer-relative source pupil centers and source iris contours. The approved
// destination pupils stay fixed for both pairs.
export const maleEyeLayout = {
  round: {
    points: [[513, 674], [741, 674]],
    scaleY: [.74, .94],
    irisWidths: [[638, 16], [650, 29], [660, 35], [701, 35], [711, 30], [718, 22]],
  },
  soft: {
    points: [[511, 676], [743, 676]],
    scaleY: [1, 1],
    irisWidths: [[658, 27], [669, 29], [697, 29], [706, 25]],
  },
};
export const malePupilAnchors = [[526, 618], [737, 618]];

export function maleSourceIris(shape, x, y, r, g, b) {
  const { points, scaleY, irisWidths } = maleEyeLayout[shape];
  const side = x < 626 ? 0 : 1;
  const [, sourceY] = points[side];
  const [targetX, targetY] = malePupilAnchors[side];
  const sy = Math.floor(sourceY + (y + .5 - targetY) / scaleY[y < targetY ? 0 : 1]);
  const row = irisWidths.findIndex(([end]) => sy <= end);
  if (sy < irisWidths[0][0] - 3 || row < 0 || Math.abs(x - targetX) > irisWidths[row][1]) return false;
  // Pigment is amber. Near-black pupils, neutral whites and catchlights, and
  // red-brown lid outlines remain in their original RGB.
  return r >= 84 && r - g >= 17 && g - b >= 20 && r - b >= 44;
}
