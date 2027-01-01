import { defaultHeader, groupsOf, type Page } from "@varanda/contract";
import { expect, test } from "vitest";
import {
  type Place,
  withBlockMoved,
  withBlockPlaced,
  withServiceMoved,
  withServicePlaced,
} from "./page-order.ts";

const service = (id: string) => ({
  id,
  name: `Service ${id}`,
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
const group = (id: string, ...services: string[]) => ({
  id,
  name: `Group ${id}`,
  kind: "group" as const,
  columns: 4,
  isCollapsible: false,
  background: null,
  hasNameBackground: true,
  serviceSurface: {},
  services: services.map(service),
});
const page: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [group("media", "plex", "jellyfin", "sonarr"), group("network", "router"), group("new")],
};
const outline = (page: Page) =>
  groupsOf(page).map(({ id, services }) => [id, ...services.map(({ id }) => id)].join(" "));

test("moves a Group one place, together with its Services", () => {
  expect(outline(withBlockMoved(page, "network", -1))).toEqual([
    "network router",
    "media plex jellyfin sonarr",
    "new",
  ]);
});

test("places a Group next to another", () => {
  const place: Place = { id: "new", side: "after" };
  expect(outline(withBlockPlaced(page, "media", place))).toEqual([
    "network router",
    "new",
    "media plex jellyfin sonarr",
  ]);
});

test.each<[string, -1 | 1, string[]]>([
  ["plex", 1, ["media jellyfin plex sonarr", "network router", "new"]],
  ["sonarr", 1, ["media plex jellyfin", "network sonarr router", "new"]],
  ["router", -1, ["media plex jellyfin sonarr router", "network", "new"]],
  ["router", 1, ["media plex jellyfin sonarr", "network", "new router"]],
])("moves %s by %s, going on to the next Group at the edge of its own", (id, offset, expected) => {
  expect(outline(withServiceMoved(page, id, offset))).toEqual(expected);
});

test("leaves the first and the last where they are", () => {
  // The very same Page, which is how the buttons know that there is nowhere to go.
  expect(withBlockMoved(page, "media", -1)).toBe(page);
  expect(withBlockMoved(page, "new", 1)).toBe(page);
  expect(withServiceMoved(page, "plex", -1)).toBe(page);
  const last = withServicePlaced(page, "sonarr", { id: "new", side: "end" });
  expect(withServiceMoved(last, "sonarr", 1)).toBe(last);
});

test.each<[Place, string[]]>([
  [{ id: "plex", side: "before" }, ["media sonarr plex jellyfin", "network router", "new"]],
  [{ id: "router", side: "after" }, ["media plex jellyfin", "network router sonarr", "new"]],
  [{ id: "new", side: "end" }, ["media plex jellyfin", "network router", "new sonarr"]],
  [{ id: "media", side: "end" }, ["media plex jellyfin sonarr", "network router", "new"]],
])("places a Service at %j", (place, expected) => {
  expect(outline(withServicePlaced(page, "sonarr", place))).toEqual(expected);
});
