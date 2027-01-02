import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import type { UsageMoment } from "@varanda/contract";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import type { Figure } from "./figure-list.ts";
import { UsageDrawing } from "./usage-drawing.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const at = (seconds: number, processor: number | null): UsageMoment => ({
  readAt: new Date(seconds * 1000).toISOString(),
  processor,
  memory: null,
  gpus: [],
  adapters: [{ id: "eth0", receivedPerSecond: processor ?? 0, sentPerSecond: 0 }],
});

function draw(history: UsageMoment[], changes: Partial<Figure> = {}) {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const figure: Figure = {
    id: "processor",
    kind: "processor",
    name: null,
    isAlmostFull: false,
    shownAs: "history",
    usedPercent: 50,
    valueAt: (moment) => moment.processor,
    ...changes,
  };
  render(
    <QueryClientProvider client={createQueryClient()}>
      <dl>
        <UsageDrawing figure={figure} history={history} />
      </dl>
    </QueryClientProvider>,
  );
  return document.querySelector(".varanda-history");
}

/** What is left for a screen reader. */
function read(element: Element | null) {
  const copy = element?.cloneNode(true) as Element;
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return copy.textContent;
}

const summaryOf = () => document.querySelector(".varanda-history-summary");

test("a History chart writes its window, lowest and highest under it", () => {
  draw([at(3, 12), at(13, 80), at(23, 50)]);

  expect(summaryOf()?.querySelector('[aria-hidden="true"]')?.textContent).toBe(
    "5 min · min 12% · max 80%",
  );
});

test("a History chart says its lowest and highest to a screen reader as a sentence", () => {
  const chart = draw([at(3, 12), at(13, 80), at(23, 50)]);

  expect(chart?.getAttribute("aria-hidden")).toBe("true");
  expect(read(summaryOf())).toBe("Lowest 12% and highest 80% in the last 5 minutes.");
});

test("a History chart of a speed is as tall as its highest column", () => {
  const adapter: Partial<Figure> = {
    kind: "adapter",
    valueAt: ({ adapters }) => adapters[0]?.receivedPerSecond ?? null,
  };
  const heightsOf = (chart: Element | null) =>
    [...(chart?.querySelectorAll<HTMLElement>("div > div") ?? [])].map(({ style }) => style.height);

  const chart = draw([at(3, 500_000), at(13, 2_000_000)], adapter);
  expect(heightsOf(chart)).toEqual(["25%", "100%"]);
  expect(summaryOf()?.querySelector('[aria-hidden="true"]')?.textContent).toBe(
    "5 min · min 500 kB/s · max 2 MB/s",
  );
  cleanup();

  expect(heightsOf(draw([at(3, 0)], adapter))).toEqual(["0%"]);
});

test.each([
  ["no reading", []],
  ["no value", [at(3, null)]],
])("a History chart with %s says it is collecting", (_, history) => {
  const chart = draw(history);

  expect(chart?.getAttribute("aria-hidden")).toBeNull();
  expect(read(chart)).toBe("Collecting history (5 min)…");
  expect(summaryOf()?.textContent).toBe("");
});
