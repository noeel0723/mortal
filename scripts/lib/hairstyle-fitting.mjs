function templeScale(y, scale, temple) {
  if (!temple) return scale;
  const [start, peak, end, delta] = temple;
  const blend = y <= peak ? (y - start) / (peak - start) : (end - y) / (end - peak);
  return scale + delta * Math.max(blend, 0);
}

export function fitHairstyleLayer(source, frame, [width, height], { from, to, scale, lower, temple }) {
  const [left, top, sourceWidth, sourceHeight] = frame;
  const result = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = y + .5;
    const sourceY = lower && row >= lower[1] ? lower[0] + (row - lower[1]) / lower[2] :
      from[1] + (row - to[1]) / scale[1];
    const sy = Math.floor(sourceY) - top;
    if (sy < 0 || sy >= sourceHeight) continue;
    const scaleX = templeScale(row, scale[0], temple);
    for (let x = 0; x < width; x++) {
      const sx = Math.floor(from[0] + (x + .5 - to[0]) / scaleX) - left;
      if (sx < 0 || sx >= sourceWidth) continue;
      const i = (sy * sourceWidth + sx) * 4;
      if (source[i + 3]) result.set(source.subarray(i, i + 4), (y * width + x) * 4);
    }
  }
  return result;
}

