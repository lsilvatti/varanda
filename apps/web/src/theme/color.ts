/** Colors are always written as #rrggbb. */
type Color = string;

const channels = (color: Color) =>
  [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));

/** Zero gives the first color, and one gives the second. */
export function mix(from: Color, to: Color, amount: number): Color {
  const target = channels(to);
  const mixed = channels(from).map((channel, index) =>
    Math.round(channel + ((target[index] ?? 0) - channel) * amount),
  );
  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

/** For CSS, which then lets the rest show through. */
export const withOpacity = (color: Color, opacityInPercent: number) =>
  `rgb(${channels(color).join(" ")} / ${opacityInPercent}%)`;

/** The WCAG contrast ratio, from 1 to 21. */
export function contrast(one: Color, other: Color) {
  const [darker = 0, lighter = 0] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(color: Color) {
  const [red = 0, green = 0, blue = 0] = channels(color).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Black or white, whichever is easier to read. One of them always reaches 4.5. */
export const textOn = (background: Color): Color =>
  contrast("#ffffff", background) >= contrast("#000000", background) ? "#ffffff" : "#000000";

/** Moves a color towards black or white until it has enough contrast with its background. */
export function readable(color: Color, background: Color, minimum: number): Color {
  const target = textOn(background);
  for (let amount = 0; amount < 1; amount += 0.05) {
    const candidate = mix(color, target, amount);
    if (contrast(candidate, background) >= minimum) return candidate;
  }
  return target;
}
