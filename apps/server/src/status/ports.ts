import type { Status } from "@varanda/contract";

export type CheckTarget = { address: string; acceptsInvalidCertificate: boolean };

export type CheckResult =
  { isReachable: true; latencyInMilliseconds: number } | { isReachable: false };

/** Never rejects: whatever goes wrong while reaching a Service means it is unreachable. */
export type RunCheck = (target: CheckTarget) => Promise<CheckResult>;

/** The address is part of it, because a Status says nothing about a Service that moved. */
export type SettledStatus = {
  serviceId: string;
  address: string;
  state: Exclude<Status["state"], "unknown">;
  since: Date;
};

export interface StatusStore {
  readAll(): Promise<SettledStatus[]>;
  /** Replaces what was saved for the same Service. */
  save(status: SettledStatus): Promise<void>;
  removeAllExcept(serviceIds: string[]): Promise<void>;
}
