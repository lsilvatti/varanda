import * as http from "node:http";
import * as https from "node:https";
import type { CheckTarget, RunCheck } from "../status/ports.ts";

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

// Node's fetch cannot accept an invalid certificate for a single request, unlike this API.
function requestStatus({ address, acceptsInvalidCertificate }: CheckTarget, timeout: number) {
  return new Promise<number>((resolve, reject) => {
    const url = new URL(address);
    const options = {
      agent: false,
      headers: { "User-Agent": "Varanda" },
      rejectUnauthorized: !acceptsInvalidCertificate,
      signal: AbortSignal.timeout(timeout),
    };
    const request = (url.protocol === "https:" ? https : http).get(url, options, (response) => {
      resolve(response.statusCode ?? 0);
      // The status is enough, so the body is not downloaded.
      response.destroy();
    });
    request.on("error", reject);
  });
}
