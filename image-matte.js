// Removes only near-white matte pixels connected to the image boundary.
// Isolated white details (for example QUBI's QR panel) remain untouched.
export function removeEdgeWhiteMatte(rgba, width, height, threshold = 232, maxChroma = 24) {
  if (!rgba || width < 1 || height < 1 || rgba.length !== width * height * 4) {
    throw new TypeError('Expected RGBA pixel data matching width and height');
  }
  const output = new Uint8ClampedArray(rgba);
  const seen = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0, tail = 0;
  const isMatte = (pixel) => {
    const i = pixel * 4;
    if (output[i + 3] < 8) return false;
    const r = output[i], g = output[i + 1], b = output[i + 2];
    return r >= threshold && g >= threshold && b >= threshold &&
      Math.max(r, g, b) - Math.min(r, g, b) <= maxChroma;
  };
  const enqueue = (pixel) => {
    if (!seen[pixel] && isMatte(pixel)) {
      seen[pixel] = 1;
      queue[tail++] = pixel;
    }
  };
  for (let x = 0; x < width; x++) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }
  while (head < tail) {
    const pixel = queue[head++];
    output[pixel * 4 + 3] = 0;
    const x = pixel % width, y = Math.floor(pixel / width);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) enqueue(ny * width + nx);
      }
    }
  }
  return output;
}
