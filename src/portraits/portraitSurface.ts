import type { Point } from './pixels.ts';
import { pixelCanvas } from './pixels.ts';

export type Shades = readonly [shadow: number, mid: number, highlight: number];

export function portraitSurface(canvas: ReturnType<typeof pixelCanvas>, project: (point: Point) => Point) {
  function shape(points: readonly Point[], color: number) {
    canvas.polygon(points.map(project), color);
  }
  function mark(x: number, y: number, w: number, h: number, color: number) {
    shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], color);
  }
  function stroke(points: readonly Point[], color: number, width = .9) {
    for (let index = 1; index < points.length; index++) {
      const [x, y] = points[index - 1]!;
      const [endX, endY] = points[index]!;
      const dx = endX - x;
      const dy = endY - y;
      const distance = Math.hypot(dx, dy);
      if (!distance) continue;
      const sx = -dy * width / (2 * distance);
      const sy = dx * width / (2 * distance);
      shape([[x + sx, y + sy], [endX + sx, endY + sy], [endX - sx, endY - sy], [x - sx, y - sy]], color);
      mark(endX - width / 2, endY - width / 2, width, width, color);
    }
  }
  return { shape, mark, stroke, clip: (points: readonly Point[], draw: () => void) => canvas.clip(points.map(project), draw),
    tint: (points: readonly Point[], color: number, weight: number) => canvas.tint(points.map(project), color, weight) };
}

export type Surface = ReturnType<typeof portraitSurface>;

export function inset(points: readonly Point[], x: number, y: number, horizontal: number, vertical: number): Point[] {
  return points.map(([px, py]) => [x + (px - x) * horizontal, y + (py - y) * vertical]);
}

export function mirror(points: readonly Point[], center = 36): Point[] {
  return points.map(([x, y]) => [2 * center - x, y]);
}
