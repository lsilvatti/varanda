import { expect, test } from "vitest";
import { timeAfter } from "./next-change.ts";

test.each([
  ["06:00", ["06:00", "12:00", "18:00"], "09:00"],
  ["18:00", ["18:00", "06:00", "12:00"], "00:00"],
  ["06:00", ["06:00", "13:00"], "09:00"],
  ["06:00", ["06:00", "06:30"], "06:15"],
])("suggests a time between %s and the next of %j", (time, times, expected) => {
  expect(timeAfter(time, times)).toBe(expected);
});
