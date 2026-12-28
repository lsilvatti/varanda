import { type Access, loginRequestSchema, setupRequestSchema } from "@varanda/contract";
import { parseCookie } from "cookie";
import {
  type CookieOptions,
  type Request,
  type RequestHandler,
  type Response,
  Router,
} from "express";
import type { AppDatabase } from "../database/open-database.ts";
import { parseBody, RequestError } from "../errors.ts";
import { createAdministrator, hasAdministrator, isAdministratorPassword } from "./administrator.ts";
import { createAttemptLimit } from "./attempt-limit.ts";
import { endSession, isSessionActive, maximumLifetime, startSession } from "./sessions.ts";
import { isSameSetupCode } from "./setup-code.ts";

const cookieName = "varanda_session";

type Dependencies = { database: AppDatabase; setupCode: string };

/** Everything here is public: these routes are how someone becomes the Administrator. */
export function createAuthRoutes({ database, setupCode }: Dependencies) {
  const router = Router();
  const loginAttempts = createAttemptLimit();

  function logIn(request: Request, response: Response) {
    const token = startSession(database);
    response.cookie(cookieName, token, { ...cookieOptions(request), maxAge: maximumLifetime });
    response.json({ state: "administrator" } satisfies Access);
  }

  router.get("/access", (request, response) => {
    response.json({ state: getAccessState(database, request) } satisfies Access);
  });

  router.post("/setup", async (request, response) => {
    const body = parseBody(setupRequestSchema, request.body);
    if (hasAdministrator(database)) throw new RequestError(409, "already-set-up");
    if (!isSameSetupCode(body.setupCode, setupCode)) {
      request.log.warn("Setup refused: wrong Setup Code");
      throw new RequestError(403, "wrong-setup-code");
    }
    if (!(await createAdministrator(database, body.password))) {
      throw new RequestError(409, "already-set-up");
    }
    request.log.info("Administrator created");
    response.status(201);
    logIn(request, response);
  });

  router.post("/session", async (request, response) => {
    const { password } = parseBody(loginRequestSchema, request.body);
    const secondsToWait = loginAttempts.register();
    if (secondsToWait > 0) {
      request.log.warn("Login refused: too many attempts");
      response.set("Retry-After", String(secondsToWait));
      throw new RequestError(429, "too-many-attempts");
    }
    if (!(await isAdministratorPassword(database, password))) {
      request.log.warn("Login refused: wrong password");
      throw new RequestError(401, "wrong-password");
    }
    loginAttempts.reset();
    request.log.info("Administrator logged in");
    logIn(request, response);
  });

  router.delete("/session", (request, response) => {
    const token = readToken(request);
    if (token) endSession(database, token);
    response.clearCookie(cookieName, cookieOptions(request));
    response.json({ state: getAccessState(database, request) } satisfies Access);
  });

  return router;
}

export function requireAdministrator(database: AppDatabase): RequestHandler {
  return (request, _response, next) => {
    if (!isLoggedIn(database, request)) throw new RequestError(401, "not-logged-in");
    next();
  };
}

function getAccessState(database: AppDatabase, request: Request): Access["state"] {
  if (!hasAdministrator(database)) return "needs-setup";
  return isLoggedIn(database, request) ? "administrator" : "logged-out";
}

function isLoggedIn(database: AppDatabase, request: Request) {
  const token = readToken(request);
  return token !== undefined && isSessionActive(database, token);
}

const readToken = (request: Request) => parseCookie(request.headers.cookie ?? "")[cookieName];

function cookieOptions(request: Request): CookieOptions {
  // Homelabs often use plain HTTP, where a Secure cookie would make login impossible. Trusting
  // this header is safe here: whoever forges it only restricts their own cookie.
  const isHttps = request.secure || request.get("X-Forwarded-Proto") === "https";
  return { httpOnly: true, sameSite: "strict", secure: isHttps, path: "/" };
}
