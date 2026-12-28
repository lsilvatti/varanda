import type { Page } from "@varanda/contract";
import { expect, test } from "vitest";
import { webSearchUrl, withServicesMatching } from "./search.ts";

const service = (name: string) => ({
  id: name,
  name,
  url: "http://service",
  isChecked: true,
  checkAddress: null,
  acceptsInvalidCertificate: false,
});
const page: Page = {
  groups: [
    { id: "1", name: "Media", services: [service("Jellyfin"), service("Rádio Sonarr")] },
    { id: "2", name: "Network", services: [service("Pi-hole")] },
  ],
};
const namesFor = (query: string) =>
  withServicesMatching(page, query).groups.map(({ services }) => services.map(({ name }) => name));

test.each([
  ["jelly", [["Jellyfin"]]],
  ["  HOLE ", [["Pi-hole"]]],
  ["radio", [["Rádio Sonarr"]]],
  ["i", [["Jellyfin", "Rádio Sonarr"], ["Pi-hole"]]],
  ["router", []],
])("searching for %j keeps matching Services and drops Groups left empty", (query, expected) => {
  expect(namesFor(query)).toEqual(expected);
});

test("shows the whole page, with its empty Groups, while nothing is typed", () => {
  const withEmptyGroup = { groups: [...page.groups, { id: "3", name: "New", services: [] }] };
  expect(withServicesMatching(withEmptyGroup, " ")).toEqual(withEmptyGroup);
});

test("sends the exact words to the chosen search engine", () => {
  expect(webSearchUrl("google", " rock & roll ")).toBe(
    "https://www.google.com/search?q=rock+%26+roll",
  );
  expect(webSearchUrl("duckduckgo", "plex")).toBe("https://duckduckgo.com/?q=plex");
});
