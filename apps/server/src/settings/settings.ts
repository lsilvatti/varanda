import type { Settings } from "@varanda/contract";
import type { SettingsStore } from "./ports.ts";

export const defaultSettings: Settings = {
  checkIntervalInSeconds: 60,
  searchEngine: "google",
  opensInNewTab: false,
  temperatureUnit: "celsius",
  openNetworks: [],
  trustedProxies: [],
  customJavaScript: [],
};

export async function readSettings(store: SettingsStore): Promise<Settings> {
  return (await store.read()) ?? defaultSettings;
}
