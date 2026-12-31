import type { CustomIntegration } from "@varanda/contract";
import { expect, test } from "vitest";
import {
  type DefinitionDraft,
  definitionOf,
  draftOf,
  impactOf,
  isSameDefinition,
  newDraft,
  newRoute,
  problemsOf,
  testedPartsOf,
} from "./definition-draft.ts";

const definition: CustomIntegration = {
  integrationFormat: 1,
  origin: "imported",
  name: "Library",
  key: { kind: "header", name: "Authorization", pattern: "Bearer {key}" },
  extraFields: [{ name: "shelf", label: { en: "Shelf", pt: "Estante" }, default: "1" }],
  routes: [{ name: "books", path: "/api/shelves/{shelf}" }],
  figures: [
    {
      id: "total",
      description: { en: "Books", pt: "Livros" },
      expression: "length(books)",
      unit: "number",
    },
  ],
  list: { rows: "books", title: "name", progress: "read", progressScale: "fraction" },
};

const draftWith = (values: Partial<DefinitionDraft>) => ({ ...draftOf(definition), ...values });
const problemsWith = (values: Partial<DefinitionDraft>) =>
  Object.fromEntries(problemsOf(draftWith(values)));

test("a definition comes out of its draft as it went in, translations and origin included", () => {
  expect(definitionOf(draftOf(definition), "imported")).toEqual(definition);
  expect(problemsOf(draftOf(definition)).size).toBe(0);
});

test("what is typed but not in use is neither saved nor counted as a change", () => {
  const draft = draftOf({ ...definition, key: { kind: "none" }, list: undefined });
  const typed: DefinitionDraft = {
    ...draft,
    key: { ...draft.key, headerName: "X-Api-Key", parameterName: "apikey" },
    list: { ...draft.list, rows: "books" },
  };
  expect(isSameDefinition(draft, typed)).toBe(true);
  expect(definitionOf(typed, "created")).toMatchObject({ key: { kind: "none" } });
  expect(definitionOf(typed, "created")).not.toHaveProperty("list");
});

test("empty optional texts are left out", () => {
  const [field] = draftOf(definition).extraFields;
  if (!field) throw new Error("There is one");
  const draft = draftWith({
    extraFields: [{ ...field, help: "", default: "" }],
    list: { ...draftOf(definition).list, detail: "", progress: "" },
  });
  expect(definitionOf(draft, "created")).toMatchObject({
    extraFields: [{ name: "shelf", label: { en: "Shelf", pt: "Estante" } }],
    list: { rows: "books", title: "name" },
  });
  expect(definitionOf(draft, "created")?.list).not.toHaveProperty("progressScale");
});

test("a new draft only lacks what nobody can guess", () => {
  expect(Object.fromEntries(problemsOf(newDraft()))).toEqual({
    name: "name",
    "routes.0.path": "path",
    "figures.0.description": "description",
    "figures.0.expression": "expression",
  });
});

test("says what is wrong with each field", () => {
  const { key, list } = draftOf(definition);
  expect(problemsWith({ key: { ...key, headerName: "Cookie", pattern: "Bearer" } })).toEqual({
    "key.name": "headerName",
    "key.pattern": "pattern",
  });
  expect(problemsWith({ key: { ...key, kind: "query", parameterName: "" } })).toEqual({
    "key.name": "parameterName",
  });
  expect(problemsWith({ list: { ...list, rows: "", title: " " } })).toEqual({
    "list.rows": "expression",
    "list.title": "expression",
  });
});

test("a route asks below the Service, by a name of its own and with the extra fields there are", () => {
  const route = (name: string, path: string) => ({ ...newRoute([]), name, path });
  const problemsOfRoutes = (...routes: DefinitionDraft["routes"]) => problemsWith({ routes });

  expect(problemsOfRoutes(route("my books", "http://other/api"))).toEqual({
    "routes.0.name": "identifier",
    "routes.0.path": "path",
  });
  expect(problemsOfRoutes(route("books", "/a"), route("books", "/b"))).toEqual({
    "routes.1.name": "repeatedName",
  });
  expect(problemsOfRoutes(route("books", "/a/{room}"))).toEqual({
    "routes.0.path": "unknownField",
  });
});

test("a new route has a name that no other one has", () => {
  const first = newRoute([]);
  const second = newRoute([first]);
  expect([first.name, second.name, newRoute([first, second]).name]).toEqual([
    "data",
    "data2",
    "data3",
  ]);
});

test("without figures or a list there is no definition, although no field is wrong", () => {
  const draft = draftWith({ figures: [], hasList: false });
  expect(problemsOf(draft).size).toBe(0);
  expect(definitionOf(draft, "created")).toBeUndefined();
});

test("a test reads what is ready, and gives a figure without a description a name", () => {
  const [figure] = draftOf(definition).figures;
  if (!figure) throw new Error("There is one");
  const { figures, list } = testedPartsOf(
    draftWith({
      figures: [
        { ...figure, description: "" },
        { ...figure, id: "unwritten", expression: "" },
      ],
      list: { ...draftOf(definition).list, title: "" },
    }),
    (index) => `Figure ${index + 1}`,
  );
  expect(figures).toEqual([
    { id: "total", description: "Figure 1", expression: "length(books)", unit: "number" },
  ]);
  expect(list).toBeUndefined();
});

test("only changes that reach the Services using it have an impact", () => {
  const unchanged = { changed: [], storedKeys: "kept" };
  expect(impactOf(definition, { ...definition, name: "Books", figures: [] })).toEqual(unchanged);

  const routes = [{ name: "books", path: "/api/books" }];
  expect(impactOf(definition, { ...definition, routes })).toEqual({
    changed: ["routes"],
    storedKeys: "forgotten",
  });
  expect(impactOf(definition, { ...definition, extraFields: [] })).toEqual({
    changed: ["extraFields"],
    storedKeys: "kept",
  });
  const query = { kind: "query" as const, name: "apikey" };
  expect(impactOf(definition, { ...definition, key: query })).toEqual({
    changed: ["key"],
    storedKeys: "forgotten",
  });
  const keyless = { ...definition, key: { kind: "none" as const } };
  expect(impactOf(definition, keyless).storedKeys).toBe("unused");
  expect(impactOf(keyless, definition).storedKeys).toBe("needed");
  expect(impactOf(keyless, { ...keyless, routes }).storedKeys).toBe("kept");
});
