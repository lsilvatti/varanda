import type { ThemeChange } from "@varanda/contract";

/** The key tells rows apart while their time and Theme change. */
export type ChangeRow = ThemeChange & { key: number };

export const sharesItsTime = (change: ThemeChange, changes: ThemeChange[]) =>
  changes.some((other) => other !== change && other.startsAt === change.startsAt);

export const hasRepeatedTime = (changes: ThemeChange[]) =>
  changes.some((change) => sharesItsTime(change, changes));

/** The times stay in their places, so the order is always that of the day. */
export function moved<Change extends ThemeChange>(changes: Change[], from: number, to: number) {
  const change = changes[from];
  if (!change) return changes;
  return changes
    .toSpliced(from, 1)
    .toSpliced(to, 0, change)
    .map((change, index) => ({ ...change, startsAt: changes[index]?.startsAt ?? "" }));
}

/** Waits while a time is empty, because its place is not known yet. */
export function sortedByTime<Change extends ThemeChange>(changes: Change[]) {
  if (changes.some(({ startsAt }) => startsAt === "")) return changes;
  return changes.toSorted((a, b) => a.startsAt.localeCompare(b.startsAt));
}

const minutesInDay = 24 * 60;

/** Halfway to midnight, so that it stays last. When that is too close, halfway to the first one. */
export function addedTo(changes: ThemeChange[]): ThemeChange {
  const last = changes.at(-1) ?? { startsAt: "00:00", themeId: "morning" };
  const start = minutesOf(last.startsAt);
  const untilMidnight = minutesInDay - start;
  const room =
    untilMidnight > 1 ? untilMidnight : untilMidnight + minutesOf(changes[0]?.startsAt ?? "");

  const middle = start + Math.floor(room / 2);
  // On the hour, when there is enough room for that.
  const time = (room >= 120 && untilMidnight > 1 ? middle - (middle % 60) : middle) % minutesInDay;
  const parts = [Math.floor(time / 60), time % 60];
  return {
    startsAt: parts.map((part) => String(part).padStart(2, "0")).join(":"),
    themeId: last.themeId,
  };
}

function minutesOf(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
