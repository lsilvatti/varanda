import { defaultHeader } from "@varanda/contract";
import { expect, test } from "vitest";
import { completeHeader } from "./complete-header.ts";

test("a Header saved with the menu and without weather keeps its order and look", () => {
  const { weather: _weather, ...older } = defaultHeader;
  const menu = { kind: "menu" as const, isShown: true, surface: {} };
  const parts = [...older.parts.filter(({ kind }) => kind !== "weather"), menu]
    .map((part) => ({ ...part, isShown: true }))
    .toReversed();

  const completed = completeHeader({ ...older, staysAtTop: false, parts });

  expect(completed.weather).toEqual(defaultHeader.weather);
  expect(completed.staysAtTop).toBe(false);
  expect(completed.parts.map(({ kind, isShown }) => [kind, isShown])).toEqual([
    ["clock", true],
    ["search", true],
    ["shortcuts", true],
    ["brand", true],
    ["weather", false],
  ]);
});

test("a complete one stays as it is, and without one there is the usual", () => {
  const header = { ...defaultHeader, parts: defaultHeader.parts.toReversed() };
  expect(completeHeader(header)).toEqual(header);
  expect(completeHeader(null)).toEqual(defaultHeader);
});
