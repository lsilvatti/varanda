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
import { parseBody } from "./errors.ts";

export const cookieName = "varanda_session";

/** Everything here is public: these routes are how someone becomes the Administrator. */
export function createAuthRoutes(auth: Auth) {
  const router = Router();

  router.get("/access", async (request, response) => {
    response.json(await auth.getAccess(readToken(request)));
  });

  router.post("/setup", async (request, response) => {
    const token = await auth.setUp(parseBody(setupRequestSchema, request.body));
    request.log.info("Administrator created");
    sendSession(request, response.status(201), token);
  });

  router.post("/session", async (request, response) => {
    const token = await auth.logIn(parseBody(loginRequestSchema, request.body));
    request.log.info("Administrator logged in");
    sendSession(request, response, token);
  });

  router.delete("/session", async (request, response) => {
    await auth.logOut(readToken(request));
    response.clearCookie(cookieName, cookieOptions(request));
    response.json(await auth.getAccess(undefined));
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

const readToken = (request: Request) => parseCookie(request.headers.cookie ?? "")[cookieName];

function cookieOptions(request: Request): CookieOptions {
  // Homelabs often use plain HTTP, where a Secure cookie would make login impossible. Trusting
  // this header is safe here: whoever forges it only restricts their own cookie.
  const isHttps = request.secure || request.get("X-Forwarded-Proto") === "https";
  return { httpOnly: true, sameSite: "strict", secure: isHttps, path: "/" };
}
