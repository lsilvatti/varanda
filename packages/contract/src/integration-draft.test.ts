import { expect, test } from "vitest";
import { integrationDraftTestRequestSchema, integrationExampleTestRequestSchema } from "./index.ts";

const request = {
  definition: {
    key: { kind: "header", name: "X-Api-Key", pattern: "{key}" },
    extraFields: [{ name: "library", label: "Library" }],
    routes: [{ name: "films", path: "/films/{library}" }],
    figures: [],
  },
  address: "http://nas:8989",
  acceptsInvalidCertificate: false,
  key: { kind: "typed", text: "key" },
  extraFields: {},
};
const isAccepted = (values: object) =>
  integrationDraftTestRequestSchema.safeParse({ ...request, ...values }).success;
const isDefinitionAccepted = (values: object) =>
  isAccepted({ definition: { ...request.definition, ...values } });

test("a draft is tested before it shows anything, because the answers are what is chosen from", () => {
  expect(integrationDraftTestRequestSchema.parse(request)).toEqual(request);
});

test("the rest of a definition does not matter to its test", () => {
  const definition = { ...request.definition, name: "", origin: "created", integrationFormat: 1 };
  expect(integrationDraftTestRequestSchema.parse({ ...request, definition })).toEqual(request);
});

test.each<[string, object]>([
  ["a route out of the address", { routes: [{ name: "films", path: "/../admin" }] }],
  ["a route at another host", { routes: [{ name: "films", path: "//elsewhere/films" }] }],
  ["a field that nobody asks for", { extraFields: [] }],
  ["no routes", { routes: [] }],
  ["a header that disguises it", { key: { kind: "header", name: "Host", pattern: "{key}" } }],
  ["a login with a session", { key: { kind: "session", login: "pi-hole" } }],
])("a draft with %s is refused like any other definition", (_reason, values) => {
  expect(isDefinitionAccepted(values)).toBe(false);
});

test("only a key that was typed can be tested, and only at a web address", () => {
  expect(isAccepted({ key: { kind: "none" } })).toBe(true);
  expect(isAccepted({ key: { kind: "stored" } })).toBe(false);
  expect(isAccepted({ key: { kind: "missing" } })).toBe(false);
  expect(isAccepted({ address: "file:///etc/passwd" })).toBe(false);
});

test("pasted answers have the names of routes, and no more than there can be", () => {
  const isPasteAccepted = (answers: object) =>
    integrationExampleTestRequestSchema.safeParse({ answers, figures: [] }).success;
  const named = (count: number) =>
    Object.fromEntries(Array.from({ length: count }, (_, index) => [`route${index}`, "{}"]));
  expect(isPasteAccepted(named(5))).toBe(true);
  expect(isPasteAccepted(named(6))).toBe(false);
  expect(isPasteAccepted({ "not a name": "{}" })).toBe(false);
  expect(isPasteAccepted({ films: {} })).toBe(false);
});
