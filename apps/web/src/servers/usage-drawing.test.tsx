import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import type { UsageMoment } from "@varanda/contract";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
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
});

function draw(history: UsageMoment[]) {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const figure = {
    id: "processor",
    kind: "processor",
    name: null,
    isAlmostFull: false,
    shownAs: "history",
    usedPercent: 50,
    usedAt: (moment: UsageMoment) => moment.processor,
  } as const;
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

test.each([
  ["no reading", []],
  ["no value", [at(3, null)]],
])("a History chart with %s says it is collecting", (_, history) => {
  const chart = draw(history);

  expect(chart?.getAttribute("aria-hidden")).toBeNull();
  expect(read(chart)).toBe("Collecting history (5 min)…");
  expect(summaryOf()?.textContent).toBe("");
});
