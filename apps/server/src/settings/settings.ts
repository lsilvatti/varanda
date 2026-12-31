import { type Settings, usualIntegrationIntervalInSeconds } from "@varanda/contract";
import type { SettingsStore } from "./ports.ts";

export const defaultSettings: Settings = {
  checkIntervalInSeconds: 60,
  integrationIntervalInSeconds: usualIntegrationIntervalInSeconds,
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
