import { settingsSchema } from "@varanda/contract";
import { Router } from "express";
import { requirePrivateNetworks, type Visits } from "../../network/visits.ts";
import type { SettingsStore } from "../../settings/ports.ts";
import { readSettings } from "../../settings/settings.ts";
import { parseBody } from "./errors.ts";
import { originOf } from "./origin.ts";

export function createSettingsRoutes(store: SettingsStore, visits: Visits) {
  const router = Router();

  router.get("/settings", async (_request, response) => {
    response.json(await readSettings(store));
  });

  router.put("/settings", async (request, response) => {
    const settings = parseBody(settingsSchema, request.body);
    requirePrivateNetworks(settings);
    await store.save(settings);
    response.json(await readSettings(store));
  });

  router.get("/visit", async (request, response) => {
    response.json(await visits.judge(originOf(request)));
  });

  return router;
}
