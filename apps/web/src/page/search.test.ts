import { defaultHeader, groupsOf, type Page } from "@varanda/contract";
import { expect, test } from "vitest";
import { newServer } from "./page-changes.ts";
import { webSearchUrl, withServicesMatching } from "./search.ts";

const service = (name: string) => ({
  id: name,
  name,
  url: "http://service",
  shownAs: "banner" as const,
  size: null,
  surface: {},
  isChecked: true,
  isShortcut: false,
  icon: null,
  hasIconBackground: false,
  checkAddress: null,
  acceptsInvalidCertificate: false,
  integration: null,
});
const page: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [
    {
      id: "1",
      name: "Media",
      kind: "group" as const,
      columns: 4,
      isCollapsible: false,
      background: null,
      hasNameBackground: true,
      serviceSurface: {},
      services: [service("Jellyfin"), service("Rádio Sonarr")],
    },
    {
      id: "2",
      name: "Network",
      kind: "group" as const,
      columns: 4,
      isCollapsible: false,
      background: null,
      hasNameBackground: true,
      serviceSurface: {},
      services: [service("Pi-hole")],
    },
  ],
};
const namesFor = (query: string) =>
  groupsOf(withServicesMatching(page, query)).map(({ services }) =>
    services.map(({ name }) => name),
  );

test.each([
  ["jelly", [["Jellyfin"]]],
  ["  HOLE ", [["Pi-hole"]]],
  ["radio", [["Rádio Sonarr"]]],
  ["i", [["Jellyfin", "Rádio Sonarr"], ["Pi-hole"]]],
  ["router", []],
])("searching for %j keeps matching Services and drops Groups left empty", (query, expected) => {
  expect(namesFor(query)).toEqual(expected);
});

test("shows every Service, but no empty Group, while nothing is typed", () => {
  const withEmptyGroup: Page = {
    ...page,
    blocks: [
      ...page.blocks,
      {
        id: "3",
        name: "New",
        kind: "group" as const,
        columns: 4,
        isCollapsible: false,
        background: null,
        hasNameBackground: true,
        serviceSurface: {},
        services: [],
      },
    ],
  };
  expect(withServicesMatching(withEmptyGroup, " ")).toEqual(page);
});

test("servers give way to what is found, and are there while nothing is typed", () => {
  const server = { ...newServer(), name: "Jellyfin server" };
  const withServer: Page = { ...page, blocks: [server, ...page.blocks] };
  expect(withServicesMatching(withServer, "").blocks).toEqual(withServer.blocks);
  expect(withServicesMatching(withServer, "jelly").blocks).toHaveLength(1);
});

test("sends the exact words to the chosen search engine", () => {
  expect(webSearchUrl("google", " rock & roll ")).toBe(
    "https://www.google.com/search?q=rock+%26+roll",
  );
  expect(webSearchUrl("duckduckgo", "plex")).toBe("https://duckduckgo.com/?q=plex");
});
