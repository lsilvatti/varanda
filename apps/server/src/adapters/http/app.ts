import express, { type RequestHandler } from "express";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import type { AppearanceStore, ImageStore } from "../../appearance/ports.ts";
import type { Auth } from "../../auth/auth.ts";
import type { Editing } from "../../auth/editing.ts";
import type { Configurations } from "../../configuration/configuration.ts";
import { RefusedError } from "../../errors.ts";
import type { Icons } from "../../icons/icons.ts";
import type { CustomIntegrations } from "../../integrations/custom-integrations.ts";
import type { IntegrationDrafts } from "../../integrations/drafts.ts";
import type { Integrations } from "../../integrations/integrations.ts";
import type { Visits } from "../../network/visits.ts";
import type { PageStore } from "../../page/ports.ts";
import type { Servers } from "../../servers/servers.ts";
import type { SettingsStore } from "../../settings/ports.ts";
import type { Monitor } from "../../status/monitor.ts";
import type { Weather } from "../../weather/weather.ts";
import {
  createAppearanceRoutes,
  createPublicAppearanceRoutes,
  themeImportPath,
} from "./appearance-routes.ts";
import { createAuthRoutes, requireAdministrator } from "./auth-routes.ts";
import { createConfigurationRoutes, importPath } from "./configuration-routes.ts";
import { createEditingRoutes, createUnlockRoutes, requireEditing } from "./editing-routes.ts";
import { handleError } from "./errors.ts";
import { createIconRoutes } from "./icon-routes.ts";
import {
  createIntegrationRoutes,
  exampleTestPath,
  integrationImportPath,
} from "./integration-routes.ts";
import { createPageRoutes } from "./page-routes.ts";
import { createServerRoutes } from "./server-routes.ts";
import { createSettingsRoutes } from "./settings-routes.ts";
import { createStatusRoutes } from "./status-routes.ts";
import { createWeatherRoutes } from "./weather-routes.ts";

type Dependencies = {
  auth: Auth;
  editing: Editing;
  visits: Visits;
  pages: PageStore;
  settingsStore: SettingsStore;
  appearances: AppearanceStore;
  images: ImageStore;
  configurations: Configurations;
  icons: Icons;
  monitor: Pick<Monitor, "getStatuses">;
  servers: Servers;
  integrations: Integrations;
  customIntegrations: CustomIntegrations;
  integrationDrafts: IntegrationDrafts;
  weather: Weather;
  /** Rejects when the application cannot do its work. */
  checkHealth: () => Promise<void>;
  webDirectory: string;
  logger: Logger;
};

export function createApp(dependencies: Dependencies) {
  const {
    auth,
    editing,
    visits,
    pages,
    settingsStore,
    appearances,
    images,
    icons,
    monitor,
    servers,
  } = dependencies;
  const { configurations, weather, checkHealth, webDirectory, logger } = dependencies;
  const app = express();
  app.disable("x-powered-by");
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (request) => request.url === "/api/health" },
      // Headers are left out because they carry the session cookie.
      serializers: {
        // What follows the question mark may tell where the Administrator lives.
        req: ({ id, method, url }) => ({ id, method, url: url.split("?")[0] }),
        res: ({ statusCode }) => ({ statusCode }),
      },
    }),
  );

  // Public: container health checks have no session.
  app.get("/api/health", async (_request, response) => {
    await checkHealth();
    response.json({ status: "ok" });
  });

  app.use((_request, response, next) => {
    // Asks search engines to leave Varanda out, when it can be reached from the internet.
    response.set("X-Robots-Tag", "noindex");
    // On an Open Network there is no cookie to keep back, so another site could show Varanda inside
    // it and lead someone to press what they do not see.
    response.set("Content-Security-Policy", "frame-ancestors 'self'");
    next();
  });

  app.use("/api", requireSafeBody, readBody, preventCaching);
  app.use("/api", createAuthRoutes(auth, visits));
  app.use("/api", createPublicAppearanceRoutes(appearances, images));

  // Every API route registered below this line requires login, except on the Open Networks.
  app.use("/api", requireAdministrator(auth, visits));
  app.use("/api", createUnlockRoutes(editing, visits));

  // And, below this one, the Editing Password too, for all that is not about seeing the Page.
  app.use("/api", requireEditing(editing));
  app.use("/api", createEditingRoutes(editing, visits));
  app.use("/api", createPageRoutes(pages, images));
  app.use("/api", createSettingsRoutes(settingsStore, visits));
  app.use("/api", createAppearanceRoutes(appearances, images));
  app.use("/api", createConfigurationRoutes(configurations));
  app.use("/api", createIconRoutes(icons));
  app.use("/api", createStatusRoutes(monitor));
  app.use("/api", createServerRoutes(servers));
  app.use("/api", createIntegrationRoutes(dependencies));
  app.use("/api", createWeatherRoutes(weather));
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
 * text, but ask the server for permission before sending JSON or an image, and Varanda never
 * grants it.
 */
const requireSafeBody: RequestHandler = (request, _response, next) => {
  const mayHaveBody = ["POST", "PUT", "PATCH"].includes(request.method);
  if (
    mayHaveBody &&
    !/^(application\/json|image\/[\w.+-]+)\b/i.test(request.get("Content-Type") ?? "")
  ) {
    throw new RefusedError("invalid-request");
  }
  next();
};

const readJson = express.json({ limit: "1mb" });

const pathsWithOwnBody = [importPath, themeImportPath, integrationImportPath, exampleTestPath];

const readBody: RequestHandler = (request, response, next) =>
  pathsWithOwnBody.includes(request.path) ? next() : readJson(request, response, next);

const preventCaching: RequestHandler = (_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
};
