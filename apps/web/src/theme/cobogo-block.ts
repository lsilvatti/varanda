import { type CobogoPattern, defaultCobogoPattern } from "@varanda/contract";
import type { Look } from "./palette.ts";
import { arizonaCenter, arizonaSide, tracedOpenings } from "./traced-openings.ts";

/** One opening of a block, in a square of 100 by 100. It may be drawn turned around the middle. */
export type Opening = { path: string; turn?: number };

const turns = [0, 90, 180, 270];
const inFourTurns = (path: string): Opening[] => turns.map((turn) => ({ path, turn }));

const each = (paths: string[]): Opening[] => paths.map((path) => ({ path }));

/** Left, top, width and height, with slightly rounded corners as concrete has. */
const hole = (x: number, y: number, width: number, height: number): Opening => {
  const corner = (dx: number, dy: number) => `a1.5 1.5 0 0 1 ${dx} ${dy}`;
  const right = `h${width - 3}${corner(1.5, 1.5)}`;
  const down = `v${height - 3}${corner(-1.5, 1.5)}`;
  const left = `h${3 - width}${corner(-1.5, -1.5)}`;
  const up = `v${3 - height}${corner(1.5, -1.5)}`;
  return { path: `M${x + 1.5} ${y}${right}${down}${left}${up}z` };
};

const grid = (columns: [number, number][], rows: [number, number][]) =>
  rows.flatMap(([y, height]) => columns.map(([x, width]) => hole(x, y, width, height)));

/**
 * The openings of each pattern, drawn after real blocks. `public/icon.svg` is a static file and
 * repeats those of the default one.
 */
export const cobogoOpenings: Record<CobogoPattern, Opening[]> = {
  // A leaf in the corner with the drop after it, four times, and a circle in the middle.
  flower: [
    ...inFourTurns("M9 9Q38 10 39 39Q10 38 9 9ZM50 32L42.8 20.5A8.5 8.5 0 1 1 57.2 20.5Z"),
    { path: "M41.5 50A8.5 8.5 0 1 1 58.5 50A8.5 8.5 0 1 1 41.5 50Z" },
  ],
  leaves: inFourTurns("M8 8C32 8 46 22 46 46C22 46 8 32 8 8Z"),
  arabela: [
    ...inFourTurns("M8 8H44A36 36 0 0 1 8 44Z"),
    {
      path: "M50 24.2A45 45 0 0 0 75.8 50A45 45 0 0 0 50 75.8A45 45 0 0 0 24.2 50A45 45 0 0 0 50 24.2Z",
    },
  ],
  // A ring crossed by an arc from corner to corner on each side.
  "four-points": [
    ...inFourTurns("M31.1 26.7A43.9 43.9 0 0 0 68.9 26.7A30 30 0 0 0 31.1 26.7Z"),
    {
      path: "M34.5 34.5A49.9 49.9 0 0 0 65.5 34.5A49.9 49.9 0 0 0 65.5 65.5A49.9 49.9 0 0 0 34.5 65.5A49.9 49.9 0 0 0 34.5 34.5Z",
    },
    ...inFourTurns("M53 8H88.6A43.9 43.9 0 0 1 74.4 23.6A36 36 0 0 0 53 14.1Z"),
    ...inFourTurns("M47 8H11.4A43.9 43.9 0 0 0 25.6 23.6A36 36 0 0 1 47 14.1Z"),
  ],
  // Two quarters with an octagon, and two with a lattice of a diamond between four points.
  arabic: [
    { path: "M65 7H81L93 19V35L81 47H65L53 35V19Z" },
    { path: "M19 53H35L47 65V81L35 93H19L7 81V65Z" },
    ...[0, 46].flatMap((offset) => {
      const at = (x: number, y: number) => `${27 + offset + x} ${27 + offset + y}`;
      const shape = (...points: [number, number][]) => ({
        path: `M${points.map(([x, y]) => at(x, y)).join("L")}Z`,
      });
      return [
        shape([0, -9], [9, 0], [0, 9], [-9, 0]),
        shape([-20, -20], [-11, -20], [-3, -12], [-12, -3], [-20, -11]),
        shape([20, -20], [20, -11], [12, -3], [3, -12], [11, -20]),
        shape([20, 20], [11, 20], [3, 12], [12, 3], [20, 11]),
        shape([-20, 20], [-20, 11], [-12, 3], [-3, 12], [-11, 20]),
      ];
    }),
  ],
  // Squares in the corners, and between them four pointing at the middle.
  catanella: [...inFourTurns("M8 8H29V29H8Z"), ...inFourTurns("M37 8H63V31L50 44L37 31Z")],
  // Strips of wood that change direction in each quarter. One in three is cut in two.
  "chinese-parquet": [
    ...grid(
      [
        [8, 16.5],
        [30.5, 16.5],
      ],
      [[8, 9]],
    ),
    ...grid(
      [[8, 39]],
      [
        [23, 9],
        [38, 9],
      ],
    ),
    ...grid(
      [
        [53, 9],
        [68, 9],
      ],
      [[8, 39]],
    ),
    ...grid(
      [[83, 9]],
      [
        [8, 16.5],
        [30.5, 16.5],
      ],
    ),
    ...grid(
      [[8, 9]],
      [
        [53, 16.5],
        [75.5, 16.5],
      ],
    ),
    ...grid(
      [
        [23, 9],
        [38, 9],
      ],
      [[53, 39]],
    ),
    ...grid(
      [[53, 39]],
      [
        [53, 9],
        [68, 9],
      ],
    ),
    ...grid(
      [
        [53, 16.5],
        [75.5, 16.5],
      ],
      [[83, 9]],
    ),
  ],
  woven: grid(
    [
      [8, 15],
      [32, 11],
      [57, 35],
    ],
    [
      [8, 35],
      [57, 14],
      [79, 13],
    ],
  ),
  "sixteen-holes": grid(
    [
      [8, 15],
      [31, 15],
      [54, 15],
      [77, 15],
    ],
    [
      [8, 15],
      [31, 15],
      [54, 15],
      [77, 15],
    ],
  ),
  munich: each(tracedOpenings.munich),
  florence: each(tracedOpenings.florence),
  berlin: each(tracedOpenings.berlin),
  copenhagen: each(tracedOpenings.copenhagen),
  "palm-springs": each(tracedOpenings["palm-springs"]),
  orleans: each(tracedOpenings.orleans),
  "las-vegas": each(tracedOpenings["las-vegas"]),
  california: each(tracedOpenings.california),
  arizona: [...arizonaSide.flatMap(inFourTurns), { path: arizonaCenter }],
};

/** Those with so many or so narrow openings that a deep block would hide them. */
export const finePatterns: ReadonlySet<CobogoPattern> = new Set([
  "florence",
  "palm-springs",
  "orleans",
  "las-vegas",
  "arizona",
  "california",
]);

/** The pattern of Varanda's own symbol: that of the wall, or the default without a wall. */
export const symbolPatternOf = ({ background }: Look) =>
  (background.kind === "cobogo" && background.pattern) || defaultCobogoPattern;

const turned = (turn: number | undefined) => (turn ? ` transform="rotate(${turn} 50 50)"` : "");

/** The symbol as the address of an image, for the browser tab. It has no Theme to take colors from. */
export function symbolUrl(pattern: CobogoPattern) {
  if (pattern === defaultCobogoPattern) return "/icon.svg";
  const openings = cobogoOpenings[pattern].map(
    ({ path, turn }) => `<path d="${path}"${turned(turn)}/>`,
  );
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#0f6f67"/><g fill="#f6e8cb">${openings.join("")}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
