import { eq, inArray, notInArray } from "drizzle-orm";
import type { ImageStore } from "../../appearance/ports.ts";
import type { AppDatabase, Transaction } from "./open-database.ts";
import { identity, image, service, theme } from "./schema.ts";

export function createImageStore(database: AppDatabase): ImageStore {
  return {
    async add(id, { type, content }) {
      database
        .insert(image)
        .values({ id, type, content: Buffer.from(content) })
        .run();
    },
    async find(id) {
      return database
        .select({ type: image.type, content: image.content })
        .from(image)
        .where(eq(image.id, id))
        .get();
    },
  };
}

/**
 * Deletes the images a change leaves without use. Those never used stay, because someone may have
 * just chosen them in the editor and not saved yet.
 */
export function deletingReplacedImages(transaction: Transaction, change: () => void) {
  const before = usedImageIds(transaction);
  change();
  const after = new Set(usedImageIds(transaction));
  const replaced = before.filter((id) => !after.has(id));
  transaction.delete(image).where(inArray(image.id, replaced)).run();
}

/** For when the server starts: what was chosen before and never saved. */
export function deleteUnusedImages(database: AppDatabase) {
  database.transaction((transaction) => {
    transaction
      .delete(image)
      .where(notInArray(image.id, usedImageIds(transaction)))
      .run();
  });
}

export function usedImageIds(transaction: Transaction) {
  const rows = [
    ...transaction.select({ a: identity.logoId, b: identity.faviconId }).from(identity).all(),
    ...transaction.select({ a: theme.imageId, b: theme.imageId }).from(theme).all(),
    ...transaction
      .select({ a: service.iconImageId, b: service.iconOnDarkImageId })
      .from(service)
      .all(),
  ];
  return rows.flatMap(({ a, b }) => [a, b]).filter((id) => id !== null);
}
