import { expect, test } from "vitest";
import { newServer } from "../page/page-changes.ts";
import { withAddress, withDisk } from "./server-changes.ts";

const server = {
  ...newServer(),
  address: "http://nas:61208",
  password: { kind: "stored" as const },
};

test("a stored password is given up for another address, and one just typed is not", () => {
  expect(withAddress(server, "http://nas:61208/glances").password).toEqual({ kind: "stored" });
  expect(withAddress(server, "http://nas:6120").password).toEqual({ kind: "none" });
  expect(withAddress(server, "").password).toEqual({ kind: "none" });
  const typed = { kind: "typed" as const, text: "secret" };
  expect(withAddress({ ...server, password: typed }, "http://other").password).toEqual(typed);
});

test("remembers a disk only while something is chosen for it", () => {
  const named = withDisk([], "/films", { name: "Films" });
  expect(named).toEqual([{ id: "/films", name: "Films", isShown: true }]);
  const hidden = withDisk(named, "/films", { isShown: false, name: "" });
  expect(hidden).toEqual([{ id: "/films", name: "", isShown: false }]);
  expect(withDisk(hidden, "/films", { isShown: true })).toEqual([]);
});
