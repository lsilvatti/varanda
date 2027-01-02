import type { Settings } from "@varanda/contract";
import type { SettingsStore } from "../../settings/ports.ts";
import { readCustomCode, writeCustomCode } from "./custom-code.ts";
import type { AppDatabase, Transaction } from "./open-database.ts";
import { settings } from "./schema.ts";

export function createSettingsStore(database: AppDatabase): SettingsStore {
  return {
    async read() {
      return database.transaction(readSettings);
    },
    async save(values) {
      database.transaction((transaction) => writeSettings(transaction, values), {
        behavior: "immediate",
      });
    },
  };
}

/** Undefined until something is saved. */
export function readSettings(transaction: Transaction): Settings | undefined {
  const saved = transaction
    .select({
      checkIntervalInSeconds: settings.checkIntervalInSeconds,
      integrationIntervalInSeconds: settings.integrationIntervalInSeconds,
      searchEngine: settings.searchEngine,
      opensInNewTab: settings.opensInNewTab,
      temperatureUnit: settings.temperatureUnit,
      sizeUnit: settings.sizeUnit,
      statusShownAs: settings.statusShownAs,
      hidesEditingButton: settings.hidesEditingButton,
      openNetworks: settings.openNetworks,
      trustedProxies: settings.trustedProxies,
    })
    .from(settings)
    .get();
  return (
    saved && {
      ...saved,
      customJavaScript: readCustomCode(transaction, "javascript"),
    }
  );
}

export function writeSettings(transaction: Transaction, changed: Settings) {
  const { customJavaScript, ...values } = changed;
  transaction
    .insert(settings)
    .values(values)
    .onConflictDoUpdate({ target: settings.id, set: values })
    .run();
  writeCustomCode(transaction, "javascript", customJavaScript);
}
