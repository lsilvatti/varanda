import { randomUUID } from "node:crypto";
import {
  type Appearance,
  parseThemeFile,
  type ThemeFile,
  type ThemeRequest,
  themeFileFormat,
} from "@varanda/contract";
import { RefusedError } from "../errors.ts";
import { addTheme } from "./appearance.ts";
import type { AppearanceStore, ImageStore } from "./ports.ts";

type Stores = { appearances: AppearanceStore; images: ImageStore };

/** Only for a Theme the Administrator created. Every installation has the built-in ones. */
export async function createThemeFile(
  { appearances, images }: Stores,
  id: string,
): Promise<ThemeFile> {
  const theme = (await appearances.read()).themes.find((theme) => theme.id === id);
  if (!theme) throw new RefusedError("not-found");
  const { id: _id, background, ...values } = theme;
  if (background.kind !== "image") {
    return { themeFormat: themeFileFormat, theme: { ...values, background } };
  }
  const { imageId, ...options } = background;
  const image = await images.find(imageId);
  if (!image) throw new RefusedError("not-found");
  const content = Buffer.from(image.content).toString("base64");
  return {
    themeFormat: themeFileFormat,
    theme: { ...values, background: { ...options, image: { type: image.type, content } } },
  };
}

/** Adds a Theme with an image of its own. Neither the other Themes nor the choice change. */
export async function importThemeFile(
  { appearances, images }: Stores,
  file: unknown,
): Promise<Appearance> {
  const parsed = parseThemeFile(file);
  if ("refusal" in parsed) throw new RefusedError(parsed.refusal);
  const { background, ...values } = parsed.content.theme;
  return appearances.update(
    addTheme({ ...values, background: await withStoredImage(images, background) }),
  );
}

async function withStoredImage(
  images: ImageStore,
  background: ThemeFile["theme"]["background"],
): Promise<ThemeRequest["background"]> {
  if (background.kind !== "image") return background;
  const { image, ...options } = background;
  const imageId = randomUUID();
  await images.add(imageId, { type: image.type, content: Buffer.from(image.content, "base64") });
  return { ...options, imageId };
}
