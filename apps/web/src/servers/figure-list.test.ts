import {
  type FigureChoice,
  type FigureKind,
  type Figures,
  usualFigureChoices,
} from "@varanda/contract";
import { expect, test } from "vitest";
import { blockContent, figureList } from "./figure-list.ts";

const gpu = { usedPercent: 99, memoryUsedPercent: 20, temperatureInCelsius: 70 };
const disk = { amount: { usedBytes: 9, totalBytes: 10 } };
const figures: Figures = {
  processor: { name: "Ryzen", usedPercent: 100, temperatureInCelsius: 80 },
  memory: { usedPercent: 89.9, amount: { usedBytes: 8, totalBytes: 16 } },
  gpus: [{ id: "0", name: "Radeon", ...gpu }],
  disks: [
    { id: "/", name: null, usedPercent: 90, ...disk },
    { id: "/films", name: "/films", usedPercent: 40, ...disk },
  ],
  adapters: [{ id: "eth0", name: "eth0", receivedPerSecond: 10, sentPerSecond: 20 }],
  uptimeInSeconds: 1,
};
const everything: Parameters<typeof figureList>[1] = {
  figuresShownAs: "meter",
  figureChoices: usualFigureChoices,
  almostFullPercent: 90,
  disks: [],
  adapters: [],
};
type Changes = Partial<Record<FigureKind, Partial<FigureChoice>>>;
const choicesWith = (changes: Changes) =>
  usualFigureChoices.map((choice) => ({ ...choice, ...changes[choice.kind] }));
const listWith = (changes: Changes) =>
  figureList(figures, { ...everything, figureChoices: choicesWith(changes) });
const idsOf = (list: ReturnType<typeof figureList>) => list.map(({ id }) => id);

test("shows everything until something is hidden", () => {
  expect(idsOf(figureList(figures, everything))).toEqual([
    "processor",
    "memory",
    "gpu 0",
    "disk /",
    "disk /films",
    "adapter eth0 received",
    "adapter eth0 sent",
  ]);
  const chosen = figureList(figures, {
    ...everything,
    figureChoices: choicesWith({
      processor: { hiddenDetails: ["temperature"] },
      memory: { isShown: false },
      gpu: { isShown: false },
      adapters: { isShown: false },
    }),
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
  const almostFullFrom = (almostFullPercent: number | null) =>
    idsOf(
      figureList(figures, { ...everything, almostFullPercent }).filter(
        ({ isAlmostFull }) => isAlmostFull,
      ),
    );
  expect(almostFullFrom(90)).toEqual(["disk /"]);
  expect(almostFullFrom(89)).toEqual(["memory", "disk /"]);
  expect(almostFullFrom(91)).toEqual([]);
  expect(almostFullFrom(null)).toEqual([]);
});

test("gives the processor and every GPU their model, under the usual name", () => {
  const modelsOf = (value: Figures) =>
    figureList(value, everything)
      .filter(({ kind }) => kind === "processor" || kind === "gpu")
      .map(({ name, model }) => [name, model]);
  expect(modelsOf(figures)).toEqual([
    [null, "Ryzen"],
    [null, "Radeon"],
  ]);
  expect(
    modelsOf({
      ...figures,
      processor: { name: null, usedPercent: 1, temperatureInCelsius: null },
      gpus: [
        { id: "0", ...gpu, name: "" },
        { id: "1", ...gpu, name: "Arc" },
      ],
    }),
  ).toEqual([
    [null, null],
    [null, null],
    [null, "Arc"],
  ]);
});

test("follows the order that was chosen, with the GPUs and the disks together", () => {
  const list = figureList(figures, {
    ...everything,
    figureChoices: usualFigureChoices.toReversed(),
  });
  expect(idsOf(list)).toEqual([
    "adapter eth0 received",
    "adapter eth0 sent",
    "disk /",
    "disk /films",
    "gpu 0",
    "memory",
    "processor",
  ]);
});

test("follows the style of the Block, except where a figure has its own", () => {
  const stylesOf = (figuresShownAs: "ring" | "history", changes: Changes) =>
    figureList(figures, {
      ...everything,
      figuresShownAs,
      figureChoices: choicesWith(changes),
    }).map(({ id, shownAs }) => [id, shownAs]);

  expect(stylesOf("ring", { memory: { shownAs: "number" } })).toEqual([
    ["processor", "ring"],
    ["memory", "number"],
    ["gpu 0", "ring"],
    ["disk /", "ring"],
    ["disk /films", "ring"],
    ["adapter eth0 received", "number"],
    ["adapter eth0 sent", "number"],
  ]);
  // Disks have no history.
  expect(stylesOf("history", {})).toContainEqual(["disk /", "meter"]);
  expect(stylesOf("history", { disks: { shownAs: "ring" } })).toContainEqual(["disk /", "ring"]);
});

test("a label takes the place of the usual name, but not of the name of a disk", () => {
  const list = figureList(figures, {
    ...everything,
    figureChoices: choicesWith({
      processor: { label: "Chip" },
      memory: { label: "RAM" },
      gpu: { label: "Graphics" },
      disks: { label: "Storage" },
      adapters: { isShown: false },
    }),
    disks: [{ id: "/films", name: "Films", isShown: true }],
  });
  expect(list.map(({ name }) => name)).toEqual(["Chip", "RAM", "Graphics", "Storage", "Films"]);
});

test("leaves out the details that are hidden, of that figure alone", () => {
  const [processor, memory, card, system] = listWith({
    processor: { hiddenDetails: ["model"] },
    gpu: { hiddenDetails: ["temperature", "memory"] },
    disks: { hiddenDetails: ["amount"] },
  });
  expect(processor).toMatchObject({ model: null, temperatureInCelsius: 80 });
  expect(memory?.amount).toEqual({ usedBytes: 8, totalBytes: 16 });
  expect(card).toMatchObject({
    model: "Radeon",
    temperatureInCelsius: null,
    memoryUsedPercent: null,
  });
  expect(system?.amount).toBeNull();
});

test("the uptime stands between the figures where it was put", () => {
  const contentWith = (figureChoices: FigureChoice[], value = figures) => {
    const { above, uptimeInSeconds, below } = blockContent(value, { ...everything, figureChoices });
    return [idsOf(above), uptimeInSeconds, idsOf(below)];
  };
  const all = [
    "processor",
    "memory",
    "gpu 0",
    "disk /",
    "disk /films",
    "adapter eth0 received",
    "adapter eth0 sent",
  ];
  const [processor, memory, card, disks, adapters, uptime] = usualFigureChoices as [
    FigureChoice,
    FigureChoice,
    FigureChoice,
    FigureChoice,
    FigureChoice,
    FigureChoice,
  ];
  const second = [processor, uptime, memory, card, disks, adapters];

  expect(contentWith(usualFigureChoices)).toEqual([all, 1, []]);
  expect(contentWith(second)).toEqual([["processor"], 1, all.slice(1)]);
  // With nothing to say, it does not part the others.
  expect(contentWith(second, { ...figures, uptimeInSeconds: null })).toEqual([all, null, []]);
  const hidden = second.map((choice) => ({ ...choice, isShown: choice !== uptime }));
  expect(contentWith(hidden)).toEqual([all, null, []]);
});

test("an adapter has a speed for each direction, under the name that was chosen", () => {
  const adapters = (changes: Partial<FigureChoice>, own: typeof everything.adapters = []) =>
    figureList(figures, {
      ...everything,
      figureChoices: choicesWith({ adapters: changes }),
      adapters: own,
    })
      .filter(({ kind }) => kind === "adapter")
      .map(({ direction, model, bytesPerSecond }) => [direction, model, bytesPerSecond]);

  expect(adapters({})).toEqual([
    ["received", "eth0", 10],
    ["sent", "eth0", 20],
  ]);
  expect(adapters({ label: "Cable", hiddenDetails: ["sent"] })).toEqual([
    ["received", "Cable", 10],
  ]);
  expect(adapters({ label: "Cable" }, [{ id: "eth0", name: "Internet", isShown: true }])).toEqual([
    ["received", "Internet", 10],
    ["sent", "Internet", 20],
  ]);
  expect(adapters({}, [{ id: "eth0", name: "", isShown: false }])).toEqual([]);
});

test("an adapter is a number where the Block has a bar or a ring", () => {
  const styleIn = (figuresShownAs: typeof everything.figuresShownAs) =>
    figureList(figures, { ...everything, figuresShownAs }).at(-1)?.shownAs;
  expect((["meter", "ring", "number", "history"] as const).map(styleIn)).toEqual([
    "number",
    "number",
    "number",
    "history",
  ]);
});
