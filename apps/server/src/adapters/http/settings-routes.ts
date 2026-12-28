import { settingsSchema } from "@varanda/contract";
import { Router } from "express";
import type { SettingsStore } from "../../settings/ports.ts";
import { readSettings } from "../../settings/settings.ts";
import { parseBody } from "./errors.ts";

export function createSettingsRoutes(store: SettingsStore) {
  const router = Router();

  router.get("/settings", async (_request, response) => {
    response.json(await readSettings(store));
  });

  router.put("/settings", async (request, response) => {
    await store.save(parseBody(settingsSchema, request.body));
    response.json(await readSettings(store));
  });

  return router;
}
