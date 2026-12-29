import type { CheckTarget, RunCheck } from "../status/ports.ts";
import { request } from "./http-client.ts";

/** Any answer below 500 counts: even a 401 or 404 proves that the server is working. */
export function createHttpCheck({ timeoutInMilliseconds = 10_000 } = {}): RunCheck {
  return async (target) => {
    const start = performance.now();
    try {
      const status = await requestStatus(target, timeoutInMilliseconds);
      if (status >= 500) return { isReachable: false };
      return { isReachable: true, latencyInMilliseconds: Math.round(performance.now() - start) };
    } catch {
      return { isReachable: false };
    }
  };
}

async function requestStatus({ address, ...options }: CheckTarget, timeoutInMilliseconds: number) {
  const response = await request(address, { ...options, timeoutInMilliseconds });
  // The status is enough, so the body is not downloaded.
  response.destroy();
  return response.statusCode ?? 0;
}
