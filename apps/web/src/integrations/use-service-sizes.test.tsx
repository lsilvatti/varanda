import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { IntegrationReport } from "@varanda/contract";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { newService } from "../page/page-changes.ts";
import { createQueryClient } from "../query-client.ts";
import { integrationReportQueryKey } from "./use-integration-report.ts";
import { integrationsQueryKey } from "./use-integrations.ts";
import { useServiceSizes } from "./use-service-sizes.ts";

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const service = {
  ...newService(),
  integration: {
    integrationId: "sonarr",
    key: { kind: "none" as const },
    credentials: {},
    extraFields: {},
    hiddenFigures: [],
    hidesList: false,
  },
};
const reportWith = (titles: string[] | null): IntegrationReport => ({
  figures: [],
  list: titles && {
    rows: titles.map((title) => ({ title, detail: null, progressPercent: null })),
    remainingCount: 0,
  },
  failure: null,
});

/** With an Integration known to have a list, which its Banner follows. */
function open(shown = service) {
  const client = createQueryClient();
  client.setQueryData(integrationsQueryKey, {
    integrations: [{ id: "sonarr", definition: { figures: [], list: {} } }],
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useServiceSizes([shown]).sizeOf(shown), { wrapper });
  return {
    size: () => result.current,
    answer: async (titles: string[] | null) => {
      await act(async () => {
        client.setQueryData(integrationReportQueryKey(shown.id, "sonarr"), reportWith(titles));
        // The answer reaches whoever shows it in the next turn.
        await new Promise((resolve) => setTimeout(resolve));
      });
    },
  };
}

test("an Automatic Banner grows with its list and shrinks without it", async () => {
  const { size, answer } = open();
  expect(size()).toBe("medium");
  await answer(["The Pitt"]);
  expect(size()).toBe("large");
  await answer([]);
  expect(size()).toBe("medium");
});

test("an answer without the list changes nothing, so that a failure moves no Service", async () => {
  const { size, answer } = open();
  await answer(["The Pitt"]);
  await answer(null);
  expect(size()).toBe("large");
});

test("the next visit starts with the size of the last one", async () => {
  await open().answer(["The Pitt"]);
  cleanup();
  expect(open().size()).toBe("large");
});

test("a chosen size does not follow the list", async () => {
  const { size, answer } = open({ ...service, size: "large" });
  await answer([]);
  expect(size()).toBe("large");
});
