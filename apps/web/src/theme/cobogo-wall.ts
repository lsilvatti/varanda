import { type CobogoPattern, defaultCobogoPattern } from "@varanda/contract";
import { cobogoOpenings, finePatterns } from "./cobogo-block.ts";
import type { Look, Palette } from "./palette.ts";

const size = 100;
/**
 * Which tone each opening of a block takes, in the order they are drawn and then over again. The
 * three blocks repeat along the wall.
 */
const blocks = [
  [0, 1, 2, 0, 1],
  [2, 1, 0, 2, 0],
  [1, 1, 1, 1, 2],
] as const;

/**
 * The shadow inside an opening is a few lines along its edge, one wider than the other, so that it
 * fades away from there. This is how dark all of them are together, because browsers round the color
 * under each faint line, and eight of them would change the hue. A dark wall needs more to show it.
 */
const shadowOpacity = { light: 0.045, dark: 0.1 };
const shadowWidths = [1.5, 3, 4.5, 6, 7.5, 9, 10.5, 12];

/** How much of the first and of the last row is out of sight. More would make their colors look short. */
const cut = size / 4;

type Wall = { pattern?: CobogoPattern | undefined; scheme: Look["scheme"] };

/**
 * Draws the wall as the address of an SVG: two rows of blocks for each color, from the top. The first
 * and the last row are cut alike, so that the colors stay centered and the wall seems to go on past
 * the window.
 */
export function cobogoWallUrl(
  { openings }: Pick<Palette, "openings">,
  { pattern = defaultCobogoPattern, scheme }: Wall,
) {
  const shapes = cobogoOpenings[pattern];
  const rows = openings.flatMap((tones) => [tones, tones]);
  const drawings = rows.flatMap((tones, row) =>
    blocks.map((block, column) => {
      const uses = shapes.map((_, index) => {
        const tone = block[index % block.length] ?? 0;
        return `<use href="#o${index}" fill="${tones[tone]}"/>`;
      });
      const place = `translate(${column * size} ${row * size})`;
      return `<g transform="${place}">${uses.join("")}</g>`;
    }),
  );
  // Light comes from above on the left, so the shadow is moved away from there. Cut to the opening, it
  // never covers the block.
  const scale = finePatterns.has(pattern) ? 0.5 : 1;
  const shadow = (index: number) =>
    shadowWidths
      .map((width) => `<use href="#p${index}" stroke-width="${width * scale}"/>`)
      .join("");
  const definitions = shapes.map(
    ({ path, turn = 0 }, index) =>
      `<clipPath id="c${index}"><path id="p${index}" d="${path}" transform="rotate(${turn} 50 50)"/></clipPath>` +
      `<g id="o${index}" clip-path="url(#c${index})"><use href="#p${index}"/><g fill="none" stroke="#000" stroke-opacity="0.2" opacity="${shadowOpacity[scheme]}" transform="translate(${0.6 * scale} ${0.8 * scale})">${shadow(index)}</g></g>`,
  );
  const box = `0 ${cut} ${blocks.length * size} ${rows.length * size - 2 * cut}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><defs>${definitions.join("")}</defs>${drawings.join("")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
