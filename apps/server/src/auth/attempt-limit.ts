import type { Clock } from "../clock.ts";

const limit = 10;
const windowLength = 60_000;

/**
 * Counts every caller together: there is one password to protect, and behind a reverse proxy
 * callers often share an address. People already logged in are not affected.
 */
export function createAttemptLimit(clock: Clock) {
  let windowStart = 0;
  let attempts = 0;

  return {
    /** Returns how many seconds to wait, or 0 when the attempt may go ahead. */
    register() {
      const now = clock().getTime();
      if (now - windowStart >= windowLength) {
        windowStart = now;
        attempts = 0;
      }
      attempts += 1;
      return attempts <= limit ? 0 : Math.ceil((windowStart + windowLength - now) / 1000);
    },
    reset() {
      attempts = 0;
    },
  };
}
