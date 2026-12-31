import {
  type IntegrationDraftTestRequest,
  type IntegrationFailure,
  type IntegrationTest,
  integrationDraftTestSchema,
  integrationPreviewSchema,
} from "@varanda/contract";
import { beforeEach, expect, test } from "vitest";
import { createIntegrationDrafts } from "./drafts.ts";
import type { FetchResult, Question } from "./ports.ts";
import type { Expressions } from "./results.ts";

const figure = (id: string) => ({ id, description: id, expression: id, unit: "number" as const });
const list = { rows: "rows", title: "name" };
const rows = { rows: [{ title: "Andor", detail: null, progressPercent: null }], remainingCount: 0 };

const request: IntegrationDraftTestRequest = {
  definition: {
    key: { kind: "header", name: "X-Api-Key", pattern: "{key}" },
    extraFields: [
      { name: "library", label: "Library", default: "main" },
      { name: "shelf", label: "Shelf" },
    ],
    routes: [{ name: "films", path: "/films/{library}" }],
    figures: [figure("one"), figure("two")],
    list,
  },
  address: "http://nas:8989/films",
  acceptsInvalidCertificate: true,
  key: { kind: "typed", text: "typed-key" },
  extraFields: { shelf: "top" },
};

let questions: Question[];
let fetched: FetchResult;
/** By the expression of a figure, or by "rows" for the list. */
let failures: Record<string, IntegrationFailure>;
let readings: Expressions[];
let drafts: ReturnType<typeof createIntegrationDrafts>;

beforeEach(() => {
  questions = [];
  fetched = { isSuccessful: true, answers: { films: "[]" } };
  failures = {};
  readings = [];
  drafts = createIntegrationDrafts({
    fetchAnswers: async (question) => {
      questions.push(question);
      return fetched;
    },
    readAnswers: async (_answers, expressions): Promise<IntegrationTest> => {
      readings.push(expressions);
      const { figures, list } = expressions;
      const used = [...figures.map(({ expression }) => expression), ...(list ? [list.rows] : [])];
      const reason = used.map((expression) => failures[expression]).find(Boolean);
      if (reason) return { isSuccessful: false, reason };
      return {
        isSuccessful: true,
        figures: figures.map(({ id, description }) => ({
          id,
          description,
          unit: "number",
          value: 1,
        })),
        list: list ? rows : null,
      };
    },
  });
});

const evaluate = async (values: Partial<Expressions> = {}) => {
  const { figures } = request.definition;
  const preview = await drafts.evaluate({ answers: { films: "[]" }, figures, list, ...values });
  expect(integrationPreviewSchema.parse(preview)).toEqual(preview);
  return preview;
};

test("asks with what was typed, and gives the answers together with what is read from them", async () => {
  const result = await drafts.test(request);

  expect(integrationDraftTestSchema.parse(result)).toEqual(result);
  expect(questions).toEqual([
    {
      address: "http://nas:8989/films",
      acceptsInvalidCertificate: true,
      routes: request.definition.routes,
      extraFields: { library: "main", shelf: "top" },
      key: { kind: "header", name: "X-Api-Key", pattern: "{key}", text: "typed-key" },
    },
  ]);
  expect(result).toEqual({
    isSuccessful: true,
    answers: { films: "[]" },
    preview: await evaluate(),
  });
});

test("without the key it needs nothing is asked", async () => {
  expect(await drafts.test({ ...request, key: { kind: "none" } })).toEqual({
    isSuccessful: false,
    reason: "missing-key",
  });
  expect(questions).toEqual([]);

  const definition = { ...request.definition, key: { kind: "none" as const } };
  await drafts.test({ ...request, definition });
  // Typed before it was turned off, so it goes nowhere.
  expect(questions[0]?.key).toEqual({ kind: "none" });
});

test("says why the Service gave no answer", async () => {
  fetched = { isSuccessful: false, reason: "unreachable", canBeRefusal: true };
  expect(await drafts.test(request)).toEqual({ isSuccessful: false, reason: "unreachable" });
});

test("reads everything at once when nothing is wrong", async () => {
  expect(await evaluate()).toEqual({
    figures: [
      { id: "one", description: "one", unit: "number", value: 1 },
      { id: "two", description: "two", unit: "number", value: 1 },
    ],
    list: rows,
    failure: null,
    figureFailures: {},
    listFailure: null,
  });
  expect(readings).toHaveLength(1);
});

test("one part that fails is named, and the others keep their values", async () => {
  failures = { two: "invalid-expression" };
  expect(await evaluate()).toMatchObject({
    figures: [{ value: 1 }, { value: null }],
    list: rows,
    failure: null,
    figureFailures: { two: "invalid-expression" },
    listFailure: null,
  });

  failures = { rows: "expression-timeout" };
  expect(await evaluate()).toMatchObject({
    figures: [{ value: 1 }, { value: 1 }],
    list: null,
    failure: null,
    figureFailures: {},
    listFailure: "expression-timeout",
  });
});

test.each<IntegrationFailure>(["not-json", "answer-too-large"])(
  "a failure of the answers themselves, such as %s, is of no part",
  async (reason) => {
    failures = { one: reason };
    expect(await evaluate()).toMatchObject({
      figures: [{ value: null }, { value: null }],
      list: null,
      failure: reason,
      figureFailures: {},
      listFailure: null,
    });
    expect(readings).toHaveLength(1);
  },
);
