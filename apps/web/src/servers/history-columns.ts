import { historyInMinutes, type UsageMoment } from "@varanda/contract";

const columnInMilliseconds = 10_000;
const columnCount = (historyInMinutes * 60_000) / columnInMilliseconds;

/** Null where nobody was looking, or nothing answered. */
export type HistoryColumn = { startsAt: number; usedPercent: number | null };

/**
 * The averages of equal stretches of time, up to the last reading. They start at round times, so a
 * new reading moves the columns by whole steps and does not change those already drawn.
 */
export function historyColumns(
  history: UsageMoment[],
  usedAt: (moment: UsageMoment) => number | null,
): HistoryColumn[] {
  const columnOf = ({ readAt }: UsageMoment) =>
    Math.floor(Date.parse(readAt) / columnInMilliseconds);
  const last = history.at(-1);
  if (!last) return [];
  return Array.from({ length: columnCount }, (_, index) => {
    const column = columnOf(last) - columnCount + 1 + index;
    const values = history
      .filter((moment) => columnOf(moment) === column)
      .map(usedAt)
      .filter((value) => value !== null);
    const total = values.reduce((sum, value) => sum + value, 0);
    return {
      startsAt: column * columnInMilliseconds,
      usedPercent: values.length > 0 ? total / values.length : null,
    };
  });
}
