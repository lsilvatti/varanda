import {
  groupsOf,
  type VisitorPage,
  weatherRequestSchema,
  type weatherSchema,
} from "@varanda/contract";
import { Router } from "express";
import type { z } from "zod";
import type { Auth } from "../../auth/auth.ts";
import { RefusedError } from "../../errors.ts";
import type { Integrations } from "../../integrations/integrations.ts";
import type { Visits } from "../../network/visits.ts";
import type { PageStore } from "../../page/ports.ts";
import type { Servers } from "../../servers/servers.ts";
import type { SettingsStore } from "../../settings/ports.ts";
import { readSettings } from "../../settings/settings.ts";
import type { Monitor } from "../../status/monitor.ts";
import {
  integrationForVisitors,
  integrationReportForVisitors,
  pageForVisitors,
  reportForVisitors,
  settingsForVisitors,
} from "../../visitors/visitor-view.ts";
import type { Weather } from "../../weather/weather.ts";
import { readToken } from "./auth-routes.ts";
import { parseBody } from "./errors.ts";
import { originOf } from "./origin.ts";

type Dependencies = {
  auth: Pick<Auth, "isAdministrator">;
  visits: Visits;
  pages: Pick<PageStore, "read">;
  settingsStore: SettingsStore;
  monitor: Pick<Monitor, "getStatuses">;
  servers: Pick<Servers, "getReport">;
  integrations: Pick<Integrations, "getReport" | "list">;
  weather: Pick<Weather, "getForecast">;
};

/**
 * What the Page needs in order to be seen, at the same addresses the Administrator uses. Whatever
 * is not here requires login, and so does all of it outside the Open Networks.
 */
export function createVisitorRoutes(dependencies: Dependencies) {
  const { auth, visits, pages, settingsStore, monitor, servers, integrations, weather } =
    dependencies;
  const router = Router();

  router.use(async (request, _response, next) => {
    const token = readToken(request);
    // A session that ended must be told so, instead of getting less than it asked for.
    const claimsToBeAdministrator = token !== undefined || (await auth.isAdministrator(token));
    if (claimsToBeAdministrator) return next("router");
    const { verdict } = await visits.judge(originOf(request));
    next(verdict === "open" ? undefined : "router");
  });

  router.get("/page", async (_request, response) => {
    const definitions = await integrations.list();
    response.json(pageForVisitors(await pages.read(), definitions) satisfies VisitorPage);
  });

  router.get("/settings", async (_request, response) => {
    response.json(settingsForVisitors(await readSettings(settingsStore)));
  });

  router.get("/statuses", async (_request, response) => {
    response.json(await monitor.getStatuses());
  });

  router.get("/servers/:id/figures", async (request, response) => {
    const { blocks } = await pages.read();
    const server = blocks.find(({ id }) => id === request.params.id);
    if (server?.kind !== "server") throw new RefusedError("not-found");
    response.json(reportForVisitors(await servers.getReport(server.id), server));
  });

  router.get("/services/:id/figures", async (request, response) => {
    const services = groupsOf(await pages.read()).flatMap(({ services }) => services);
    const service = services.find(({ id }) => id === request.params.id);
    if (!service || !integrationForVisitors(service, await integrations.list()))
      throw new RefusedError("not-found");
    response.json(integrationReportForVisitors(await integrations.getReport(service.id)));
  });

  // Of the chosen city alone, so that strangers cannot use this server to ask about others.
  router.get("/weather", async (request, response) => {
    const { latitude, longitude } = parseBody(weatherRequestSchema, request.query);
    const { city } = pageForVisitors(await pages.read(), []).header.weather;
    if (city?.latitude !== latitude || city.longitude !== longitude) {
      throw new RefusedError("not-found");
    }
    const forecast = await weather.getForecast(city);
    response.json({ forecast } satisfies z.infer<typeof weatherSchema>);
  });

  return router;
}
