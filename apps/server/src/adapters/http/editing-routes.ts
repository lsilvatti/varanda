import {
  type EditingState,
  type EditingToken,
  editingHeader,
  editingPasswordRequestSchema,
  editingRequestSchema,
} from "@varanda/contract";
import { type Request, type RequestHandler, Router } from "express";
import type { Editing } from "../../auth/editing.ts";
import { RefusedError } from "../../errors.ts";
import type { Visits } from "../../network/visits.ts";
import { parseBody } from "./errors.ts";
import { originOf } from "./origin.ts";

/** All that the Page needs in order to be seen. */
const readablePaths = [
  /^\/(page|settings|statuses|integrations|weather)$/,
  /^\/(servers|services)\/[^/]+\/figures$/,
];

/**
 * Refuses whatever is not about seeing the Page until the Editing Password is given. A new route is
 * therefore locked unless it is listed above.
 */
export function requireEditing(editing: Editing): RequestHandler {
  return async (request, _response, next) => {
    const isForSeeing =
      request.method === "GET" && readablePaths.some((path) => path.test(request.path));
    if (!isForSeeing && !(await editing.isUnlocked(readEditingToken(request)))) {
      throw new RefusedError("editing-locked");
    }
    next();
  };
}

/** Registered above `requireEditing`, because it is how editing is unlocked. */
export function createUnlockRoutes(editing: Editing, visits: Visits) {
  const router = Router();

  router.post("/editing", async (request, response) => {
    const { password } = parseBody(editingRequestSchema, request.body);
    const token = await editing.unlock(password, await visits.nameCaller(originOf(request)));
    request.log.info("Editing unlocked");
    response.status(201).json({ token } satisfies EditingToken);
  });

  return router;
}

export function createEditingRoutes(editing: Editing, visits: Visits) {
  const router = Router();

  router.get("/editing", async (_request, response) => {
    response.json({ hasOwnPassword: await editing.hasOwnPassword() } satisfies EditingState);
  });

  router.delete("/editing", async (request, response) => {
    await editing.lock(readEditingToken(request));
    response.json({});
  });

  router.put("/editing/password", async (request, response) => {
    const values = parseBody(editingPasswordRequestSchema, request.body);
    const caller = await visits.nameCaller(originOf(request));
    const token = await editing.changePassword(values, caller);
    request.log.info("Editing Password changed");
    response.json({ token } satisfies EditingToken);
  });

  return router;
}

/** In a header and not in a cookie, so that it ends with the page and no other site can send it. */
const readEditingToken = (request: Request) => request.get(editingHeader);
