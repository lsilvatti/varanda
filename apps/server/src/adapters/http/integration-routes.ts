import {
  type Integrations as IntegrationList,
  integrationCopyRequestSchema,
  integrationDraftTestRequestSchema,
  integrationExampleTestRequestSchema,
  integrationTestRequestSchema,
  maximumIntegrationFileBytes,
  maximumRoutes,
} from "@varanda/contract";
import express, { Router } from "express";
import type { CustomIntegrations } from "../../integrations/custom-integrations.ts";
import type { IntegrationDrafts } from "../../integrations/drafts.ts";
import type { Integrations } from "../../integrations/integrations.ts";
import { maximumAnswerBytes } from "../../integrations/ports.ts";
import { parseBody } from "./errors.ts";
import { receiveJsonFile } from "./file-body.ts";

type Dependencies = {
  integrations: Integrations;
  customIntegrations: CustomIntegrations;
  integrationDrafts: IntegrationDrafts;
};

/** Reads its own body, which may hold whole answers, and only after the login was checked. */
export const exampleTestPath = "/integration-example-tests";
/** Reads its own body too, with the limit of an Integration File. */
export const integrationImportPath = "/integrations/import";

const receiveIntegrationFile = receiveJsonFile(maximumIntegrationFileBytes, {
  tooLarge: "integration-file-too-large",
  notAccepted: "integration-file-not-accepted",
});

export function createIntegrationRoutes(dependencies: Dependencies) {
  const { integrations, customIntegrations, integrationDrafts } = dependencies;
  const router = Router();

  router.get("/integrations", async (_request, response) => {
    response.json({ integrations: await integrations.list() } satisfies IntegrationList);
  });

  router.post("/integrations", async (request, response) => {
    response.status(201).json(await customIntegrations.create(request.body));
  });

  router.post(integrationImportPath, receiveIntegrationFile, async (request, response) => {
    response.status(201).json(await customIntegrations.importFile(request.body));
  });

  router.get("/integrations/:id/export", async (request, response) => {
    const file = await customIntegrations.exportFile(request.params.id);
    // In lines, because people may want to read it before sharing it.
    response
      .attachment("varanda-integration.json")
      .type("json")
      .send(JSON.stringify(file, null, 2));
  });

  router.put("/integrations/:id", async (request, response) => {
    response.json(await customIntegrations.edit(request.params.id, request.body));
  });

  router.post("/integrations/:id/duplicate", async (request, response) => {
    const { name } = parseBody(integrationCopyRequestSchema, request.body);
    response.status(201).json(await customIntegrations.duplicate(request.params.id, name));
  });

  router.delete("/integrations/:id", async (request, response) => {
    await customIntegrations.remove(request.params.id);
    response.json({});
  });

  router.get("/services/:id/figures", async (request, response) => {
    response.json(await integrations.getReport(request.params.id));
  });

  router.post("/integration-tests", async (request, response) => {
    response.json(await integrations.test(parseBody(integrationTestRequestSchema, request.body)));
  });

  router.post("/integration-draft-tests", async (request, response) => {
    const draft = parseBody(integrationDraftTestRequestSchema, request.body);
    response.json(await integrationDrafts.test(draft));
  });

  router.post(exampleTestPath, readExample, async (request, response) => {
    const example = parseBody(integrationExampleTestRequestSchema, request.body);
    response.json(await integrationDrafts.evaluate(example));
  });

  return router;
}

/** Room for the largest answer of each route. JSON inside JSON takes up to twice its size. */
const readExample = express.json({ limit: 2 * maximumRoutes * maximumAnswerBytes + 100_000 });
