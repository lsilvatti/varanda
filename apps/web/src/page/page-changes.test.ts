import { defaultHeader, type Page } from "@varanda/contract";
import { expect, test } from "vitest";
import {
  firstIncomplete,
  newGroup,
  newServer,
  newService,
  pageForSaving,
  savesTheSame,
  withBlockAdded,
  withBlockKindChanged,
  withFigureMoved,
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

test("a Block of another kind keeps what both kinds have", () => {
  const media = { ...newGroup(), name: "Media", columns: 6, isCollapsible: true };
  const other = newGroup();
  const both = withBlockAdded(withBlockAdded(empty, media), other);

  const changed = withBlockKindChanged(both, media.id, "server");
  expect(changed.blocks).toEqual([
    { ...newServer(), id: media.id, name: "Media", columns: 6, isCollapsible: true },
    other,
  ]);
  expect(withBlockKindChanged(changed, media.id, "group")).toEqual(both);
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

test("a figure of one server is moved, but not past the ends", () => {
  const [nas, router] = [newServer(), newServer()];
  const both = withBlockAdded(withBlockAdded(empty, nas), router);
  const kinds = (page: Page) =>
    page.blocks.map(
      (block) => block.kind === "server" && block.figureChoices.map(({ kind }) => kind),
    );
  const usual = ["processor", "memory", "gpu", "disks", "adapters", "uptime"];

  expect(kinds(withFigureMoved(both, nas.id, "disks", 0))).toEqual([
    ["disks", "processor", "memory", "gpu", "adapters", "uptime"],
    usual,
  ]);
  expect(withFigureMoved(both, nas.id, "uptime", 6)).toBe(both);
  expect(withFigureMoved(both, nas.id, "processor", -1)).toBe(both);
  expect(withFigureMoved(both, nas.id, "processor", 0)).toBe(both);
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

test("a hidden Check Address that the server would refuse does not block Save, and is cleared when saving", () => {
  const { id } = service;
  const hidden = withServiceChanged(page, id, { isChecked: false, checkAddress: "plex" });
  expect(firstIncomplete(hidden)).toBeUndefined();

  const saved = pageForSaving(hidden);
  const [group] = saved.blocks;
  expect(group?.kind === "group" && group.services[0]?.checkAddress).toBeNull();
  // The draft keeps what was typed, so that checking the Service again brings it back.
  expect(hidden.blocks[0]?.kind === "group" && hidden.blocks[0].services[0]?.checkAddress).toBe(
    "plex",
  );
});

test("a hidden Check Address that is valid is kept when saving, and an invalid visible one still blocks", () => {
  const { id } = service;
  const hidden = withServiceChanged(page, id, {
    isChecked: false,
    checkAddress: "http://plex.internal:32400",
  });
  expect(pageForSaving(hidden)).toEqual(hidden);

  const visible = withServiceChanged(page, id, { checkAddress: "plex" });
  expect(firstIncomplete(visible)).toEqual({ kind: "service", id });
});

test("an invalid Check Address of a Service with an Integration still blocks Save, as it stays in sight", () => {
  const service = {
    ...newService(),
    name: "Plex",
    url: "http://nas",
    isChecked: false,
    checkAddress: "plex",
    integration: {
      integrationId: "jellyfin",
      key: { kind: "none" as const },
      credentials: {},
      extraFields: {},
      hiddenFigures: [],
      hidesList: false,
    },
  };
  const group = newGroup();
  const page = withServiceAdded(
    { width: "normal", header: defaultHeader, blocks: [{ ...group, name: "A" }] },
    group.id,
    service,
  );

  expect(firstIncomplete(page)).toEqual({ kind: "service", id: service.id });
  expect(pageForSaving(page)).toEqual(page);
});
