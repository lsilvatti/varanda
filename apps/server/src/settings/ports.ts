import type { Settings } from "@varanda/contract";

export interface SettingsStore {
  /** Returns undefined until something is saved. */
  read(): Promise<Settings | undefined>;
  save(settings: Settings): Promise<void>;
}
