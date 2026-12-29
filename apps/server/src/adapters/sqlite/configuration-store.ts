import { inArray } from "drizzle-orm";
import type { ConfigurationStore } from "../../configuration/ports.ts";
import { readAppearance, writeAppearance } from "./appearance-stores.ts";
import { deletingReplacedImages, usedImageIds } from "./image-store.ts";
import { type AppDatabase, backUp } from "./open-database.ts";
import { readPage, writePage } from "./page-store.ts";
import { image, theme } from "./schema.ts";
import { readSettings, writeSettings } from "./settings-store.ts";

export function createConfigurationStore(
  database: AppDatabase,
  dataDirectory: string,
): ConfigurationStore {
  return {
    async read() {
      return database.transaction((transaction) => ({
        page: readPage(transaction),
        settings: readSettings(transaction),
        appearance: readAppearance(transaction),
        images: transaction
          .select()
          .from(image)
          .where(inArray(image.id, usedImageIds(transaction)))
          .all(),
      }));
    },
    async replace({ page, settings, appearance, images }) {
      backUp(database.$client, dataDirectory);
      database.transaction(
        (transaction) => {
          for (const { id, type, content } of images) {
            const values = { id, type, content: Buffer.from(content) };
            // An image never changes, so one with the same identifier is the same.
            transaction.insert(image).values(values).onConflictDoNothing().run();
          }
          deletingReplacedImages(transaction, () => {
            writePage(transaction, page);
            // They are listed in the order in which they were added.
            transaction.delete(theme).run();
            writeAppearance(transaction, appearance);
            writeSettings(transaction, settings);
          });
        },
        { behavior: "immediate" },
      );
    },
  };
}
