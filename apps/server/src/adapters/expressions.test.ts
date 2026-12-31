import {
  type IntegrationUnit,
  integrationTestSchema,
  maximumExpressionLength,
} from "@varanda/contract";
import { expect, test } from "vitest";
import { type Answers, maximumAnswerBytes } from "../integrations/ports.ts";
import type { Expressions } from "../integrations/results.ts";
import { createExpressions } from "./expressions.ts";

const readAnswers = createExpressions();

const torrents = [
  { name: "ubuntu.iso", state: "downloading", speed: 8_000_000, progress: 0.74 },
  { name: "debian.iso", state: "downloading", speed: 400_000, progress: 0.21 },
  { name: "arch.iso", state: "stopped", speed: 0, progress: 1 },
];
const series = [
  { id: 1, title: "Severance" },
  { id: 2, title: "Andor" },
];
const queue = {
  records: [
    { seriesId: 2, size: 1000, sizeleft: 250 },
    { seriesId: 1, size: 1000, sizeleft: 900 },
  ],
};
const answers = {
  torrents: JSON.stringify(torrents),
  series: JSON.stringify(series),
  queue: JSON.stringify(queue),
};

const figure = (expression: string, unit: IntegrationUnit = "number") => ({
  id: "figure",
  description: "Figure",
  expression,
  unit,
});

async function read(expressions: Partial<Expressions>, from: Answers = answers) {
  const result = await readAnswers(from, { figures: [], ...expressions });
  expect(integrationTestSchema.parse(result)).toEqual(result);
  return result;
}

const readFigure = (expression: string, from?: Answers, unit?: IntegrationUnit) =>
  read({ figures: [figure(expression, unit)] }, from);

const failure = (reason: string) => ({ isSuccessful: false, reason });

test("counts, adds, filters and calculates over the answers of several routes", async () => {
  const expressions = [
    "length(torrents[?state == 'downloading'])",
    "sum(torrents[].speed)",
    "length(queue.records) + length(series)",
    "sum(queue.records[].sizeleft) / sum(queue.records[].size)",
  ];
  const figures = expressions.map((expression, id) => ({ ...figure(expression), id: `${id}` }));
  const result = await read({ figures });
  expect(result.isSuccessful && result.figures.map(({ value }) => value)).toEqual([
    2, 8_400_000, 4, 0.575,
  ]);
});

test("the rows of a list can join the answers of two routes", async () => {
  const list = {
    rows: `let $series = series in queue.records[].{
      name: let $id = seriesId in $series[?id == $id].title | [0],
      done: (size - sizeleft) / size
    }`,
    title: "name",
    detail: "join('', ['Progress of ', name])",
    progress: "done",
    progressScale: "fraction",
  } as const;
  expect(await read({ list })).toEqual({
    isSuccessful: true,
    figures: [],
    list: {
      rows: [
        { title: "Andor", detail: "Progress of Andor", progressPercent: 75 },
        { title: "Severance", detail: "Progress of Severance", progressPercent: 10 },
      ],
      remainingCount: 0,
    },
  });
});

test("a filter that matches nothing is an empty list, and counts zero", async () => {
  const none = "torrents[?state == 'broken']";
  expect(
    await read({ figures: [figure(`length(${none})`)], list: { rows: none, title: "name" } }),
  ).toMatchObject({ figures: [{ value: 0 }], list: { rows: [], remainingCount: 0 } });
});

test.each([
  ["is missing", "torrents[0].size"],
  ["is text", "torrents[0].name"],
  ["cannot be counted, because it is missing", "length(downloads)"],
  ["cannot be added, because it is text", "sum(torrents[].name)"],
  ["is divided by zero", "torrents[0].speed / torrents[2].speed"],
  ["every object has without having answered it", "torrents[0].constructor"],
])("a figure that %s means that the answer changed", async (_reason, expression) => {
  expect(await readFigure(expression)).toEqual(failure("answer-changed"));
});

test.each([
  ["cannot be read", "torrents[?"],
  ["uses a function that does not exist", "count(torrents)"],
  ["forgets what a function needs", "length()"],
  ["is longer than allowed", `torrents${" ".repeat(maximumExpressionLength)}`],
])("an expression that %s is told apart from an answer that changed", async (_reason, invalid) => {
  expect(await readFigure(invalid)).toEqual(failure("invalid-expression"));
});

test("an expression of the list is checked even when there are no rows to read", async () => {
  const list = { rows: "torrents[?speed < `0`]", title: "name", detail: "name[" };
  expect(await read({ list })).toEqual(failure("invalid-expression"));
});

test("an answer that is not JSON, such as the login page of a proxy, says so", async () => {
  const from = { ...answers, queue: "<!doctype html><title>Log in</title>" };
  expect(await readFigure("length(torrents)", from)).toEqual(failure("not-json"));
});

test("an answer may have up to 10 MB, measured in bytes", async () => {
  const answerOf = (bytes: number) => ({ text: `"${"é".repeat(bytes / 2 - 1)}"` });
  expect(await readFigure("length(text)", answerOf(maximumAnswerBytes))).toMatchObject({
    figures: [{ value: maximumAnswerBytes / 2 - 1 }],
  });
  expect(await readFigure("length(text)", answerOf(maximumAnswerBytes + 2))).toEqual(
    failure("answer-too-large"),
  );
});

/** Compares every number with every other, which takes minutes. */
const endless = "length(numbers[?length($.numbers[?@ == `-1`]) > `0`])";
const numbers = { numbers: JSON.stringify(Array.from({ length: 200_000 }, (_, index) => index)) };

test("an endless expression is stopped after a second, while the server goes on", async () => {
  let turns = 0;
  const heartbeat = setInterval(() => turns++, 20);
  const start = performance.now();
  expect(await readFigure(endless, numbers)).toEqual(failure("expression-timeout"));
  const duration = performance.now() - start;
  clearInterval(heartbeat);
  expect(duration).toBeGreaterThan(1_000);
  expect(duration).toBeLessThan(3_000);
  expect(turns).toBeGreaterThan(30);
});

test("an expression that takes too much memory is stopped, and the server survives", async () => {
  const withLittleMemory = createExpressions({
    memoryInMegabytes: 16,
    timeoutInMilliseconds: 30_000,
  });
  const pairs = "numbers[].{all: $.numbers[].[@, @, @, @]}";
  expect(await withLittleMemory(numbers, { figures: [figure(`length(${pairs})`)] })).toEqual(
    failure("expression-timeout"),
  );
  expect(await readFigure("length(torrents)")).toMatchObject({ figures: [{ value: 3 }] });
});

test("an expression sees the answers and nothing else", async () => {
  const everything = figure("to_string(@)", "text");
  expect(await read({ figures: [everything] }, { status: `{"ok":true}` })).toMatchObject({
    figures: [{ value: `{"status":{"ok":true}}` }],
  });
});
