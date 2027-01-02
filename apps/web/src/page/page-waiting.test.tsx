import "../i18n.ts";
import { focusManager, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { defaultHeader, type Page } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { newGroup, newService } from "./page-changes.ts";
import { PageScreen } from "./page-screen.tsx";

window.matchMedia ??= () =>
  Object.assign(new EventTarget(), { matches: false }) as unknown as MediaQueryList;

afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
  vi.unstubAllGlobals();
});

const integration = {
  integrationId: "sonarr",
  key: { kind: "none" as const },
  credentials: {},
  extraFields: {},
  hiddenFigures: [],
  hidesList: false,
};
const service = { ...newService(), name: "Sonarr", url: "http://sonarr:8989", integration };
const page: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [{ ...newGroup(), name: "Media", services: [service] }],
};

function show(shown = page, whenListed = () => new Promise<Response>(() => {})) {
  const fetch = vi.fn((path: string) =>
    path === "/api/integrations" ? whenListed() : new Promise<Response>(() => {}),
  );
  vi.stubGlobal("fetch", fetch);
  const client = createQueryClient();
  client.setQueryData(["access"], { state: "administrator", canLogOut: true });
  client.setQueryData(["page"], shown);
  const router = createMemoryRouter([{ path: "*", element: <PageScreen /> }]);
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return () => fetch.mock.calls.filter(([path]) => path === "/api/integrations").length;
}

test("waits to know how large the Banners are, so that none moves afterwards", () => {
  show();

  expect(screen.queryByRole("link", { name: "Sonarr" })).toBeNull();
  expect(screen.getByText("Loading…")).toBeTruthy();
});

test("shows the Page at the first sign that the Integrations cannot be listed", async () => {
  show(page, async () => Response.json({ error: "internal-error" }, { status: 500 }));

  const link = await screen.findByRole("link", { name: "Sonarr" });
  expect(link.closest<HTMLElement>(".varanda-service")?.dataset.size).toBe("medium");
});

test("does not ask for the Integrations when nothing depends on them", () => {
  const plain = { ...service, integration: null };
  const asked = show({
    ...page,
    blocks: [{ ...newGroup(), name: "Media", services: [plain] }],
  });

  expect(screen.getByRole("link", { name: "Sonarr" })).toBeTruthy();
  expect(asked()).toBe(0);
});

test.each([
  ["an error that is tried again", "internal-error", 500],
  ["an error that is not", "integration-not-found", 404],
])(
  "keeps the Page in sight after %s, also when the window gets the focus back",
  async (_, error, status) => {
    vi.useFakeTimers();
    try {
      let isHanging = false;
      const asked = show(page, () =>
        isHanging
          ? new Promise<Response>(() => {})
          : Promise.resolve(Response.json({ error }, { status })),
      );
      // Long enough for every new try.
      await act(() => vi.advanceTimersByTimeAsync(20_000));
      expect(screen.getByRole("link", { name: "Sonarr" })).toBeTruthy();
      expect(asked()).toBeLessThan(10);

      isHanging = true;
      const before = asked();
      await act(async () => {
        focusManager.setFocused(false);
        focusManager.setFocused(true);
        await vi.advanceTimersByTimeAsync(100);
      });
      expect(asked()).toBeGreaterThan(before);
      expect(screen.getByRole("link", { name: "Sonarr" })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  },
);
