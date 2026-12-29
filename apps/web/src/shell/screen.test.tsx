import { defaultHeader } from "@varanda/contract";
import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { Screen } from "./index.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function showScreen() {
  const read: Record<string, unknown> = {
    "/api/access": { state: "administrator" },
    "/api/page": { width: "normal", header: defaultHeader, blocks: [] },
  };
  vi.stubGlobal("fetch", (path: string) =>
    path in read ? Promise.resolve(Response.json(read[path])) : new Promise<Response>(() => {}),
  );
  const element = (
    <Screen name="page" top={{ parts: {} }}>
      <p>Content</p>
    </Screen>
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
}

test("the menu is a navigation landmark named after its button", async () => {
  showScreen();

  // Closed, it has no accessible name to ask for, so the end-to-end test asks once it is open.
  const menu = await screen.findByRole("navigation", { hidden: true });

  expect(menu.getAttribute("aria-label")).toBe("Menu");
  expect(within(menu).getByRole("link", { name: "Settings", hidden: true })).toBeTruthy();
});

test("the first thing to focus is a link that moves the focus to the content", () => {
  showScreen();
  const skip = screen.getByRole("link", { name: "Skip to content" });
  expect(document.querySelector("a[href], button, input, [tabindex]")).toBe(skip);

  fireEvent.click(skip);

  expect(document.activeElement).toBe(screen.getByRole("main"));
});
