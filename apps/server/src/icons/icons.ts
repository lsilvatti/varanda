import { randomUUID } from "node:crypto";
import type { IconSearch } from "@varanda/contract";
import type { ImageStore } from "../appearance/ports.ts";
import { RefusedError } from "../errors.ts";
import type { CollectedIcon, IconListStore, IconSource } from "./ports.ts";

const day = 24 * 60 * 60 * 1000;
const refreshAfter = 7 * day;
const maximumResults = 20;

type Dependencies = {
  iconSource: IconSource;
  iconListStore: IconListStore;
  images: ImageStore;
  clock: () => Date;
};

export type Icons = ReturnType<typeof createIcons>;

/**
 * Searches a copy of the list, so that what is typed stays inside Varanda. Only the list and the
 * chosen icons are ever requested.
 */
export function createIcons({ iconSource, iconListStore, images, clock }: Dependencies) {
  let pending: Promise<CollectedIcon[]> | undefined;
  let retryAt = 0;

  /** One request at a time, however many searches are waiting for it. */
  function load() {
    pending ??= loadList().finally(() => {
      pending = undefined;
    });
    return pending;
  }

  async function loadList() {
    const saved = await iconListStore.read();
    const now = clock();
    const isFresh = saved && now.getTime() - saved.fetchedAt.getTime() < refreshAfter;
    if (isFresh || (saved && now.getTime() < retryAt)) return saved.icons;
    try {
      const icons = await iconSource.list();
      await iconListStore.save({ icons, fetchedAt: now });
      return icons;
    } catch {
      if (!saved) throw new RefusedError("icons-unreachable");
      // An old list still serves. Waiting for a failure on every search would not.
      retryAt = now.getTime() + day;
      return saved.icons;
    }
  }

  return {
    async search(text: string): Promise<IconSearch> {
      const wanted = simplified(text);
      if (!wanted) return { exact: null, names: [] };
      const found = (await load())
        .map((icon) => ({ name: icon.name, rank: rankOf(icon, wanted) }))
        .filter(({ rank }) => rank < ranks.none)
        .sort((a, b) => a.rank - b.rank || a.name.length - b.name.length);
      const [first, second] = found;
      const isExact =
        first?.rank === ranks.name || (first?.rank === ranks.alias && second?.rank !== ranks.alias);
      return {
        exact: first && isExact ? first.name : null,
        names: found.slice(0, maximumResults).map(({ name }) => name),
      };
    },

    /** Keeps a copy, so that the Page never depends on the collection. */
    async store(name: string) {
      const icon = (await load()).find((icon) => icon.name === name);
      if (!icon) throw new RefusedError("not-found");
      const results = await Promise.allSettled(icon.files.map((file) => iconSource.download(file)));
      // The collection sometimes lists a second one that it does not have.
      const downloaded = results.filter((result) => result.status === "fulfilled");
      if (downloaded.length === 0) throw new RefusedError("icons-unreachable");
      return Promise.all(
        downloaded.map(async ({ value }) => {
          const id = randomUUID();
          await images.add(id, value);
          return id;
        }),
      );
    },
  };
}

const ranks = {
  name: 0,
  alias: 1,
  firstWord: 2,
  startOfName: 3,
  partOfName: 4,
  partOfAlias: 5,
  none: 6,
};

function rankOf({ name, aliases }: CollectedIcon, wanted: string) {
  const [own, others] = [simplified(name), aliases.map(simplified)];
  if (own === wanted) return ranks.name;
  if (others.includes(wanted)) return ranks.alias;
  if (simplified(name.split("-")[0] ?? "") === wanted) return ranks.firstWord;
  if (own.startsWith(wanted)) return ranks.startOfName;
  if (own.includes(wanted)) return ranks.partOfName;
  return others.some((alias) => alias.includes(wanted)) ? ranks.partOfAlias : ranks.none;
}

/** So that "Pi-hole", "pihole" and "PI HOLE" are the same. */
const simplified = (text: string) =>
  text
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
