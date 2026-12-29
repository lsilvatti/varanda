import { groupsOf, pageRequestSchema } from "@varanda/contract";
import { Router } from "express";
import type { ImageStore } from "../../appearance/ports.ts";
import { RefusedError } from "../../errors.ts";
import { replacePage } from "../../page/page.ts";
import type { PageStore } from "../../page/ports.ts";
import { parseBody } from "./errors.ts";

export function createPageRoutes(pages: PageStore, images: ImageStore) {
  const router = Router();

  router.get("/page", async (_request, response) => {
    response.json(await pages.read());
  });

  router.put("/page", async (request, response) => {
    const values = parseBody(pageRequestSchema, request.body);
    const icons = groupsOf(values.after).flatMap(({ services }) =>
      services.map(({ icon }) => icon),
    );
    for (const id of icons.flatMap((icon) => [icon?.imageId, icon?.onDarkImageId])) {
      if (id && !(await images.find(id))) throw new RefusedError("not-found");
    }
    response.json(await pages.update(replacePage(values)));
  });

  return router;
}
