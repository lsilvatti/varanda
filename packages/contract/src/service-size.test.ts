import { expect, test } from "vitest";
import { contentOf, offeredSizes, serviceSizes, shownSize } from "./service-size.ts";

test.each([
  // stored, what the Integration can show, shown
  [null, "none", "small"],
  [null, "figures", "medium"],
  [null, "list", "large"],
  [null, "unknown", "medium"],
  ["large", "none", "small"],
  ["large", "figures", "medium"],
  ["wide", "figures", "medium"],
  ["small", "list", "small"],
  ["wide", "list", "wide"],
  ["wide", "unknown", "wide"],
] as const)("%s with %s is shown as %s", (size, content, shown) => {
  expect(shownSize(size, content)).toBe(shown);
});

test("an Automatic Banner is no taller than its list needs", () => {
  expect(shownSize(null, "list", false)).toBe("medium");
  expect(shownSize("large", "list", false)).toBe("large");
  expect(shownSize("wide", "list", false)).toBe("wide");
});

test("what is hidden does not count as content", () => {
  const definition = { figures: [{ id: "queue" }], list: {} };
  const shows = { hiddenFigures: [], hidesList: false };
  expect(contentOf(null, definition)).toBe("none");
  expect(contentOf(shows, undefined)).toBe("unknown");
  expect(contentOf(shows, definition)).toBe("list");
  expect(contentOf(shows, { figures: definition.figures })).toBe("figures");
  expect(contentOf({ ...shows, hidesList: true }, definition)).toBe("figures");
  expect(contentOf({ hiddenFigures: ["queue"], hidesList: true }, definition)).toBe("none");
});

test("offers only the sizes that the content fills", () => {
  expect(offeredSizes("none")).toEqual([]);
  expect(offeredSizes("figures")).toEqual(["small", "medium"]);
  expect(offeredSizes("list")).toEqual(serviceSizes);
  expect(offeredSizes("unknown")).toEqual(serviceSizes);
});
