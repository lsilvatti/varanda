import type { UsageMoment } from "@varanda/contract";
import { expect, test } from "vitest";
import { historyColumns } from "./history-columns.ts";

const start = Date.parse("2030-01-01T00:00:00Z");
const at = (second: number, processor: number | null): UsageMoment => ({
  readAt: new Date(start + second * 1000).toISOString(),
  processor,
  memory: null,
  gpus: [],
  adapters: [],
});
const columnsOf = (...history: UsageMoment[]) =>
  historyColumns(history, ({ processor }) => processor);
const values = (columns: ReturnType<typeof columnsOf>) => columns.map(({ value }) => value);

test("averages each stretch of time, and keeps the empty ones", () => {
  const columns = columnsOf(at(0, 10), at(5, 20), at(10, null), at(31, 40));
  expect(columns).toHaveLength(30);
  expect(values(columns).slice(-5)).toEqual([null, 15, null, null, 40]);
  expect(columns.at(-1)?.startsAt).toBe(start + 30_000);
});

test("a new reading moves what is drawn without changing it", () => {
  const history = [at(3, 10), at(8, 30), at(13, 50)];
  expect(values(columnsOf(...history)).slice(-2)).toEqual([20, 50]);
  expect(values(columnsOf(...history, at(23, 70))).slice(-3)).toEqual([20, 50, 70]);
});

test("draws nothing before the first reading", () => {
  expect(columnsOf()).toEqual([]);
});
