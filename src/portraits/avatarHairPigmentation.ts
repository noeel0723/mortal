export type HairPigmentPass = readonly [level: 1 | 2 | 3 | 4, x: number, y: number, width: number, height: number];

export function grayPigmentFile(assetId: string, level: number) {
  return `layers/pigment/${assetId}.gray-${level}.png`;
}
