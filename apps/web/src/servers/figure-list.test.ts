import type { Figures } from "@varanda/contract";
import { expect, test } from "vitest";
import { figureList } from "./figure-list.ts";

const gpu = { usedPercent: 99, memoryUsedPercent: 20, temperatureInCelsius: 70 };
const disk = { usedBytes: 9, totalBytes: 10 };
const figures: Figures = {
  processor: { usedPercent: 100, temperatureInCelsius: 80 },
  memory: { usedPercent: 89.9, usedBytes: 8, totalBytes: 16 },
  gpus: [{ id: "0", name: "Radeon", ...gpu }],
  disks: [
    { id: "/", name: null, usedPercent: 90, ...disk },
    { id: "/films", name: "/films", usedPercent: 40, ...disk },
  ],
  uptimeInSeconds: 1,
};
const everything = { hiddenFigures: [], disks: [] };
const idsOf = (list: ReturnType<typeof figureList>) => list.map(({ id }) => id);

test("shows everything until something is hidden", () => {
  expect(idsOf(figureList(figures, everything))).toEqual([
    "processor",
    "memory",
    "gpu 0",
    "disk /",
    "disk /films",
  ]);
  const chosen = figureList(figures, {
    hiddenFigures: ["memory", "gpu", "temperature"],
    disks: [
      { id: "/", name: "", isShown: false },
      { id: "/films", name: "Films", isShown: true },
      { id: "/unplugged", name: "Old", isShown: true },
    ],
  });
  expect(idsOf(chosen)).toEqual(["processor", "disk /films"]);
  expect(chosen[0]?.temperatureInCelsius).toBeNull();
  expect(chosen[1]?.name).toBe("Films");
});

test("only what fills up is ever almost full", () => {
  const almostFull = figureList(figures, everything).filter(({ isAlmostFull }) => isAlmostFull);
  expect(idsOf(almostFull)).toEqual(["disk /"]);
});

test("names a GPU only when there is another", () => {
  const nameOfGpus = (gpus: Figures["gpus"]) =>
    figureList({ ...figures, gpus }, everything)
      .filter(({ kind }) => kind === "gpu")
      .map(({ name }) => name);
  expect(nameOfGpus(figures.gpus)).toEqual([null]);
  expect(nameOfGpus([...figures.gpus, { id: "1", name: "Arc", ...gpu }])).toEqual([
    "Radeon",
    "Arc",
  ]);
});
