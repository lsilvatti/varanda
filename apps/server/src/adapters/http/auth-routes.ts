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

  async function getAccess(request: Request, token: string | undefined): Promise<Access> {
    const access = await auth.getAccess(token);
    if (access.state !== "logged-out") return access;
    const { verdict } = await visits.judge(originOf(request));
    return verdict === "open" ? { state: "visitor" } : access;
  }

  router.get("/access", async (request, response) => {
    const token = readToken(request);
    const access = await getAccess(request, token);
    // While it is sent, it asks for the Administrator's answers. See createVisitorRoutes.
    if (token && access.state !== "administrator") {
      response.clearCookie(cookieName, cookieOptions(request));
    }
    response.json(access);
  });

  router.post("/setup", async (request, response) => {
    const token = await auth.setUp(parseBody(setupRequestSchema, request.body));
    request.log.info("Administrator created");
    sendSession(request, response.status(201), token);
  });

  router.post("/session", async (request, response) => {
    const values = parseBody(loginRequestSchema, request.body);
    const token = await auth.logIn(values, await visits.nameCaller(originOf(request)));
    request.log.info("Administrator logged in");
    sendSession(request, response, token);
  });

  router.delete("/session", async (request, response) => {
    await auth.logOut(readToken(request));
    response.clearCookie(cookieName, cookieOptions(request));
    response.json(await getAccess(request, undefined));
  });

  return router;
}

export function requireAdministrator(auth: Auth): RequestHandler {
  return async (request, _response, next) => {
    if (!(await auth.isAdministrator(readToken(request)))) throw new RefusedError("not-logged-in");
    next();
  };
}

function sendSession(request: Request, response: Response, token: string) {
  response.cookie(cookieName, token, { ...cookieOptions(request), maxAge: maximumSessionLifetime });
  response.json({ state: "administrator" } satisfies Access);
}

export const readToken = (request: Request) =>
  parseCookie(request.headers.cookie ?? "")[cookieName];

function cookieOptions(request: Request): CookieOptions {
  // Homelabs often use plain HTTP, where a Secure cookie would make login impossible. Trusting
  // this header is safe here: whoever forges it only restricts their own cookie.
  const isHttps = request.secure || request.get("X-Forwarded-Proto") === "https";
  return { httpOnly: true, sameSite: "strict", secure: isHttps, path: "/" };
}
