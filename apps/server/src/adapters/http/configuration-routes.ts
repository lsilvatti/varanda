import { maximumExportBytes } from "@varanda/contract";
import express, { type RequestHandler, Router } from "express";
import type { Configurations } from "../../configuration/configuration.ts";
import { RefusedError } from "../../errors.ts";

/** Reads its own body, which is larger than any other, and only after the login was checked. */
export const importPath = "/import";

export function createConfigurationRoutes(configurations: Configurations) {
  const router = Router();

  router.get("/export", async (_request, response) => {
    // In lines, because people may want to read it.
    const file = JSON.stringify(await configurations.createExport(), null, 2);
    response.attachment("varanda.json").type("json").send(file);
  });

  router.post(importPath, receiveExport, async (request, response) => {
    const result = await configurations.importFile(request.body);
    request.log.info("Configuration imported");
    response.json(result);
  });

  return router;
}

const readExport = express.json({ limit: maximumExportBytes });

const receiveExport: RequestHandler = (request, response, next) =>
  readExport(request, response, (error) =>
    next(error ? new RefusedError("export-not-accepted") : undefined),
  );
