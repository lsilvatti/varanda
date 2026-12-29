import type { IconListStore } from "../../icons/ports.ts";
import type { AppDatabase } from "./open-database.ts";
import { iconList } from "./schema.ts";

export function createIconListStore(database: AppDatabase): IconListStore {
  return {
    async read() {
      return database
        .select({ icons: iconList.icons, fetchedAt: iconList.fetchedAt })
        .from(iconList)
        .get();
    },
    async save(list) {
      database
        .insert(iconList)
        .values(list)
        .onConflictDoUpdate({ target: iconList.id, set: list })
        .run();
    },
  };
}
