import type { ThemeChange } from "@varanda/contract";
import { expect, test } from "vitest";
import { addedTo, moved, sortedByTime } from "./theme-changes.ts";

const morning: ThemeChange = { startsAt: "06:00", themeId: "morning" };
const afternoon: ThemeChange = { startsAt: "12:00", themeId: "afternoon-light" };
const night: ThemeChange = { startsAt: "18:00", themeId: "night" };

test("moving a change gives it the time of its new place", () => {
  const themes = (changes: ThemeChange[]) =>
    changes.map(({ startsAt, themeId }) => `${startsAt} ${themeId}`);

  expect(themes(moved([morning, afternoon, night], 2, 0))).toEqual([
    "06:00 night",
    "12:00 morning",
    "18:00 afternoon-light",
  ]);
  expect(themes(moved([morning, afternoon, night], 0, 1))).toEqual([
    "06:00 afternoon-light",
    "12:00 morning",
    "18:00 night",
  ]);
});

test("sorts by time, but waits while one is still being filled in", () => {
  expect(sortedByTime([night, morning, afternoon])).toEqual([morning, afternoon, night]);
  const unfinished = [night, { ...morning, startsAt: "" }];
  expect(sortedByTime(unfinished)).toBe(unfinished);
});

test.each([
  ["18:00", "21:00"],
  ["12:00", "18:00"],
  ["23:00", "23:30"],
  ["23:59", "02:59"],
])("after a last change at %s, a new one starts at %s", (startsAt, expected) => {
  const added = addedTo([morning, { ...night, startsAt }]);
  expect(added).toEqual({ startsAt: expected, themeId: "night" });
});
