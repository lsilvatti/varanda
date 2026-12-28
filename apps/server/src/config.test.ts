import { expect, test } from "vitest";
import { readConfig } from "./config.ts";

test("has working defaults", () => {
  expect(readConfig({})).toEqual({ port: 3000, dataDirectory: "data" });
});

test("rejects an invalid port instead of falling back", () => {
  expect(() => readConfig({ PORT: "eighty" })).toThrow(/PORT/);
});
