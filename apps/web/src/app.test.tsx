import { defaultHeader, defaultIdentity } from "@varanda/contract";
import "./i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./app.tsx";
import { createQueryClient } from "./query-client.ts";

// Missing from the test environment.
Element.prototype.scrollIntoView = () => {};
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};
window.matchMedia ??= () =>
  Object.assign(new EventTarget(), { matches: false }) as unknown as MediaQueryList;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderWithResponses(...responses: Response[]) {
  const fetch = vi.fn();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  renderWithFetch(fetch);
}

function renderWithFetch(
  fetch: (path: string, init?: RequestInit) => Promise<Response>,
  appearance?: object,
  path = "/",
) {
  // The look has its own tests, so it usually fails, and every other request is about something else.
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path !== "/api/appearance") return fetch(path, init);
    return appearance
      ? Response.json(appearance)
      : Response.json({ error: "internal-error" }, { status: 500 });
  });
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  const router = createMemoryRouter([{ path: "*", element: <App /> }], { initialEntries: [path] });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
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

test("shows the login form at an address below the Settings, without leaving it", async () => {
  const router = renderWithFetch(
    async () => Response.json({ state: "logged-out" }),
    undefined,
    "/settings/code",
  );

  expect(await screen.findByLabelText("Password")).toBeTruthy();
  expect(router.state.location.pathname).toBe("/settings/code");
});

test("opens a section of the Settings by its address", async () => {
  const router = renderWithFetch(
    async (path) => {
      if (path === "/api/access") return Response.json({ state: "administrator" });
      if (path === "/api/settings") {
        return Response.json({
          checkIntervalInSeconds: 60,
          integrationIntervalInSeconds: 30,
          searchEngine: "google",
          opensInNewTab: false,
          temperatureUnit: "celsius",
          sizeUnit: "automatic",
          statusShownAs: "text",
          openNetworks: [],
          trustedProxies: [],
          customJavaScript: [],
        });
      }
      return new Promise<Response>(() => {});
    },
    {
      identity: defaultIdentity,
      customCss: [],
      choice: {
        themeId: "morning",
        changesWithTime: false,
        changes: [
          { startsAt: "07:00", themeId: "morning" },
          { startsAt: "19:00", themeId: "night" },
        ],
      },
      themes: [],
    },
    "/settings/code",
  );

  expect(await screen.findByRole("region", { name: "Custom code" })).toBeTruthy();
  expect(router.state.location.pathname).toBe("/settings/code");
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
        integrationIntervalInSeconds: 30,
        searchEngine: "google",
        opensInNewTab: false,
        temperatureUnit: "celsius",
        sizeUnit: "automatic",
        statusShownAs: "text",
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
  fireEvent.click(screen.getByRole("button", { name: /Service Group/ }));
  fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "Media" } });
  fireEvent.click(screen.getByRole("button", { name: "Add Group" }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByLabelText("Password")).toBeTruthy();
});

test("the tab says that the Page is being edited until the editor is left", async () => {
  renderWithFetch(
    async (path) => {
      if (path === "/api/access") return Response.json({ state: "administrator" });
      if (path === "/api/page") {
        return Response.json({ width: "normal", header: defaultHeader, blocks: [] });
      }
      return new Promise<Response>(() => {});
    },
    {
      identity: { ...defaultIdentity, name: "Home lab" },
      customCss: [],
      choice: {
        themeId: "morning",
        changesWithTime: false,
        changes: [
          { startsAt: "07:00", themeId: "morning" },
          { startsAt: "19:00", themeId: "night" },
        ],
      },
      themes: [],
    },
  );
  await waitFor(() => expect(document.title).toBe("Home lab"));

  // Hidden, because the test environment does not open popovers.
  fireEvent.click(await screen.findByRole("link", { name: "Edit page", hidden: true }));
  await waitFor(() => expect(document.title).toBe("Editing the page — Home lab"));

  fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
  await waitFor(() => expect(document.title).toBe("Home lab"));
});
