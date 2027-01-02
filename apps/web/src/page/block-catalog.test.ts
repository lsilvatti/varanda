import type { Integration } from "@varanda/contract";
import { expect, test } from "vitest";
import {
  buildCatalogSections,
  catalogIconOf,
  catalogIconQueryOf,
  integrationFiguresSummary,
  newGroupChoice,
  suggestedGroupChoice,
} from "./block-catalog.ts";
import { newGroup } from "./page-changes.ts";

const makeIntegration = (
  id: string,
  name: string,
  options: {
    origin?: "builtin" | "created" | "imported";
    category?: "media" | "downloads" | "network";
    hasList?: boolean;
  } = {},
): Integration => ({
  id,
  testedVersion: options.origin === "builtin" || !options.origin ? "1.0.0" : null,
  category: options.category,
  definition: {
    integrationFormat: 1,
    origin: options.origin ?? "builtin",
    name,
    key: { kind: "none" },
    extraFields: [],
    routes: [{ name: "info", path: "/info" }],
    figures: [
      {
        id: "count",
        description: { en: "Movies", pt: "Filmes" },
        expression: "info.count",
        unit: "number",
      },
    ],
    ...(options.hasList ? { list: { rows: "info.items", title: "name" } } : {}),
  },
});

const sampleIntegrations: Integration[] = [
  makeIntegration("jellyfin", "Jellyfin", { category: "media", hasList: true }),
  makeIntegration("sonarr", "Sonarr", { category: "downloads" }),
  makeIntegration("pi-hole", "Pi-hole", { category: "network" }),
  makeIntegration("custom-ha", "Home Assistant", { origin: "created" }),
];

test("groups entries by category in order for block, service and swap modes", () => {
  const blockSections = buildCatalogSections({
    mode: "block",
    integrations: sampleIntegrations,
    query: "",
    textOf: (entry) =>
      entry.kind === "integration" ? entry.integration.definition.name : entry.id,
  });
  expect(blockSections.map(({ id }) => id)).toEqual([
    "structure",
    "media",
    "downloads",
    "network",
    "own",
  ]);
  expect(blockSections[0]?.entries.map(({ kind }) => kind)).toEqual(["group", "server"]);

  const serviceSections = buildCatalogSections({
    mode: "service",
    integrations: sampleIntegrations,
    query: "",
    textOf: (entry) =>
      entry.kind === "integration" ? entry.integration.definition.name : entry.id,
  });
  expect(serviceSections[0]).toEqual({
    id: "basic",
    entries: [{ id: "plain-service", kind: "plain-service" }],
  });

  const swapWithoutCurrent = buildCatalogSections({
    mode: "swap",
    integrations: sampleIntegrations,
    hasCurrentIntegration: false,
    query: "",
    textOf: (entry) =>
      entry.kind === "integration" ? entry.integration.definition.name : entry.id,
  });
  expect(swapWithoutCurrent.map(({ id }) => id)).toEqual(["media", "downloads", "network", "own"]);

  const swapWithCurrent = buildCatalogSections({
    mode: "swap",
    integrations: sampleIntegrations,
    hasCurrentIntegration: true,
    query: "",
    textOf: (entry) =>
      entry.kind === "integration" ? entry.integration.definition.name : entry.id,
  });
  expect(swapWithCurrent[0]).toEqual({ id: "basic", entries: [{ id: "none", kind: "none" }] });
});

test("filters across name, description and category ignoring case and accents", () => {
  const sections = buildCatalogSections({
    mode: "block",
    integrations: sampleIntegrations,
    query: "MIDIA",
    textOf: (entry, category) =>
      `${entry.kind === "integration" ? entry.integration.definition.name : entry.id} ${category === "media" ? "Mídia e jogos" : category}`,
  });
  expect(sections).toHaveLength(1);
  expect(sections[0]?.id).toBe("media");
  expect(sections[0]?.entries.map(({ id }) => id)).toEqual(["jellyfin"]);
});

test("maps built-in and custom entries to built-in line icons", () => {
  expect(catalogIconOf({ id: "group", kind: "group" })).toBe("group");
  expect(catalogIconOf({ id: "server", kind: "server" })).toBe("server");
  expect(catalogIconOf({ id: "plain-service", kind: "plain-service" })).toBe("link");
  expect(catalogIconOf({ id: "none", kind: "none" })).toBe("remove");
  expect(
    catalogIconOf({
      id: "jellyfin",
      kind: "integration",
      integration: sampleIntegrations[0] as Integration,
    }),
  ).toBe("play");
  expect(
    catalogIconOf({
      id: "beszel",
      kind: "integration",
      integration: makeIntegration("beszel", "Beszel", { category: "network" }),
    }),
  ).toBe("server");
  expect(
    catalogIconOf({
      id: "maintainerr",
      kind: "integration",
      integration: makeIntegration("maintainerr", "Maintainerr", { category: "downloads" }),
    }),
  ).toBe("trash");
  expect(
    catalogIconOf({
      id: "custom-ha",
      kind: "integration",
      integration: sampleIntegrations[3] as Integration,
    }),
  ).toBe("puzzle");
  expect(
    catalogIconOf({
      id: "recyclarr",
      kind: "integration",
      integration: makeIntegration("recyclarr", "Recyclarr", { category: "downloads" }),
    }),
  ).toBe("settings");
  expect(
    catalogIconOf({
      id: "teamspeak",
      kind: "integration",
      integration: makeIntegration("teamspeak", "TeamSpeak", { category: "network" }),
    }),
  ).toBe("server");
});

test("resolves Dashboard Icon lookup queries for applications and omits structural entries", () => {
  expect(catalogIconQueryOf({ id: "group", kind: "group" })).toBeUndefined();
  expect(catalogIconQueryOf({ id: "plain-service", kind: "plain-service" })).toBeUndefined();
  expect(catalogIconQueryOf({ id: "none", kind: "none" })).toBeUndefined();
  expect(catalogIconQueryOf({ id: "server", kind: "server" })).toBe("glances");
  expect(
    catalogIconQueryOf({
      id: "jellyfin",
      kind: "integration",
      integration: sampleIntegrations[0] as Integration,
    }),
  ).toBe("jellyfin");
  expect(
    catalogIconQueryOf({
      id: "custom-ha",
      kind: "integration",
      integration: sampleIntegrations[3] as Integration,
    }),
  ).toBe("Home Assistant");
});

test("summarizes figures and optional list in the active language", () => {
  expect(integrationFiguresSummary(sampleIntegrations[0] as Integration, "pt", "lista")).toBe(
    "Filmes, lista",
  );
  expect(integrationFiguresSummary(sampleIntegrations[1] as Integration, "en", "list")).toBe(
    "Movies",
  );
});

test("suggests a matching Group ignoring accents, else the first Group, else a new Group", () => {
  const media = { ...newGroup(), name: "Mídia" };
  const network = { ...newGroup(), name: "Rede" };

  expect(suggestedGroupChoice([network, media], "Midia")).toBe(media.id);
  expect(suggestedGroupChoice([network, media], "Downloads")).toBe(network.id);
  expect(suggestedGroupChoice([], "Mídia")).toBe(newGroupChoice);
});
