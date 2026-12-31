import type { IncomingMessage } from "node:http";
import type { IntegrationFailure } from "@varanda/contract";
import type { Logger } from "pino";
import { maximumAnswerBytes } from "../integrations/ports.ts";
import { IntegrationError } from "../integrations/results.ts";
import { codeOf, isCertificateError } from "./http-client.ts";

/** How most programs refuse a key. */
export const usualRefusals: readonly number[] = [401, 403];

/** What a Service answered, as text. Whatever is not an answer is an IntegrationError. */
export async function readAnswer(response: IncomingMessage, refusals = usualRefusals) {
  try {
    const { statusCode = 0 } = response;
    if (refusals.includes(statusCode)) throw new IntegrationError("wrong-key");
    if (statusCode === 408 || statusCode === 429) throw new IntegrationError("busy");
    // The Service is running, so what was asked is wrong. A 5xx can also be a proxy in front of it.
    if (statusCode >= 400 && statusCode < 500) throw new IntegrationError("route-refused");
    if (statusCode < 200 || statusCode > 299) throw new IntegrationError("unreachable");

    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of response) {
      bytes += chunk.length;
      if (bytes > maximumAnswerBytes) throw new IntegrationError("answer-too-large");
      chunks.push(chunk);
    }
    const answer = new TextDecoder().decode(Buffer.concat(chunks));
    // A page. Whatever else is not JSON is noticed by whoever reads it.
    if (/^\s*</.test(answer)) throw new IntegrationError("not-json");
    return answer;
  } finally {
    response.destroy();
  }
}

type Failure = {
  logger: Pick<Logger, "info">;
  /** As the definition has it. */
  path: string;
  statusCode: number | undefined;
  error: unknown;
};

/** Never logs the error itself, which can quote the address. */
export function failureOf({ logger, path, statusCode, error }: Failure) {
  const reason = reasonOf(error);
  const route = path.replace(/\?.*$/s, "");
  const details = { route, reason, statusCode, code: codeOf(error) };
  logger.info(details, "An Integration could not ask its Service");
  return { isSuccessful: false as const, reason };
}

function reasonOf(error: unknown): IntegrationFailure {
  if (error instanceof IntegrationError) return error.reason;
  // Characters that fit neither a header nor an address. Only the key has not been checked before.
  if (codeOf(error) === "ERR_INVALID_CHAR" || error instanceof URIError) return "wrong-key";
  return isCertificateError(error) ? "invalid-certificate" : "unreachable";
}
