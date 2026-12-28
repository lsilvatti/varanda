import { pageRequestSchema } from "@varanda/contract";
import { Router } from "express";
import { replacePage } from "../../page/page.ts";
import type { PageStore } from "../../page/ports.ts";
import { parseBody } from "./errors.ts";

export function createPageRoutes(pages: PageStore) {
  const router = Router();

  router.get("/page", async (_request, response) => {
    response.json(await pages.read());
  });

  router.put("/page", async (request, response) => {
    const values = parseBody(pageRequestSchema, request.body);
    response.json(await pages.update(replacePage(values)));
  });

  return router;
}
