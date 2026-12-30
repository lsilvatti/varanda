import type { ServerReport } from "@varanda/contract";
import { expect, test } from "vitest";
import { reportForVisitors } from "./visitor-view.ts";

const report: ServerReport = {
  state: "online",
  offlineSince: null,
  figures: {
    processor: { name: "Ryzen", usedPercent: 1, temperatureInCelsius: null },
    memory: null,
    gpus: [
      {
        id: "0",
        name: "Radeon",
        usedPercent: 1,
        memoryUsedPercent: null,
        temperatureInCelsius: null,
      },
    ],
    disks: [],
    uptimeInSeconds: null,
  },
  history: [],
};

test.each([
  ["processor", "Ryzen"],
  ["gpu", "Radeon"],
] as const)("the model goes with a hidden %s", (kind, model) => {
  const seen = reportForVisitors(report, { hiddenFigures: [kind], disks: [] });

  expect(JSON.stringify(seen)).not.toContain(model);
});
