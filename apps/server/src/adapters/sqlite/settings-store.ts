import type { SettingsStore } from "../../settings/ports.ts";
import type { AppDatabase } from "./open-database.ts";
import { settings } from "./schema.ts";

export function createSettingsStore(database: AppDatabase): SettingsStore {
  return {
    async read() {
      return database
        .select({
          checkIntervalInSeconds: settings.checkIntervalInSeconds,
          searchEngine: settings.searchEngine,
          opensInNewTab: settings.opensInNewTab,
          customJavaScript: settings.customJavaScript,
        })
        .from(settings)
        .get();
    },
    async save(values) {
      database
        .insert(settings)
        .values(values)
        .onConflictDoUpdate({ target: settings.id, set: values })
        .run();
    },
  };
}
