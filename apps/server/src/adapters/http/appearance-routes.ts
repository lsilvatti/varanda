import { randomUUID } from "node:crypto";
import {
  imageTypes,
  maximumImageBytes,
  type ThemeRequest,
  themeChoiceSchema,
  themeRequestSchema,
} from "@varanda/contract";
import express, { type RequestHandler, Router } from "express";
import { addTheme, chooseTheme, deleteTheme, updateTheme } from "../../appearance/appearance.ts";
import type { AppearanceStore, ImageStore } from "../../appearance/ports.ts";
import { RefusedError } from "../../errors.ts";
import { parseBody } from "./errors.ts";

/** Public, because the login screen has the same look as the rest. */
export function createPublicAppearanceRoutes(appearances: AppearanceStore, images: ImageStore) {
  const router = Router();

  router.get("/appearance", async (_request, response) => {
    response.json(await appearances.read());
  });

  router.get("/images/:id", async (request, response) => {
    const image = await images.find(request.params.id);
    if (!image) throw new RefusedError("not-found");
    response
      .set({
        // An image never changes: a new one gets a new address.
        "Cache-Control": "private, max-age=31536000, immutable",
        // An SVG opened by itself is a document, which could otherwise run scripts as Varanda.
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "X-Content-Type-Options": "nosniff",
      })
      .type(image.type)
      .send(Buffer.from(image.content));
  });

  return router;
}

/** Every change answers with the whole updated Appearance. */
export function createAppearanceRoutes(appearances: AppearanceStore, images: ImageStore) {
  const router = Router();

  async function parseTheme(body: unknown): Promise<ThemeRequest> {
    const values = parseBody(themeRequestSchema, body);
    const { background } = values;
    if (background.kind === "image" && !(await images.find(background.imageId))) {
      throw new RefusedError("not-found");
    }
    return values;
  }

  router.put("/theme-choice", async (request, response) => {
    const choice = parseBody(themeChoiceSchema, request.body);
    response.json(await appearances.update(chooseTheme(choice)));
  });

  router.post("/themes", async (request, response) => {
    const values = await parseTheme(request.body);
    response.status(201).json(await appearances.update(addTheme(values)));
  });

  router.put("/themes/:id", async (request, response) => {
    const values = await parseTheme(request.body);
    response.json(await appearances.update(updateTheme(request.params.id, values)));
  });

  router.delete("/themes/:id", async (request, response) => {
    response.json(await appearances.update(deleteTheme(request.params.id)));
  });

  router.post("/images", receiveImage, async (request, response) => {
    const type = imageTypes.find((type) => request.is(type));
    if (!type || !Buffer.isBuffer(request.body)) throw new RefusedError("image-not-accepted");
    const id = randomUUID();
    await images.add(id, { type, content: request.body });
    response.status(201).json({ id });
  });

  return router;
}

const readImage = express.raw({ type: [...imageTypes], limit: maximumImageBytes });

const receiveImage: RequestHandler = (request, response, next) =>
  readImage(request, response, (error) =>
    next(error ? new RefusedError("image-not-accepted") : undefined),
  );
