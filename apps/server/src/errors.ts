import type { ErrorCode } from "@varanda/contract";

type Details = {
  retryAfterSeconds?: number;
  /** Names of those that stand in the way. */
  services?: string[];
};

/** A refusal the client is meant to understand. How it is delivered is up to the adapter. */
export class RefusedError extends Error {
  readonly code: ErrorCode;
  readonly retryAfterSeconds: number | undefined;
  readonly services: string[] | undefined;

  constructor(code: ErrorCode, { retryAfterSeconds, services }: Details = {}) {
    super(code);
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.services = services;
  }
}
