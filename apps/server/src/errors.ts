import type { ErrorCode } from "@varanda/contract";

/** A refusal the client is meant to understand. How it is delivered is up to the adapter. */
export class RefusedError extends Error {
  readonly code: ErrorCode;
  readonly retryAfterSeconds: number | undefined;

  constructor(code: ErrorCode, { retryAfterSeconds }: { retryAfterSeconds?: number } = {}) {
    super(code);
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
