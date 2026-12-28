const minutesInDay = 24 * 60;

/** Suggests a time halfway to the next one, on the hour when there is room for that. */
export function timeAfter(time: string, times: string[]) {
  const start = minutesOf(time);
  const waits = times
    .map((other) => (minutesOf(other) - start + minutesInDay) % minutesInDay)
    .filter((wait) => wait > 0);
  const wait = Math.min(...waits, minutesInDay);
  const middle = start + Math.floor(wait / 2);
  const suggested = wait >= 120 ? middle - (middle % 60) : middle;
  const hours = Math.floor(suggested / 60) % 24;
  return [hours, suggested % 60].map((part) => String(part).padStart(2, "0")).join(":");
}

function minutesOf(time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
