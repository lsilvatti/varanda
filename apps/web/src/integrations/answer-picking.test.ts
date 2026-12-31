import { expect, test } from "vitest";
import {
  countPicked,
  expressionAt,
  listPicked,
  rowPartPicked,
  rowStepsOf,
  suggestedUnit,
  valuePicked,
} from "./answer-picking.ts";
import { type DefinitionDraft, newDraft, newFigure } from "./definition-draft.ts";

const written = {
  id: "a",
  description: "Books",
  expression: "data.count",
  unit: "number" as const,
};
const withFigures = (...figures: DefinitionDraft["figures"]): DefinitionDraft => ({
  ...newDraft(),
  figures,
});
const listed = (rows: string): DefinitionDraft => ({
  ...newDraft(),
  hasList: true,
  list: { ...newDraft().list, rows },
});

test("writes paths in JMESPath, quoting the names that need it", () => {
  expect(expressionAt(["data", "items", 0, "name"])).toBe("data.items[0].name");
  expect(expressionAt(["data", "Disk-Usage", 'a"b'])).toBe('data."Disk-Usage"."a\\"b"');
});

test.each([
  ["count", 3, "number"],
  ["cpu_percent", 12.5, "percentage"],
  ["usedBytes", 1024, "bytes"],
  ["size", 1024, "bytes"],
  ["bytes_per_second", 10, "bytes-per-second"],
  ["downloadSpeed", 10, "bytes-per-second"],
  ["uptime_seconds", 90, "duration"],
  ["progress", 0.4, "fraction"],
  ["progress", 40, "percentage"],
  ["version", "1.2", "text"],
  ["online", true, "text"],
  ["missing", null, "number"],
])("suggests a unit for %s = %s", (name, value, unit) => {
  expect(suggestedUnit(name, value)).toBe(unit);
});

test("fills the blank figure of a new draft first, and then adds others with their own identifier", () => {
  const first = valuePicked(newDraft(), undefined, ["data", "book_count"], 3);
  expect(first.outcome).toEqual({ kind: "added", name: "Book count" });
  expect(first.values?.figures).toEqual([
    {
      id: expect.any(String),
      description: "Book count",
      expression: "data.book_count",
      unit: "number",
    },
  ]);

  const second = valuePicked(withFigures(written), undefined, ["data", "size"], 9);
  const figures = second.values?.figures ?? [];
  expect(figures[1]).toMatchObject({ expression: "data.size", unit: "bytes" });
  expect(figures[1]?.id).not.toBe(written.id);
});

test("adds no fifth figure", () => {
  const draft = withFigures(written, ...["b", "c", "d"].map((id) => ({ ...written, id })));
  expect(valuePicked(draft, undefined, ["data", "x"], 1)).toEqual({ outcome: { kind: "full" } });
  expect(countPicked(draft, undefined, ["data", "items"])).toEqual({ outcome: { kind: "full" } });
});

test("fills the expression of the chosen figure, keeping what was already said of it", () => {
  const text = { ...written, unit: "text" as const };
  expect(valuePicked(withFigures(text), { figure: "a" }, ["data", "up"], 1)).toEqual({
    values: { figures: [{ ...text, expression: "to_string(data.up)" }] },
    outcome: { kind: "filled" },
  });

  const blank = newFigure();
  const filled = valuePicked(withFigures(blank), { figure: blank.id }, ["data", "online"], false);
  expect(filled.values?.figures).toEqual([
    { id: blank.id, description: "Online", expression: "to_string(data.online)", unit: "text" },
  ]);
});

test("counts the items of an array as a figure", () => {
  expect(countPicked(newDraft(), undefined, ["data", "items"]).values?.figures).toMatchObject([
    { description: "Items", expression: "length(data.items)", unit: "number" },
  ]);
});

test("uses an array as the rows of the list", () => {
  expect(listPicked(newDraft(), ["data", "items"])).toEqual({
    values: { hasList: true, list: { ...newDraft().list, rows: "data.items" } },
    outcome: { kind: "listed", rows: "data.items" },
  });
});

test("tells what is inside a row of the list, and reads it from the row", () => {
  const draft = listed("data.items");
  expect(rowStepsOf(draft, ["data", "items", 2, "disk", "name"])).toEqual(["disk", "name"]);
  expect(rowStepsOf(draft, ["data", "items", 0])).toEqual([]);
  expect(rowStepsOf(draft, ["data", "other", 0, "name"])).toBeUndefined();
  expect(rowStepsOf(newDraft(), ["data", "items", 0])).toBeUndefined();
});

test("fills title, detail and progress of the list, with text where text is needed", () => {
  const draft = listed("data.items");
  const list = (result: ReturnType<typeof rowPartPicked>) => result.values?.list;
  expect(list(rowPartPicked(draft, "title", ["name"], "Ana"))?.title).toBe("name");
  expect(list(rowPartPicked(draft, "title", ["id"], 7))?.title).toBe("to_string(id)");
  expect(list(rowPartPicked(draft, "detail", [], "x"))?.detail).toBe("@");
  expect(list(rowPartPicked(draft, "progress", ["done"], 0.5))).toMatchObject({
    progress: "done",
    progressScale: "fraction",
  });
  expect(list(rowPartPicked(draft, "progress", ["done"], 50))?.progressScale).toBe("percentage");
});
