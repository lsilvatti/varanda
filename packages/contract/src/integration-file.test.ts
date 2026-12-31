import { expect, test } from "vitest";
import {
  type IntegrationFile,
  maximumExpressionLength,
  maximumIntegrationFileBytes,
  parseIntegrationFile,
} from "./index.ts";

const file: IntegrationFile = {
  integrationFormat: 1,
  name: "Containers",
  key: { kind: "header", name: "X-API-Key", pattern: "{key}" },
  extraFields: [],
  routes: [{ name: "containers", path: "/api/containers" }],
  figures: [
    { id: "total", description: "Total", expression: "length(containers)", unit: "number" },
  ],
};

test("accepts a complete definition, without saying where it is installed", () => {
  expect(parseIntegrationFile(file)).toEqual({ content: file });
});

test("tells a file from a later Varanda from a wrong one", () => {
  expect(parseIntegrationFile({ integrationFormat: 2, routes: "unknown" })).toEqual({
    refusal: "integration-file-too-new",
  });
  expect(parseIntegrationFile({ name: "another program" })).toEqual({
    refusal: "integration-file-not-accepted",
  });
});

test.each<[string, object]>([
  ["an unknown property", { ...file, script: "alert(1)" }],
  ["where it came from", { ...file, origin: "builtin" }],
  ["an address", { ...file, address: "http://192.168.1.10" }],
  [
    "a value of an extra field",
    { ...file, extraFields: [{ name: "id", label: "Id", value: "1" }] },
  ],
  ["a key", { ...file, key: { ...file.key, text: "secret" } }],
  ["a login with a session", { ...file, key: { kind: "session", login: "pi-hole" } }],
  ["a refused header", { ...file, key: { kind: "header", name: "Cookie", pattern: "{key}" } }],
  ["a route leading elsewhere", { ...file, routes: [{ name: "a", path: "//example.com" }] }],
  ["nothing to show", { ...file, figures: [] }],
])("refuses the whole file with %s", (_, wrong) => {
  expect(parseIntegrationFile(wrong)).toEqual({ refusal: "integration-file-not-accepted" });
});

test("the size limit fits the longest definition, with every character escaped", () => {
  // Six bytes each once written as JSON, which is the most a character can take.
  const long = (length: number) => "\u0001".repeat(length);
  const texts = (length: number) => ({ en: long(length), pt: long(length) });
  const id = (number: number, length: number) => `a${number}`.padEnd(length, "a");
  const expression = long(maximumExpressionLength);
  const longest: IntegrationFile = {
    integrationFormat: 1,
    name: long(100),
    key: { kind: "header", name: "a".repeat(100), pattern: "{key}".padEnd(200, '"') },
    extraFields: [1, 2, 3].map((n) => ({
      name: id(n, 40),
      label: texts(100),
      help: texts(500),
      default: long(200),
    })),
    routes: [1, 2, 3, 4, 5].map((n) => ({ name: id(n, 40), path: "/".concat("a".repeat(499)) })),
    figures: [1, 2, 3, 4].map((n) => ({
      id: id(n, 64),
      description: texts(100),
      expression,
      unit: "bytes-per-second",
    })),
    list: {
      rows: expression,
      title: expression,
      detail: expression,
      progress: expression,
      progressScale: "percentage",
    },
  };

  expect(parseIntegrationFile(longest)).toHaveProperty("content");
  const written = new TextEncoder().encode(JSON.stringify(longest, null, 2));
  expect(written.length).toBeLessThanOrEqual(maximumIntegrationFileBytes);
});
