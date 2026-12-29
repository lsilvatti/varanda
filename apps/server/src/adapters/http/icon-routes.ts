import { iconRequestSchema, type storedIconSchema } from "@varanda/contract";
import { Router } from "express";
import type { z } from "zod";
import type { Icons } from "../../icons/icons.ts";
import { parseBody } from "./errors.ts";

export function createIconRoutes(icons: Icons) {
  const router = Router();

  router.get("/icons", async (request, response) => {
    const { search } = request.query;
    response.json(await icons.search(typeof search === "string" ? search : ""));
  });

  router.post("/icons", async (request, response) => {
    const { name } = parseBody(iconRequestSchema, request.body);
    const stored: z.infer<typeof storedIconSchema> = { imageIds: await icons.store(name) };
    response.status(201).json(stored);
  });

  return router;
}
