import { sql } from "drizzle-orm";
import { createAppearanceStore, createImageStore } from "./appearance-stores.ts";
import { createAdministratorStore, createSessionStore } from "./auth-stores.ts";
import { openDatabase } from "./open-database.ts";
import { createPageStore } from "./page-store.ts";
import { createSettingsStore } from "./settings-store.ts";
import { createStatusStore } from "./status-store.ts";

/** Everything Varanda stores, kept in one SQLite file. */
export function openSqliteStorage(dataDirectory: string) {
  const database = openDatabase({ dataDirectory });
  return {
    administrators: createAdministratorStore(database),
    sessionStore: createSessionStore(database),
    pages: createPageStore(database),
    settingsStore: createSettingsStore(database),
    statusStore: createStatusStore(database),
    appearances: createAppearanceStore(database),
    images: createImageStore(database),
    async checkHealth() {
      database.get(sql`SELECT 1`);
    },
    close() {
      database.$client.close();
    },
  };
}
