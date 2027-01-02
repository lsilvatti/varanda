import { type Access, loginRequestSchema, setupRequestSchema } from "@varanda/contract";
import { parseCookie } from "cookie";
import {
  type CookieOptions,
  type Request,
  type RequestHandler,
  type Response,
  Router,
} from "express";
import type { Auth } from "../../auth/auth.ts";
import { maximumSessionLifetime } from "../../auth/sessions.ts";
import { RefusedError } from "../../errors.ts";
import type { Visits } from "../../network/visits.ts";
import { parseBody } from "./errors.ts";
import { originOf } from "./origin.ts";

export const cookieName = "varanda_session";

/** Everything here is public: these routes are how someone becomes the Administrator. */
export function createAuthRoutes(auth: Auth, visits: Visits) {
  const router = Router();
  const readAccess = createAccessReader(auth, visits);

  async function sendSession(request: Request, response: Response, token: string) {
    const options = { ...cookieOptions(request), maxAge: maximumSessionLifetime };
    response.cookie(cookieName, token, options);
    response.json(await readAccess(request, token));
  }

  router.get("/access", async (request, response) => {
    const token = readToken(request);
    // The session ended, so there is no reason to keep sending it.
    if (token && !(await auth.isAdministrator(token))) {
      response.clearCookie(cookieName, cookieOptions(request));
    }
    response.json(await readAccess(request, token));
  });

  router.post("/setup", async (request, response) => {
    const token = await auth.setUp(parseBody(setupRequestSchema, request.body));
    request.log.info("Administrator created");
    await sendSession(request, response.status(201), token);
  });

  router.post("/session", async (request, response) => {
    const values = parseBody(loginRequestSchema, request.body);
    const token = await auth.logIn(values, await visits.nameCaller(originOf(request)));
    request.log.info("Administrator logged in");
    await sendSession(request, response, token);
  });

  router.delete("/session", async (request, response) => {
    await auth.logOut(readToken(request));
    response.clearCookie(cookieName, cookieOptions(request));
    response.json(await readAccess(request, undefined));
  });

  return router;
}

/** Refuses whoever neither logged in nor comes from an Open Network. */
export function requireAdministrator(auth: Auth, visits: Visits): RequestHandler {
  const readAccess = createAccessReader(auth, visits);
  return async (request, _response, next) => {
    const { state } = await readAccess(request, readToken(request));
    if (state !== "administrator") throw new RefusedError("not-logged-in");
    next();
  };
}

/** The one place that decides who is the Administrator. The password is created before anything. */
function createAccessReader(auth: Auth, visits: Visits) {
  return async (request: Request, token: string | undefined): Promise<Access> => {
    const state = await auth.getState(token);
    if (state === "needs-setup") return { state, canLogOut: false };
    const { verdict } = await visits.judge(originOf(request));
    if (verdict === "open") return { state: "administrator", canLogOut: false };
    return { state, canLogOut: state === "administrator" };
  };
}

const readToken = (request: Request) => parseCookie(request.headers.cookie ?? "")[cookieName];

function cookieOptions(request: Request): CookieOptions {
  // Homelabs often use plain HTTP, where a Secure cookie would make login impossible. Trusting
  // this header is safe here: whoever forges it only restricts their own cookie.
  const isHttps = request.secure || request.get("X-Forwarded-Proto") === "https";
  return { httpOnly: true, sameSite: "strict", secure: isHttps, path: "/" };
}
