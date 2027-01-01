import type { ServiceSize } from "@varanda/contract";

/** How much room a Banner has inside, as page.css measures it. */
export const rooms = ["narrow", "roomy", "wide"] as const;
export type Room = (typeof rooms)[number];
export type RowLimits = Record<Room, number>;

const everywhere = (rows: number): RowLimits => ({ narrow: rows, roomy: rows, wide: rows });

/**
 * How many rows of a list fit below the figures, which take two lines when there are more than two
 * of them in a narrow Banner.
 */
export function rowsFor(size: ServiceSize, figures: number, all: number): RowLimits {
  const takesTwoLines = figures > 2;
  if (size === "large") return takesTwoLines ? { narrow: 4, roomy: 5, wide: 5 } : everywhere(5);
  const medium = takesTwoLines
    ? { narrow: 0, roomy: 1, wide: 1 }
    : everywhere(figures === 0 ? 2 : 1);
  // Beside the figures only with the room for it. Otherwise it looks as a Medium one.
  return size === "wide" ? { ...medium, wide: all > 4 ? 3 : 4 } : medium;
}

/** Undefined for what is shown in all of them. */
export const shownIn = (isShown: (room: Room) => boolean) => {
  const some = rooms.filter(isShown);
  return some.length === rooms.length ? undefined : some.join(" ");
};
