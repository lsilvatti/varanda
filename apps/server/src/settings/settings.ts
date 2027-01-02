import { type Settings, usualIntegrationIntervalInSeconds } from "@varanda/contract";
import type { SettingsStore } from "./ports.ts";

export const defaultSettings: Settings = {
  checkIntervalInSeconds: 60,
  integrationIntervalInSeconds: usualIntegrationIntervalInSeconds,
  searchEngine: "google",
  opensInNewTab: false,
  temperatureUnit: "celsius",
  sizeUnit: "automatic",
  statusShownAs: "text",
  hidesEditingButton: false,
  openNetworks: [],
  trustedProxies: [],
  customJavaScript: [],
};

export async function readSettings(store: Pick<SettingsStore, "read">): Promise<Settings> {
  return (await store.read()) ?? defaultSettings;
}
