import { defaultHeader, type Page } from "@varanda/contract";
import { expect, test } from "vitest";
import {
  firstIncomplete,
  newGroup,
  newService,
  withGroupAdded,
  withServiceAdded,
  withServiceChanged,
} from "./page-changes.ts";

const empty: Page = { width: "normal", header: defaultHeader, groups: [] };
const group = { ...newGroup(), name: "Media" };
const service = { ...newService(), name: "Plex", url: "http://plex:32400" };
const page = withServiceAdded(withGroupAdded(empty, group), group.id, service);

test("finds nothing to complete on a page that can be saved", () => {
  expect(firstIncomplete(page)).toBeUndefined();
});

test("finds a new Group and a new Service, which have yet to be filled in", () => {
  const added = newGroup();
  expect(firstIncomplete(withGroupAdded(page, added))).toEqual({ kind: "group", id: added.id });

  const { id } = service;
  const withBadLink = withServiceChanged(page, id, { url: "plex" });
  expect(firstIncomplete(withBadLink)).toEqual({ kind: "service", id });
});
