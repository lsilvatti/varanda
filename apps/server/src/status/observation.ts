import type { Status } from "@varanda/contract";
import type { CheckResult } from "./ports.ts";

const failuresUntilOffline = 2;

/** What Varanda currently believes about a Service, and what it needs to revise that belief. */
export type Observation = {
  state: Status["state"];
  since: Date | null;
  latencyInMilliseconds: number | null;
  consecutiveFailures: number;
};

export const nothingObserved: Observation = {
  state: "unknown",
  since: null,
  latencyInMilliseconds: null,
  consecutiveFailures: 0,
};

/** A single failure is forgiven, so that one network hiccup raises no false alarm. */
export function observe(previous: Observation, result: CheckResult, now: Date): Observation {
  const consecutiveFailures = result.isReachable ? 0 : previous.consecutiveFailures + 1;
  const state = result.isReachable
    ? "online"
    : consecutiveFailures >= failuresUntilOffline
      ? "offline"
      : previous.state;
  return {
    state,
    since: state === previous.state ? previous.since : now,
    latencyInMilliseconds: result.isReachable ? result.latencyInMilliseconds : null,
    consecutiveFailures,
  };
}
