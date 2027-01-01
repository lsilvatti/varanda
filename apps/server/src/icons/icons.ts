import { randomUUID } from "node:crypto";
import type { IconSearch } from "@varanda/contract";
import type { Image, ImageStore } from "../appearance/ports.ts";
import { RefusedError } from "../errors.ts";
import type { CollectedIcon, IconListStore, IconSource } from "./ports.ts";

const day = 24 * 60 * 60 * 1000;
const refreshAfter = 7 * day;
const maximumResults = 20;
const maximumCachedPreviews = 200;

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
  const previews = new Map<string, Image>();
  const pendingPreviews = new Map<string, Promise<Image>>();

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
      previews.clear();
      return icons;
    } catch {
      if (!saved) throw new RefusedError("icons-unreachable");
      // An old list still serves. Waiting for a failure on every search would not.
      retryAt = now.getTime() + day;
      return saved.icons;
    }
  }

  async function downloadPreview(icon: CollectedIcon): Promise<Image> {
    const ordered = [
      ...icon.files.filter((file) => isPlainFile(file, icon.name)),
      ...icon.files.filter((file) => !isPlainFile(file, icon.name)),
    ];
    for (const file of ordered) {
      try {
        return await iconSource.download(file);
      } catch {
        // The collection sometimes lists a second file that it does not have.
      }
    }
    throw new RefusedError("icons-unreachable");
  }

  return {
    async search(text: string): Promise<IconSearch> {
      const wanted = simplified(text);
      if (!wanted) return { exact: null, names: [] };
      const { exact, found } = matchIcons(await load(), wanted);
      return {
        exact: exact?.name ?? null,
        names: found.slice(0, maximumResults).map(({ icon }) => icon.name),
      };
    },

    /** Downloads one file of an exact match for catalog previews, cached in memory only. */
    async preview(text: string): Promise<Image> {
      const wanted = simplified(text);
      if (!wanted) throw new RefusedError("not-found");
      const { exact } = matchIcons(await load(), wanted);
      if (!exact) throw new RefusedError("not-found");

      const cached = previews.get(exact.name);
      if (cached) return cached;

      let download = pendingPreviews.get(exact.name);
      if (!download) {
        download = downloadPreview(exact)
          .then((image) => {
            if (previews.size >= maximumCachedPreviews) {
              const oldest = previews.keys().next().value;
              if (oldest !== undefined) previews.delete(oldest);
            }
            previews.set(exact.name, image);
            return image;
          })
          .finally(() => {
            pendingPreviews.delete(exact.name);
          });
        pendingPreviews.set(exact.name, download);
      }
      return download;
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

const isPlainFile = (file: string, name: string) =>
  file === name || file.endsWith(`/${name}.svg`) || file.endsWith(`/${name}.png`);

function matchIcons(list: CollectedIcon[], wanted: string) {
  const found = list
    .map((icon) => ({ icon, rank: rankOf(icon, wanted) }))
    .filter(({ rank }) => rank < ranks.none)
    .sort((a, b) => a.rank - b.rank || a.icon.name.length - b.icon.name.length);
  const [first, second] = found;
  const isExact =
    first?.rank === ranks.name || (first?.rank === ranks.alias && second?.rank !== ranks.alias);
  return { exact: first && isExact ? first.icon : null, found };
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
