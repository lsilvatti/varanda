import type { IncomingMessage, OutgoingHttpHeaders } from "node:http";
import type { IntegrationFailure } from "@varanda/contract";
import type { Logger } from "pino";
import { routeAddress } from "../integrations/address.ts";
import {
  type Answers,
  type FetchAnswers,
  maximumAnswerBytes,
  type SentKey,
} from "../integrations/ports.ts";
import { IntegrationError } from "../integrations/results.ts";
import { codeOf, isCertificateError, request } from "./http-client.ts";

type Options = { logger: Pick<Logger, "info">; timeoutInMilliseconds?: number };

/**
 * Asks a Service for the routes of its Integration. The key goes along, so nothing outside the
 * address of the Service is ever asked, and a redirect is not followed.
 */
export function createIntegrationRoutes({
  logger,
  timeoutInMilliseconds = 10_000,
}: Options): FetchAnswers {
  return async ({ address, acceptsInvalidCertificate, routes, extraFields, key }) => {
    let path = "";
    let statusCode: number | undefined;
    try {
      // All of them first, so that nothing is asked when one cannot be.
      const urls = routes.map((route) => {
        path = route.path;
        return withKey(routeAddress({ address, path, extraFields }), key);
      });
      const headers = { Accept: "application/json", ...headerFor(key) };
      const answers: Answers = {};
      // One after the other, because several refusals at once can lock an account.
      for (const [index, route] of routes.entries()) {
        path = route.path;
        statusCode = undefined;
        const response = await request(String(urls[index]), {
          acceptsInvalidCertificate,
          timeoutInMilliseconds,
          headers,
        });
        statusCode = response.statusCode;
        answers[route.name] = await readAnswer(response);
      }
      return { isSuccessful: true, answers };
    } catch (error) {
      const reason = reasonOf(error);
      // The path as the definition has it, and never the error itself, which can quote the address.
      const route = path.replace(/\?.*$/s, "");
      const details = { route, reason, statusCode, code: codeOf(error) };
      logger.info(details, "An Integration could not ask its Service");
      return { isSuccessful: false, reason };
    }
  };
}

function withKey(url: URL, key: SentKey) {
  if (key.kind === "query") {
    const query = url.search ? `${url.search}&` : "?";
    url.search = `${query}${key.name}=${encodeURIComponent(key.text)}`;
  }
  return url;
}

const headerFor = (key: SentKey): OutgoingHttpHeaders =>
  key.kind === "header" ? { [key.name]: key.pattern.replace("{key}", () => key.text) } : {};

async function readAnswer(response: IncomingMessage) {
  try {
    const { statusCode = 0 } = response;
    if (statusCode === 401 || statusCode === 403) throw new IntegrationError("wrong-key");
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

function reasonOf(error: unknown): IntegrationFailure {
  if (error instanceof IntegrationError) return error.reason;
  // Characters that fit neither a header nor an address. Only the key has not been checked before.
  if (codeOf(error) === "ERR_INVALID_CHAR" || error instanceof URIError) return "wrong-key";
  return isCertificateError(error) ? "invalid-certificate" : "unreachable";
}
