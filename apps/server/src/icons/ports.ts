import type { Image } from "../appearance/ports.ts";

export type CollectedIcon = {
  name: string;
  /** Other words for the same thing. */
  aliases: string[];
  /** One, or two when they differ for light and dark surfaces. Only the source can read these. */
  files: string[];
};

/** A public collection of icons. Both reject when it cannot be reached. */
export interface IconSource {
  list(): Promise<CollectedIcon[]>;
  download(file: string): Promise<Image>;
}

export type IconList = { icons: CollectedIcon[]; fetchedAt: Date };

export interface IconListStore {
  read(): Promise<IconList | undefined>;
  /** Replaces the previous one. */
  save(list: IconList): Promise<void>;
}
