export type HairPigmentCrop = readonly [x: number, y: number, width: number, height: number];
export type HairPigmentPass = readonly [level: 1 | 2 | 3 | 4, ...HairPigmentCrop];

export function grayPigmentFile(assetId: string, level: number) {
  return `layers/pigment/${assetId}.gray-${level}.png`;
}

export function elderGrayPigmentFile(assetId: string) {
  return `layers/pigment/${assetId}.elder-gray-4.png`;
}
