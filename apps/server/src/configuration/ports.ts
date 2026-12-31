import type { Appearance, Page, Settings, StoredIntegration } from "@varanda/contract";
import type { Image } from "../appearance/ports.ts";

export type Configuration = {
  page: Page;
  settings: Settings;
  appearance: Appearance;
  /** The Administrator's own. */
  integrations: StoredIntegration[];
  /** Those in use. */
  images: (Image & { id: string })[];
};

export interface ConfigurationStore {
  /** All of it as it was at one moment. The Settings are undefined until something is saved. */
  read(): Promise<Omit<Configuration, "settings"> & { settings: Settings | undefined }>;
  /**
   * Leaves nothing of the previous one, after copying the whole database to a safe place. Must be
   * atomic: when anything fails, nothing changes.
   */
  replace(configuration: Configuration): Promise<void>;
}
