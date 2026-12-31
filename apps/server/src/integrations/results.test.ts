import { type IntegrationUnit, integrationTestSchema } from "@varanda/contract";
import { expect, test } from "vitest";
import { type Evaluate, IntegrationError, resultsOf } from "./results.ts";

/** Stands in for JMESPath: an expression is the name of a property, and "broken" does not fit it. */
const evaluate: Evaluate = (expression, data) => {
  if (expression === "broken") throw new IntegrationError("answer-changed");
  return (data as Record<string, unknown> | null)?.[expression] ?? null;
};

function figureOf(unit: IntegrationUnit, value: unknown) {
  const figure = { id: "figure", description: "Figure", expression: "value", unit };
  const results = resultsOf({ figures: [figure] }, { value }, evaluate);
  expect(integrationTestSchema.parse(results)).toEqual(results);
  return results.figures[0];
}

const list = { rows: "rows", title: "name", detail: "state", progress: "done" };

function listOf(rows: unknown, changes: object = {}) {
  const definition = { figures: [], list: { ...list, progressScale: "fraction", ...changes } };
  const results = resultsOf(definition as never, { rows }, evaluate);
  expect(integrationTestSchema.parse(results)).toEqual(results);
  return results.list;
}

const progressOf = (done: unknown, progressScale = "fraction") =>
  listOf([{ name: "Film", done }], { progressScale })?.rows[0]?.progressPercent;

test("figures come in order, described by themselves and without their expression", () => {
  const description = { en: "Download", pt: "Baixando" };
  const figures = [
    { id: "speed", description, expression: "speed", unit: "bytes-per-second" },
    { id: "state", description: "State", expression: "state", unit: "text" },
  ] as const;
  expect(resultsOf({ figures: [...figures] }, { state: "Idle", speed: 0 }, evaluate)).toEqual({
    isSuccessful: true,
    figures: [
      { id: "speed", description, unit: "bytes-per-second", value: 0 },
      { id: "state", description: "State", unit: "text", value: "Idle" },
    ],
    list: null,
  });
});

const numericUnits = [
  "number",
  "percentage",
  "fraction",
  "bytes",
  "bytes-per-second",
  "duration",
] as const;

test.each(numericUnits)("a figure in %s is the number that was answered", (unit) => {
  expect(figureOf(unit, 0.5)).toMatchObject({ unit, value: 0.5 });
  expect(figureOf(unit, 0)).toMatchObject({ value: 0 });
});

test.each(numericUnits)("a figure in %s is never made up from something else", (unit) => {
  for (const value of [null, undefined, "", "12", true, [], [1], {}, Number.NaN, 1 / 0])
    expect(() => figureOf(unit, value)).toThrow(new IntegrationError("answer-changed"));
});

test("a figure in text accepts only text", () => {
  expect(figureOf("text", "Idle")).toMatchObject({ value: "Idle" });
  for (const value of [null, undefined, 12, false, ["Idle"], { state: "Idle" }])
    expect(() => figureOf("text", value)).toThrow(new IntegrationError("answer-changed"));
});

test("a long text is cut, without leaving half a character", () => {
  expect(figureOf("text", "a".repeat(200))?.value).toBe("a".repeat(200));
  expect(figureOf("text", "a".repeat(201))?.value).toBe(`${"a".repeat(199)}…`);
  expect(figureOf("text", `${"a".repeat(198)}😀😀`)?.value).toBe(`${"a".repeat(198)}…`);
});

test("a row has a title, a detail and how far it is", () => {
  expect(listOf([{ name: "Film", state: "Paused", done: 0.25, secret: "x" }])).toEqual({
    rows: [{ title: "Film", detail: "Paused", progressPercent: 25 }],
    remainingCount: 0,
  });
});

test("a list without rows is a valid answer", () => {
  expect(listOf([])).toEqual({ rows: [], remainingCount: 0 });
});

test("rows that are missing, or are not a list, mean that the answer changed", () => {
  for (const rows of [null, undefined, 3, "Film", { name: "Film" }])
    expect(() => listOf(rows)).toThrow(new IntegrationError("answer-changed"));
});

test("only the first five rows are shown, with how many remain", () => {
  const named = (count: number) => Array.from({ length: count }, (_, i) => ({ name: `Film ${i}` }));
  expect(listOf(named(5))).toMatchObject({ rows: named(5).map(({ name }) => ({ title: name })) });
  expect(listOf(named(5))?.remainingCount).toBe(0);
  const longer = listOf(named(9));
  expect(longer?.rows.map(({ title }) => title)).toEqual(named(5).map(({ name }) => name));
  expect(longer?.remainingCount).toBe(4);
});

test("a row without a title is left out, and does not count as remaining", () => {
  const untitled = [{}, { name: null }, { name: 7 }, { name: "" }, { name: " \n" }, null];
  const rows = untitled.flatMap((row, index) => [row, { name: `Film ${index}` }]);
  expect(listOf(rows)?.rows.map(({ title }) => title)).toEqual([
    "Film 0",
    "Film 1",
    "Film 2",
    "Film 3",
    "Film 4",
  ]);
  expect(listOf(rows)?.remainingCount).toBe(1);
});

test("a detail or progress that is missing, not asked for or of the wrong type is left out", () => {
  const withoutBoth = { title: "Film", detail: null, progressPercent: null };
  const rowOf = (row: object, changes = {}) => listOf([{ name: "Film", ...row }], changes)?.rows[0];
  expect(rowOf({})).toEqual(withoutBoth);
  expect(rowOf({ state: 7, done: "half" })).toEqual(withoutBoth);
  expect(rowOf({ state: "" })).toEqual(withoutBoth);
  expect(rowOf({ state: "Paused", done: 1 }, { detail: undefined, progress: undefined })).toEqual(
    withoutBoth,
  );
});

test("an expression that does not fit a row affects only that part of it", () => {
  const rows = [{ name: "Film", state: "Paused", done: 1 }];
  expect(listOf(rows, { detail: "broken" })?.rows[0]).toMatchObject({ detail: null });
  expect(listOf(rows, { progress: "broken" })?.rows[0]).toMatchObject({ progressPercent: null });
  expect(listOf(rows, { title: "broken" })).toEqual({ rows: [], remainingCount: 0 });
});

test("the titles and details of rows are cut like any text", () => {
  const long = "a".repeat(5_000);
  const cut = `${"a".repeat(199)}…`;
  expect(listOf([{ name: long, state: long }])?.rows[0]).toMatchObject({ title: cut, detail: cut });
});

test("progress is a percentage in both scales, and stays between 0 and 100", () => {
  expect([0, 0.5, 1, 1.2, -0.1].map((done) => progressOf(done))).toEqual([0, 50, 100, 100, 0]);
  expect([0, 0.5, 74, 100, 130, -5].map((done) => progressOf(done, "percentage"))).toEqual([
    0, 0.5, 74, 100, 100, 0,
  ]);
});

test("progress that is not a number is missing", () => {
  for (const done of [null, "0.5", true, [], {}, Number.NaN, 1 / 0])
    expect(progressOf(done)).toBeNull();
});

test("a problem that is not in the answer is not hidden by a row", () => {
  const outOfMemory: Evaluate = (expression, data) => {
    if (expression === "state") throw new IntegrationError("expression-timeout");
    return evaluate(expression, data);
  };
  expect(() =>
    resultsOf(
      { figures: [], list: { rows: "rows", title: "name", detail: "state" } },
      {
        rows: [{ name: "Film" }],
      },
      outOfMemory,
    ),
  ).toThrow(new IntegrationError("expression-timeout"));
});
