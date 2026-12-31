import { sql } from "drizzle-orm";
import { createAppearanceStore } from "./appearance-stores.ts";
import { createAdministratorStore, createSessionStore } from "./auth-stores.ts";
import { createConfigurationStore } from "./configuration-store.ts";
import { createCustomIntegrationStore } from "./custom-integration-store.ts";
import { createIconListStore } from "./icon-list-store.ts";
import { createImageStore, deleteUnusedImages } from "./image-store.ts";
import { createIntegrationStore } from "./integration-store.ts";
import { openDatabase } from "./open-database.ts";
import { createPageStore } from "./page-store.ts";
import { createServerStore } from "./server-store.ts";
import { createSettingsStore } from "./settings-store.ts";
import { createStatusStore } from "./status-store.ts";

/** Everything Varanda stores, kept in one SQLite file. */
export function openSqliteStorage(dataDirectory: string) {
  const database = openDatabase({ dataDirectory });
  deleteUnusedImages(database);
  return {
    administrators: createAdministratorStore(database),
    sessionStore: createSessionStore(database),
    pages: createPageStore(database),
    serverStore: createServerStore(database),
    integrationStore: createIntegrationStore(database),
    customIntegrationStore: createCustomIntegrationStore(database),
    settingsStore: createSettingsStore(database),
    statusStore: createStatusStore(database),
    appearances: createAppearanceStore(database),
    images: createImageStore(database),
    configurationStore: createConfigurationStore(database, dataDirectory),
    iconListStore: createIconListStore(database),
    async checkHealth() {
      database.get(sql`SELECT 1`);
    },
    close() {
      database.$client.close();
    },
  };
}
