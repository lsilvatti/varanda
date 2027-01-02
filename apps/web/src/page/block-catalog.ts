import {
  type Group,
  type Integration,
  type IntegrationCategory,
  integrationCategories,
  type Language,
  textIn,
} from "@varanda/contract";
import type { IconName } from "../components/index.ts";

/** What the catalog is choosing for: a new Block, a new Service in a Group, or swapping a Service's Integration. */
export type CatalogMode = "block" | "service" | "swap";

export type CatalogCategoryId = "structure" | "basic" | IntegrationCategory | "own";

export type CatalogEntry =
  | { id: "group"; kind: "group" }
  | { id: "server"; kind: "server" }
  | { id: "plain-service"; kind: "plain-service" }
  | { id: "none"; kind: "none" }
  | { id: string; kind: "integration"; integration: Integration };

export type CatalogSection = {
  id: CatalogCategoryId;
  entries: CatalogEntry[];
};

/** Value in the destination Group selector meaning "create a new Group for this Service". */
export const newGroupChoice = "__new__";

const builtInIcons: Record<string, IconName> = {
  bazarr: "subtitles",
  beszel: "server",
  cleanuparr: "spark",
  jellyfin: "play",
  maintainerr: "trash",
  "nginx-proxy-manager": "globe",
  "pi-hole": "shield",
  portainer: "box",
  prowlarr: "radar",
  qbittorrent: "download",
  radarr: "film",
  recyclarr: "settings",
  romm: "gamepad",
  seerr: "spark",
  sonarr: "tv",
  teamspeak: "server",
};

/** Line icon for any catalog entry or Integration, using only Varanda's built-in set. */
export function catalogIconOf(entry: CatalogEntry): IconName {
  if (entry.kind === "group") return "group";
  if (entry.kind === "server") return "server";
  if (entry.kind === "plain-service") return "link";
  if (entry.kind === "none") return "remove";
  return integrationIconOf(entry.integration.id, entry.integration.definition.origin);
}

export function integrationIconOf(
  id: string,
  origin?: Integration["definition"]["origin"],
): IconName {
  if (origin && origin !== "builtin") return "puzzle";
  return builtInIcons[id] ?? "puzzle";
}

/** Dashboard Icons lookup name for an Integration. */
export function integrationIconQueryOf(integration: Integration): string {
  return integration.definition.origin === "builtin" ? integration.id : integration.definition.name;
}

/** Dashboard Icons lookup name for a catalog entry when it represents an application. */
export function catalogIconQueryOf(entry: CatalogEntry): string | undefined {
  if (entry.kind === "server") return "glances";
  if (entry.kind === "integration") return integrationIconQueryOf(entry.integration);
  return undefined;
}

/** One-line summary of what an Integration reads, in the current language. */
export function integrationFiguresSummary(
  integration: Integration,
  language: Language,
  listLabel: string,
): string {
  const parts = integration.definition.figures.map(({ description }) =>
    textIn(description, language),
  );
  if (integration.definition.list) parts.push(listLabel);
  return parts.join(", ");
}

/** Category of an Integration inside the catalog. Custom ones always appear under "own". */
export function categoryOfIntegration(integration: Integration): IntegrationCategory | "own" {
  if (integration.definition.origin !== "builtin") return "own";
  return integration.category ?? "network";
}

type BuildOptions = {
  mode: CatalogMode;
  integrations: readonly Integration[];
  /** Include "None" in swap mode only while the Service currently has an Integration. */
  hasCurrentIntegration?: boolean;
  query: string;
  /** Localized text for each entry so search matches names, descriptions and categories. */
  textOf: (entry: CatalogEntry, category: CatalogCategoryId) => string;
};

/**
 * Builds the categorized catalog sections for the current mode and search query.
 * Empty categories are left out.
 */
export function buildCatalogSections({
  mode,
  integrations,
  hasCurrentIntegration = false,
  query,
  textOf,
}: BuildOptions): CatalogSection[] {
  const sections: CatalogSection[] = [];

  if (mode === "block") {
    sections.push({
      id: "structure",
      entries: [
        { id: "group", kind: "group" },
        { id: "server", kind: "server" },
      ],
    });
  } else if (mode === "service") {
    sections.push({
      id: "basic",
      entries: [{ id: "plain-service", kind: "plain-service" }],
    });
  } else if (mode === "swap" && hasCurrentIntegration) {
    sections.push({
      id: "basic",
      entries: [{ id: "none", kind: "none" }],
    });
  }

  const byCategory = new Map<IntegrationCategory | "own", CatalogEntry[]>();
  for (const integration of integrations) {
    const category = categoryOfIntegration(integration);
    const list = byCategory.get(category) ?? [];
    list.push({ id: integration.id, kind: "integration", integration });
    byCategory.set(category, list);
  }

  for (const category of [...integrationCategories, "own"] as const) {
    const entries = byCategory.get(category);
    if (entries && entries.length > 0) sections.push({ id: category, entries });
  }

  const needle = normalizeForSearch(query);
  if (!needle) return sections;

  return sections
    .map((section) => ({
      ...section,
      entries: section.entries.filter((entry) =>
        normalizeForSearch(textOf(entry, section.id)).includes(needle),
      ),
    }))
    .filter(({ entries }) => entries.length > 0);
}

/** Picks an existing Group whose name matches the suggested name, else the first Group, else a new one. */
export function suggestedGroupChoice(groups: readonly Group[], suggestedName: string): string {
  if (groups.length === 0) return newGroupChoice;
  const target = normalizeForSearch(suggestedName);
  const matching = groups.find(({ name }) => normalizeForSearch(name) === target);
  return matching?.id ?? groups[0]?.id ?? newGroupChoice;
}

/** Case- and accent-insensitive normalization matching Varanda's Page search. */
export function normalizeForSearch(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replaceAll(/\p{Diacritic}/gu, "");
}
