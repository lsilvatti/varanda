import type { Palette } from "./palette.ts";

const size = 100;
/** Which tone each leaf of a block takes, clockwise. The three blocks repeat along the wall. */
const blocks = [
  [0, 1, 2, 0],
  [2, 1, 0, 2],
  [1, 1, 1, 1],
] as const;

/** Draws the wall as the address of an SVG: two rows of blocks for each color, from the top. */
export function cobogoWallUrl({ openings }: Pick<Palette, "openings">) {
  const rows = openings.flatMap((tones) => [tones, tones]);
  const leaves = rows.flatMap((tones, row) =>
    blocks.flatMap((block, column) =>
      block.map((tone, turn) => {
        const place = `translate(${column * size} ${row * size}) rotate(${turn * 90} 50 50)`;
        return `<use href="#leaf" fill="${tones[tone]}" transform="${place}"/>`;
      }),
    ),
  );
  const box = `${blocks.length * size} ${rows.length * size}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box}"><defs><path id="leaf" d="M8 8C32 8 46 22 46 46C22 46 8 32 8 8Z"/></defs>${leaves.join("")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
