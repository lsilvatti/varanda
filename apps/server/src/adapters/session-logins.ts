import type { OutgoingHttpHeaders } from "node:http";
import type { SessionLogin } from "@varanda/contract";
import type { Logger } from "pino";
import { z } from "zod";
import { routeAddress } from "../integrations/address.ts";
import type { LogIn, LogInRequest, LogOut } from "../integrations/ports.ts";
import { IntegrationError } from "../integrations/results.ts";
import { request } from "./http-client.ts";
import { failureOf, readAnswer, usualRefusals } from "./integration-answers.ts";

type Program = {
  /** Where the login is sent, below the address of the Service. */
  path: string;
  bodyOf: (credentials: LogInRequest["credentials"]) => object;
  /** Of an answer that has the right shape. Undefined when it lets nobody in. */
  answerSchema: z.ZodType<string | null | undefined>;
  headersFor: (token: string) => OutgoingHttpHeaders;
  /** How it refuses a token. */
  refusals: readonly number[];
  /** What it answers to a token it does not know, and also when something else is wrong. */
  possibleRefusals: readonly number[];
  /** Whether it allows few sessions at a time, so that each has to be ended. */
  countsSessions: boolean;
};

/** Goes into a header, so it cannot have just anything. */
const tokenSchema = z
  .string()
  .max(8000)
  .regex(/^[\x21-\x7e]+$/);

/** The only code of Varanda for one kind of Service. See ADR 0009. */
const programs: Record<SessionLogin, Program> = {
  /** Version 6. It allows 16 sessions, and each ends after 30 minutes without a question. */
  "pi-hole": {
    path: "/api/auth",
    bodyOf: ({ password }) => ({ password }),
    answerSchema: z
      .object({ session: z.object({ valid: z.boolean(), sid: tokenSchema.nullable() }) })
      .transform(({ session: { valid, sid } }) => (valid ? sid : undefined)),
    headersFor: (token) => ({ "X-FTL-SID": token }),
    refusals: usualRefusals,
    possibleRefusals: [],
    countsSessions: true,
  },
  /** Its tokens last a day and cannot be ended. With a second factor it answers without one. */
  "nginx-proxy-manager": {
    path: "/api/tokens",
    bodyOf: ({ email, password }) => ({ identity: email, secret: password }),
    answerSchema: z.union([
      z.object({ token: tokenSchema }).transform(({ token }) => token),
      z.object({ requires_2fa: z.literal(true) }).transform(() => undefined),
    ]),
    headersFor: (token) => ({ Authorization: `Bearer ${token}` }),
    // Since version 2.13 a token that expired is a 400.
    refusals: [400, ...usualRefusals],
    // To a token signed with other keys, as after it was installed again.
    possibleRefusals: [500],
    countsSessions: false,
  },
};

/** What a question needs in order to use a session. */
export function sessionUse(login: SessionLogin, token: string | null) {
  const { headersFor, refusals, possibleRefusals } = programs[login];
  return { headers: token === null ? {} : headersFor(token), refusals, possibleRefusals };
}

type Options = { logger: Pick<Logger, "info">; timeoutInMilliseconds?: number };

/** As with the routes, nothing outside the address of the Service gets the login. */
export function createSessionLogins({ logger, timeoutInMilliseconds = 10_000 }: Options): {
  logIn: LogIn;
  logOut: LogOut;
} {
  return {
    async logIn({ login, address, acceptsInvalidCertificate, credentials }) {
      const { path, bodyOf, answerSchema } = programs[login];
      let statusCode: number | undefined;
      try {
        const response = await request(String(routeAddress({ address, path, extraFields: {} })), {
          method: "POST",
          acceptsInvalidCertificate,
          timeoutInMilliseconds,
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(bodyOf(credentials)),
        });
        statusCode = response.statusCode;
        // Both say with a 400 that a login is wrong or lacks the second factor.
        const answer = parse(await readAnswer(response, [400, ...usualRefusals]));
        const { success, data: token } = answerSchema.safeParse(answer);
        if (!success) throw new IntegrationError("answer-changed");
        if (token === undefined) throw new IntegrationError("wrong-key");
        return { isSuccessful: true, token };
      } catch (error) {
        return failureOf({ logger, path, statusCode, error });
      }
    },

    async logOut({ login, address, acceptsInvalidCertificate, token }) {
      const { path, headersFor, countsSessions } = programs[login];
      if (!countsSessions || token === null) return;
      try {
        const response = await request(String(routeAddress({ address, path, extraFields: {} })), {
          method: "DELETE",
          acceptsInvalidCertificate,
          timeoutInMilliseconds,
          headers: headersFor(token),
        });
        response.destroy();
      } catch {
        // It ends by itself when nobody uses it.
      }
    },
  };
}

function parse(answer: string): unknown {
  try {
    return JSON.parse(answer);
  } catch {
    throw new IntegrationError("not-json");
  }
}
