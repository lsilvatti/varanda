import { serverTestRequestSchema } from "@varanda/contract";
import { Router } from "express";
import type { Servers } from "../../servers/servers.ts";
import { parseBody } from "./errors.ts";

export function createServerRoutes(servers: Servers) {
  const router = Router();

  router.get("/servers/:id/figures", async (request, response) => {
    response.json(await servers.getReport(request.params.id));
  });

  router.post("/server-tests", async (request, response) => {
    response.json(await servers.test(parseBody(serverTestRequestSchema, request.body)));
  });

  return router;
}
