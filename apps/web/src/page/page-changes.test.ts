import { defaultHeader, type Page } from "@varanda/contract";
import { expect, test } from "vitest";
import {
  firstIncomplete,
  newGroup,
  newService,
  savesTheSame,
  withBlockAdded,
  withHeaderPartChanged,
  withHeaderPartMoved,
  withServiceAdded,
  withServiceChanged,
} from "./page-changes.ts";

const empty: Page = { width: "normal", header: defaultHeader, blocks: [] };
const group = { ...newGroup(), name: "Media" };
const service = { ...newService(), name: "Plex", url: "http://plex:32400" };
const page = withServiceAdded(withBlockAdded(empty, group), group.id, service);

test("finds nothing to complete on a page that can be saved", () => {
  expect(firstIncomplete(page)).toBeUndefined();
});

test("finds a new Group and a new Service, which have yet to be filled in", () => {
  const added = newGroup();
  expect(firstIncomplete(withBlockAdded(page, added))).toEqual({ kind: "group", id: added.id });

  const { id } = service;
  const withBadLink = withServiceChanged(page, id, { url: "plex" });
  expect(firstIncomplete(withBadLink)).toEqual({ kind: "service", id });
});

test("a part of the Header is changed and moved without affecting the others", () => {
  const kinds = (page: Page) => page.header.parts.map(({ kind }) => kind);

  const shown = withHeaderPartChanged(empty, "clock", { isShown: true });
  const moved = withHeaderPartMoved(shown, "clock", 0);

  expect(kinds(moved)).toEqual(["clock", "brand", "shortcuts", "search", "weather", "menu"]);
  expect(moved.header.parts[0]?.isShown).toBe(true);
  expect(moved.header.parts.slice(1)).toEqual(
    empty.header.parts.filter(({ kind }) => kind !== "clock"),
  );
});

test("a part of the Header does not move past its ends", () => {
  expect(withHeaderPartMoved(empty, "menu", 5)).toBe(empty);
  expect(withHeaderPartMoved(empty, "brand", -1)).toBe(empty);
  expect(withHeaderPartMoved(empty, "brand", 0)).toBe(empty);
});

test("tells apart what would be saved differently from what only looks changed", () => {
  const { id } = service;
  // The server trims names and keeps no order among the values of a Surface.
  expect(savesTheSame(withServiceChanged(page, id, { name: "Plex " }), page)).toBe(true);
  const [one, other] = [
    { color: "panel", opacityInPercent: 50 } as const,
    { opacityInPercent: 50, color: "panel" } as const,
  ].map((surface) => withServiceChanged(page, id, { surface }));
  expect(savesTheSame(one as Page, other as Page)).toBe(true);

  expect(savesTheSame(withServiceChanged(page, id, { name: "Jellyfin" }), page)).toBe(false);
  // What the server would refuse still counts, so that Save can lead to it.
  expect(savesTheSame(withServiceChanged(page, id, { url: "plex" }), page)).toBe(false);
});
