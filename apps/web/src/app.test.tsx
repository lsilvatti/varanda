import { defaultHeader } from "@varanda/contract";
import "./i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./app.tsx";
import { createQueryClient } from "./query-client.ts";

// Missing from the test environment.
Element.prototype.scrollIntoView = () => {};
window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderWithResponses(...responses: Response[]) {
  const fetch = vi.fn();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  renderWithFetch(fetch);
}

function renderWithFetch(fetch: (path: string, init?: RequestInit) => Promise<Response>) {
  // The look has its own tests, so every other request here is about something else.
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) =>
    path === "/api/appearance"
      ? Response.json({ error: "internal-error" }, { status: 500 })
      : fetch(path, init),
  );
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element: <App /> }])} />
    </QueryClientProvider>,
  );
}

test("recovers from a server failure when the person tries again", async () => {
  renderWithResponses(
    Response.json({ error: "internal-error" }, { status: 500 }),
    Response.json({ state: "logged-out" }),
  );

  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

  expect(await screen.findByLabelText("Password")).toBeTruthy();
});

test("explains why a login was refused", async () => {
  renderWithResponses(
    Response.json({ state: "logged-out" }),
    Response.json({ error: "wrong-password" }, { status: 401 }),
  );

  fireEvent.change(await screen.findByLabelText("Password"), { target: { value: "guess" } });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));

  expect((await screen.findByRole("alert")).textContent).toBe("Wrong password.");
});

test("returns to login when the session ends while the page is open", async () => {
  let state = "administrator";
  renderWithFetch(async (path, { method } = {}) => {
    if (path === "/api/access") return Response.json({ state });
    if (path === "/api/page" && method !== "PUT") {
      return Response.json({ width: "normal", header: defaultHeader, blocks: [] });
    }
    if (path === "/api/statuses") return Response.json({ statuses: [] });
    if (path === "/api/settings") {
      return Response.json({
        checkIntervalInSeconds: 60,
        searchEngine: "google",
        opensInNewTab: false,
        temperatureUnit: "celsius",
        openNetworks: [],
        trustedProxies: [],
        customJavaScript: [],
      });
    }
    state = "logged-out";
    return Response.json({ error: "not-logged-in" }, { status: 401 });
  });

  // Hidden, because the test environment does not open popovers.
  fireEvent.click(await screen.findByRole("link", { name: "Edit page", hidden: true }));
  fireEvent.click(screen.getByRole("button", { name: "Add Block" }));
  fireEvent.click(screen.getByRole("button", { name: "Group" }));
  fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "Media" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByLabelText("Password")).toBeTruthy();
});
