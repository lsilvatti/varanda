import {
  groupRequestSchema,
  newGroupRequestSchema,
  pageOrderSchema,
  pageRequestSchema,
  serviceRequestSchema,
} from "@varanda/contract";
import { Router } from "express";
import {
  addGroup,
  addService,
  arrangePage,
  deleteGroup,
  deleteService,
  replacePage,
  updateGroup,
  updateService,
} from "../../page/page.ts";
import type { PageStore } from "../../page/ports.ts";
import { parseBody } from "./errors.ts";

/** Every change answers with the whole updated Page, which is small and saves a second request. */
export function createPageRoutes(pages: PageStore) {
  const router = Router();

  router.get("/page", async (_request, response) => {
    response.json(await pages.read());
  });

  router.put("/page", async (request, response) => {
    const values = parseBody(pageRequestSchema, request.body);
    response.json(await pages.update(replacePage(values)));
  });

  router.put("/page/order", async (request, response) => {
    const order = parseBody(pageOrderSchema, request.body);
    response.json(await pages.update(arrangePage(order)));
  });

  router.post("/groups", async (request, response) => {
    const values = parseBody(newGroupRequestSchema, request.body);
    response.status(201).json(await pages.update(addGroup(values)));
  });

  router.put("/groups/:id", async (request, response) => {
    const values = parseBody(groupRequestSchema, request.body);
    response.json(await pages.update(updateGroup(request.params.id, values)));
  });

  router.delete("/groups/:id", async (request, response) => {
    response.json(await pages.update(deleteGroup(request.params.id)));
  });

  router.post("/services", async (request, response) => {
    const values = parseBody(serviceRequestSchema, request.body);
    response.status(201).json(await pages.update(addService(values)));
  });

  router.put("/services/:id", async (request, response) => {
    const values = parseBody(serviceRequestSchema, request.body);
    response.json(await pages.update(updateService(request.params.id, values)));
  });

  router.delete("/services/:id", async (request, response) => {
    response.json(await pages.update(deleteService(request.params.id)));
  });

  return router;
}
