import type { Clock } from "../clock.ts";

const limit = 10;
const windowLength = 60_000;

/** Counts the attempts of each caller, so that one cannot use up those of another. */
export function createAttemptLimit(clock: Clock) {
  const windows = new Map<string, { start: number; attempts: number }>();

  return {
    /** Returns how many seconds to wait, or 0 when the attempt may go ahead. */
    register(caller: string) {
      const now = clock().getTime();
      for (const [other, { start }] of windows) {
        if (now - start >= windowLength) windows.delete(other);
      }
      const window = windows.get(caller) ?? { start: now, attempts: 0 };
      windows.set(caller, window);
      window.attempts += 1;
      return window.attempts <= limit ? 0 : Math.ceil((window.start + windowLength - now) / 1000);
    },
    reset(caller: string) {
      windows.delete(caller);
    },
  };
}
