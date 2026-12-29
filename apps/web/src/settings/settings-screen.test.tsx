import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { defaultHeader, defaultIdentity } from "@varanda/contract";
import { act } from "react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { SettingsScreen } from "./settings-screen.tsx";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const responses: Record<string, unknown> = {
  "/api/access": { state: "administrator" },
  "/api/page": { width: "normal", header: defaultHeader, blocks: [] },
  "/api/settings": {
    checkIntervalInSeconds: 60,
    searchEngine: "google",
    opensInNewTab: false,
    temperatureUnit: "celsius",
    openNetworks: [],
    trustedProxies: [],
    customJavaScript: [],
  },
  "/api/appearance": {
    identity: defaultIdentity,
    customCss: [],
    choice: {
      themeId: "morning",
      changesWithTime: false,
      changes: [
        { startsAt: "06:00", themeId: "morning" },
        { startsAt: "18:00", themeId: "night" },
      ],
    },
    themes: [],
  },
};

/** Saving never ends, so that the screen can be looked at while it lasts. */
async function showSettings({ savesTheSettings = false } = {}) {
  vi.stubGlobal("fetch", (path: string, { method, body }: RequestInit) => {
    if (method === "GET" && path in responses) {
      return Promise.resolve(Response.json(responses[path]));
    }
    // The first of the requests that saving takes.
    if (savesTheSettings && path === "/api/settings") {
      return Promise.resolve(new Response(body));
    }
    return new Promise<Response>(() => {});
  });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element: <SettingsScreen /> }])} />
    </QueryClientProvider>,
  );
  const name = await screen.findByLabelText<HTMLInputElement>("Installation name");
  const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
  const discard = () => screen.queryByRole("button", { name: "Discard" });
  const type = (value: string) => fireEvent.change(name, { target: { value } });
  return { name, save, discard, type };
}

test("there is nothing to save or discard until something differs from what is saved", async () => {
  const { save, discard, type } = await showSettings();
  expect(save.disabled).toBe(true);
  expect(discard()).toBeNull();

  type("Home");
  expect(save.disabled).toBe(false);
  expect(discard()).toBeTruthy();

  type("Varanda");
  expect(save.disabled).toBe(true);
  expect(discard()).toBeNull();
});

test("Discard brings the saved values back", async () => {
  const { name, save, discard, type } = await showSettings();
  const newTab = screen.getByLabelText<HTMLInputElement>("Open Services in a new tab");
  type("Home");
  fireEvent.click(newTab);

  fireEvent.click(screen.getByRole("button", { name: "Discard" }));

  expect(name.value).toBe("Varanda");
  expect(newTab.checked).toBe(false);
  expect(save.disabled).toBe(true);
  expect(discard()).toBeNull();
});

test("says that it is saving, and takes no other action meanwhile", async () => {
  const { save, discard, type } = await showSettings();
  type("Home");

  fireEvent.click(save);

  expect(await screen.findByRole("button", { name: "Saving…" })).toBe(save);
  expect(save.disabled).toBe(true);
  expect(save.getAttribute("aria-busy")).toBe("true");
  expect((discard() as HTMLButtonElement).disabled).toBe(true);
});

test("the changes count as unsaved until every part of them is saved", async () => {
  const { save, discard } = await showSettings({ savesTheSettings: true });
  fireEvent.change(screen.getByLabelText("Seconds between Checks"), { target: { value: "30" } });

  fireEvent.click(save);
  await screen.findByRole("button", { name: "Saving…" });
  // Time for the answer about the settings to arrive.
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

  expect(screen.getByText("Not saved")).toBeTruthy();
  expect(discard()).toBeTruthy();
});

test("with an invalid value, Save stays clickable and does not save", async () => {
  const { save, type } = await showSettings();
  type("   ");
  expect(save.disabled).toBe(false);

  fireEvent.click(save);

  expect(screen.queryByRole("button", { name: "Saving…" })).toBeNull();
});

test("says that Your Themes need no saving, and what to do before an Export", async () => {
  const { type } = await showSettings();
  expect(
    screen.getByText("Themes you create, edit or delete here are saved immediately."),
  ).toBeTruthy();

  type("Home");

  expect(screen.getByText("Save or discard your changes first.")).toBeTruthy();
});
