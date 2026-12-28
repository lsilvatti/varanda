import { Router } from "express";
import type { Monitor } from "../../status/monitor.ts";

export function createStatusRoutes(monitor: Pick<Monitor, "getStatuses">) {
  const router = Router();

  router.get("/statuses", async (_request, response) => {
    response.json(await monitor.getStatuses());
  });

  return router;
}
