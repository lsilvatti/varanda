import type { OutgoingHttpHeaders } from "node:http";
import type { Logger } from "pino";
import { routeAddress } from "../integrations/address.ts";
import type { Answers, FetchAnswers, SentKey } from "../integrations/ports.ts";
import { request } from "./http-client.ts";
import { failureOf, readAnswer } from "./integration-answers.ts";
import { sessionUse } from "./session-logins.ts";

type Options = { logger: Pick<Logger, "info">; timeoutInMilliseconds?: number };

/**
 * Asks a Service for the routes of its Integration. The key or token goes along, so nothing outside
 * the address of the Service is ever asked, and a redirect is not followed.
 */
export function createIntegrationRoutes({
  logger,
  timeoutInMilliseconds = 10_000,
}: Options): FetchAnswers {
  return async ({ address, acceptsInvalidCertificate, routes, extraFields, key }) => {
    let path = "";
    let statusCode: number | undefined;
    const session = key.kind === "session" ? sessionUse(key.login, key.token) : undefined;
    try {
      // All of them first, so that nothing is asked when one cannot be.
      const urls = routes.map((route) => {
        path = route.path;
        return withKey(routeAddress({ address, path, extraFields }), key);
      });
      const headers = {
        Accept: "application/json",
        ...(session ? session.headers : headerFor(key)),
      };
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
        answers[route.name] = await readAnswer(response, session?.refusals);
      }
      return { isSuccessful: true, answers };
    } catch (error) {
      const failure = failureOf({ logger, path, statusCode, error });
      const canBeRefusal = statusCode && session?.possibleRefusals.includes(statusCode);
      return canBeRefusal ? { ...failure, canBeRefusal } : failure;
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
