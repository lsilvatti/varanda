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
    usedPercent: 50,
    usedAt: (moment: UsageMoment) => moment.processor,
  } as const;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <dl>
        <UsageDrawing figure={figure} shownAs="history" history={history} />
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

test("a History chart says its lowest and highest to a screen reader", () => {
  const chart = draw([at(3, 12), at(13, 80), at(23, 50)]);

  expect(chart?.getAttribute("aria-hidden")).toBeNull();
  expect(read(chart)).toBe("Lowest 12% and highest 80% in the last 5 minutes.");
});

test("a History chart with nothing drawn has nothing to say", () => {
  const chart = draw([at(3, null)]);

  expect(chart?.getAttribute("aria-hidden")).toBe("true");
  expect(chart?.textContent).toBe("");
});
