const dedicatedAccents = new Set([0x925659, 0xb97769, 0xd4937c, 0xe8ae92, 0xf5c5a7, 0xfbd9bc]);
export const pigmentGrid = 5;

export function snapPigment(value) {
  return Math.floor(value / pigmentGrid) * pigmentGrid + Math.floor(pigmentGrid / 2);
}

export function strandStrength(x, y, radius, points) {
  let strength = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    const position = (i - 1 + t) / (points.length - 1);
    const localRadius = radius * Math.min(1, 0.35 + 5 * Math.min(position, 1 - position));
    const distance = Math.hypot(ax + t * dx - x, ay + t * dy - y);
    strength = Math.max(strength, 1 - distance / localRadius);
  }
  return strength;
}

export function eligibleHair(r, g, b, a, preserveAccents) {
  // Keep the painted outline, near-neutral fixtures, peach edge pixels and intentional two-tone accents.
  return a >= 245 && r >= 100 && r <= 239 && r - g >= 28 && r - b >= 26 &&
    (!preserveAccents || !dedicatedAccents.has(r << 16 | g << 8 | b));
}
