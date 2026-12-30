import { expect, test } from "vitest";
import { changed, redone, settled, startHistory, undone } from "./history.ts";

const start = startHistory("a");

test("goes back and forward one step at a time", () => {
  const history = changed(changed(start, "b"), "c");
  expect(undone(history).present).toBe("b");
  expect(undone(undone(history)).present).toBe("a");
  expect(redone(undone(history)).present).toBe("c");
});

test("stays at the first and at the last step", () => {
  expect(undone(start)).toEqual(start);
  expect(redone(start)).toEqual(start);
});

test("forgets what was undone once something else is done", () => {
  const history = changed(undone(changed(start, "b")), "c");
  expect(redone(history).present).toBe("c");
  expect(undone(history).present).toBe("a");
});

test("counts what continues the same action as one step, until it settles", () => {
  const typed = changed(changed(changed(start, "P", "name"), "Pl", "name"), "Plex", "name");
  expect(undone(typed).present).toBe("a");

  const again = changed(settled(typed), "Plex TV", "name");
  expect(undone(again).present).toBe("Plex");
});
