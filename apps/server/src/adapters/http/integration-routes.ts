import {
  type Integrations as IntegrationList,
  integrationTestRequestSchema,
} from "@varanda/contract";
import { Router } from "express";
import type { Integrations } from "../../integrations/integrations.ts";
import { parseBody } from "./errors.ts";

export function createIntegrationRoutes(integrations: Integrations) {
  const router = Router();

  router.get("/integrations", async (_request, response) => {
    response.json({ integrations: await integrations.list() } satisfies IntegrationList);
  });

  router.get("/services/:id/figures", async (request, response) => {
    response.json(await integrations.getReport(request.params.id));
  });

  router.post("/integration-tests", async (request, response) => {
    response.json(await integrations.test(parseBody(integrationTestRequestSchema, request.body)));
  });

  return router;
}
