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

  router.get("/icons/:name", async (request, response) => {
    const image = await icons.preview(request.params.name);
    response
      .set({
        "Cache-Control": "private, max-age=604800",
        // An SVG opened by itself is a document, which could otherwise run scripts as Varanda.
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "X-Content-Type-Options": "nosniff",
      })
      .type(image.type)
      .send(Buffer.from(image.content));
  });

  router.post("/icons", async (request, response) => {
    const { name } = parseBody(iconRequestSchema, request.body);
    const stored: z.infer<typeof storedIconSchema> = { imageIds: await icons.store(name) };
    response.status(201).json(stored);
  });

  return router;
}
