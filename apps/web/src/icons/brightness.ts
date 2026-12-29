/** From 0 to 1, for the pixels of a canvas. What cannot be seen does not count. */
export function brightnessOf(pixels: Uint8ClampedArray) {
  let [sum, weight] = [0, 0];
  for (let index = 0; index < pixels.length; index += 4) {
    const [red = 0, green = 0, blue = 0, alpha = 0] = pixels.subarray(index, index + 4);
    sum += (0.2126 * red + 0.7152 * green + 0.0722 * blue) * alpha;
    weight += alpha;
  }
  return weight === 0 ? 0 : sum / weight / 255;
}
