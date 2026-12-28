import { sql } from "drizzle-orm";
import express, { type ErrorRequestHandler } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import type { AppDatabase } from "./database/open-database.ts";
import { getInstallation } from "./installation.ts";

type Dependencies = { database: AppDatabase; webDirectory: string; logger: Logger };

export function createApp({ database, webDirectory, logger }: Dependencies) {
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

  // Public: the web app needs it to choose between setup and login.
  app.get("/api/installation", (_request, response) => {
    response.json(getInstallation(database));
  });

  app.use("/api", (_request, response) => {
    response.status(404).json({ error: "not-found" });
  });

  app.use(express.static(webDirectory));
  app.get("/{*path}", (_request, response) => {
    response.sendFile("index.html", { root: webDirectory });
  });

  app.use(handleError);
  return app;
}

const handleError: ErrorRequestHandler = (error, request, response, next) => {
  if (response.headersSent) return next(error);
  request.log.error({ err: error }, "Request failed");
  response.status(500).json({ error: "internal-error" });
};
