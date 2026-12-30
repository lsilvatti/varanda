import { expect, test } from "vitest";
import { copyName } from "./theme-options.ts";

const copy = (name: string) => `${name} copy`;

test("names a copy after its source, without repeating a name in use", () => {
  expect(copyName("Night", ["Night"], copy)).toBe("Night copy");
  expect(copyName("Night", ["Night", "Night copy"], copy)).toBe("Night copy 2");
  expect(copyName("Night", ["night COPY", "Night copy 2"], copy)).toBe("Night copy 3");
});

test("keeps the name of a copy within what a Theme may have", () => {
  const long = "a".repeat(100);
  const first = copyName(long, [long], copy);
  expect(first).toBe(`${"a".repeat(95)} copy`);
  expect(copyName(long, [long, first], copy)).toBe(`${"a".repeat(93)} copy 2`);
});
