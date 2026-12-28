import express, { type RequestHandler } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import type { Auth } from "../../auth/auth.ts";
import { RefusedError } from "../../errors.ts";
import type { PageStore } from "../../page/ports.ts";
import { createAuthRoutes, requireAdministrator } from "./auth-routes.ts";
import { handleError } from "./errors.ts";
import { createPageRoutes } from "./page-routes.ts";

type Dependencies = {
  auth: Auth;
  pages: PageStore;
  /** Rejects when the application cannot do its work. */
  checkHealth: () => Promise<void>;
  webDirectory: string;
  logger: Logger;
};

export function createApp({ auth, pages, checkHealth, webDirectory, logger }: Dependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (request) => request.url === "/api/health" },
      // Headers are left out because they carry the session cookie.
      serializers: {
        req: ({ id, method, url }) => ({ id, method, url }),
        res: ({ statusCode }) => ({ statusCode }),
      },
    }),
  );

  // Public: container health checks have no session.
  app.get("/api/health", async (_request, response) => {
    await checkHealth();
    response.json({ status: "ok" });
  });

  app.use("/api", requireJsonBody, express.json(), preventCaching);
  app.use("/api", createAuthRoutes(auth));

  // Every API route registered below this line requires login.
  app.use("/api", requireAdministrator(auth));
  app.use("/api", createPageRoutes(pages));
  app.use("/api", () => {
    throw new RefusedError("not-found");
  });

  app.use(express.static(webDirectory));
  app.get("/{*path}", (_request, response) => {
    response.sendFile("index.html", { root: webDirectory });
  });

  app.use(handleError);
  return app;
}

/**
 * Protects against forged requests from other sites. Browsers let any site send forms and plain
 * text, but ask the server for permission before sending JSON, and Varanda never grants it.
 */
const requireJsonBody: RequestHandler = (request, _response, next) => {
  const mayHaveBody = ["POST", "PUT", "PATCH"].includes(request.method);
  if (mayHaveBody && !/^application\/json\b/i.test(request.get("Content-Type") ?? "")) {
    throw new RefusedError("invalid-request");
  }
  next();
};

const preventCaching: RequestHandler = (_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
};
