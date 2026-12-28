import type { Appearance, ImageType } from "@varanda/contract";

export type AppearanceChange = (appearance: Appearance) => Appearance;

export interface AppearanceStore {
  read(): Promise<Appearance>;
  /**
   * Applies a change, saves the result and returns it. Must be atomic: no other update may happen
   * in between, and nothing is saved when the change throws. Images left without use are deleted.
   */
  update(change: AppearanceChange): Promise<Appearance>;
}

export type Image = { type: ImageType; content: Uint8Array };

export interface ImageStore {
  add(id: string, image: Image): Promise<void>;
  find(id: string): Promise<Image | undefined>;
}
