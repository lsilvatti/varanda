import { sql } from "drizzle-orm";
import express, { type RequestHandler } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import { createAuthRoutes, requireAdministrator } from "./auth/routes.ts";
import type { AppDatabase } from "./database/open-database.ts";
import { handleError, RequestError } from "./errors.ts";

type Dependencies = {
  database: AppDatabase;
  webDirectory: string;
  logger: Logger;
  setupCode: string;
};

export function createApp({ database, webDirectory, logger, setupCode }: Dependencies) {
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
  app.get("/api/health", (_request, response) => {
    database.get(sql`SELECT 1`);
    response.json({ status: "ok" });
  });

  app.use("/api", requireJsonBody, express.json(), preventCaching);
  app.use("/api", createAuthRoutes({ database, setupCode }));

  // Every API route registered below this line requires login.
  app.use("/api", requireAdministrator(database));
  app.use("/api", () => {
    throw new RequestError(404, "not-found");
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
    throw new RequestError(400, "invalid-request");
  }
  next();
};

const preventCaching: RequestHandler = (_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
};
