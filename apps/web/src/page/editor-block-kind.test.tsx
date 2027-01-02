import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  defaultHeader,
  type Integrations,
  type IntegrationTest,
  type Page,
} from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";
import { newGroup, newServer } from "./page-changes.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
Element.prototype.scrollIntoView ??= () => {};
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

const catalogIntegrations: Integrations["integrations"] = [
  {
    id: "jellyfin",
    testedVersion: "10.10.0",
    category: "media",
    definition: {
      integrationFormat: 1,
      origin: "builtin",
      name: "Jellyfin",
      key: { kind: "header", name: "Authorization", pattern: 'MediaBrowser Token="{key}"' },
      extraFields: [],
      routes: [{ name: "counts", path: "/Items/Counts" }],
      figures: [
        {
          id: "movies",
          description: { en: "Movies", pt: "Filmes" },
          expression: "counts.MovieCount",
          unit: "number",
        },
      ],
    },
  },
  {
    id: "pi-hole",
    testedVersion: "6.7",
    category: "network",
    definition: {
      integrationFormat: 1,
      origin: "builtin",
      name: "Pi-hole",
      key: { kind: "session", login: "pi-hole" },
      extraFields: [],
      routes: [{ name: "stats", path: "/api/stats" }],
      figures: [
        {
          id: "queries",
          description: { en: "Queries", pt: "Consultas" },
          expression: "stats.queries",
          unit: "number",
        },
      ],
    },
  },
  {
    id: "custom-ha",
    testedVersion: null,
    definition: {
      integrationFormat: 1,
      origin: "created",
      name: "Home Assistant",
      key: { kind: "none" },
      extraFields: [],
      routes: [{ name: "info", path: "/info" }],
      figures: [
        {
          id: "lights",
          description: { en: "Lights on", pt: "Luzes acesas" },
          expression: "info.lights",
          unit: "number",
        },
      ],
    },
  },
];

const testSuccess: IntegrationTest = {
  isSuccessful: true,
  figures: [{ id: "movies", description: "Movies", unit: "number", value: 120 }],
  list: null,
};

const basePage: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [
    { ...newGroup(), name: "Network" },
    { ...newServer(), name: "NAS", address: "http://nas:61208" },
  ],
};

function showEditor(page = basePage) {
  vi.stubGlobal("fetch", (path: string) => {
    if (path === "/api/access")
      return Promise.resolve(Response.json({ state: "administrator", canLogOut: true }));
    if (path === "/api/integrations") {
      return Promise.resolve(Response.json({ integrations: catalogIntegrations }));
    }
    if (path === "/api/integration-tests") return Promise.resolve(Response.json(testSuccess));
    return new Promise<Response>(() => {});
  });
  const element = <EditorScreen page={page} />;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

test("Add Block opens a searchable categorized catalog and adds a Group in two steps", async () => {
  showEditor();
  press("Add Block");

  const dialog = within(screen.getByRole("dialog", { name: "Add Block" }));
  expect(await dialog.findByRole("button", { name: /Jellyfin/ })).toBeTruthy();
  expect(dialog.getByRole("heading", { name: "Structure" })).toBeTruthy();
  expect(dialog.getByRole("heading", { name: "Media and games" })).toBeTruthy();
  expect(dialog.getByRole("heading", { name: "Network and infrastructure" })).toBeTruthy();
  expect(dialog.getByRole("heading", { name: "Your Integrations" })).toBeTruthy();
  expect(document.activeElement).toBe(dialog.getByRole("searchbox", { name: "Search" }));

  fireEvent.click(dialog.getByRole("button", { name: /Service Group/ }));
  const nameInput = dialog.getByLabelText("Group name");
  expect(document.activeElement).toBe(nameInput);
  fireEvent.change(nameInput, { target: { value: "Apps" } });
  fireEvent.click(dialog.getByRole("button", { name: "Add Group" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("heading", { level: 3, name: "Apps" })).toBeTruthy();
  const panel = within(screen.getByRole("form", { name: "Edit Apps" }));
  expect(panel.getByRole("button", { name: "Done" })).toBeTruthy();
});

test("Add Block filters by search, supports keyboard selection, and creates a new Group for an Integration", async () => {
  showEditor();
  press("Add Block");

  const dialog = within(screen.getByRole("dialog", { name: "Add Block" }));
  await dialog.findByRole("button", { name: /Jellyfin/ });

  const search = dialog.getByRole("searchbox", { name: "Search" });
  fireEvent.change(search, { target: { value: "jelly" } });
  expect(dialog.queryByRole("button", { name: /Pi-hole/ })).toBeNull();
  fireEvent.keyDown(search, { key: "Enter" });

  // Step 2 pre-fills the Service name and lets the Administrator create a new Group inline.
  expect(dialog.getByLabelText<HTMLInputElement>("Name").value).toBe("Jellyfin");
  fireEvent.change(dialog.getByLabelText("Group"), { target: { value: "__new__" } });
  expect(dialog.getByLabelText<HTMLInputElement>("New Group name").value).toBe("Media");
  fireEvent.change(dialog.getByLabelText("Link"), { target: { value: "http://nas:8096" } });
  fireEvent.change(dialog.getByLabelText("Key"), { target: { value: "secret" } });

  await act(async () => {
    fireEvent.click(dialog.getByRole("button", { name: "Test connection" }));
  });
  expect(await dialog.findByText("120")).toBeTruthy();

  fireEvent.click(dialog.getByRole("button", { name: "Add to page" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("heading", { level: 3, name: "Media" })).toBeTruthy();
  expect(screen.getByRole("form", { name: "Jellyfin" })).toBeTruthy();
});

test("Add Block on an empty Page creates the first Group along with the Integration", async () => {
  showEditor({ width: "normal", header: defaultHeader, blocks: [] });
  press("Add Block");

  const dialog = within(screen.getByRole("dialog", { name: "Add Block" }));
  fireEvent.click(await dialog.findByRole("button", { name: /Pi-hole/ }));

  expect(dialog.getByLabelText<HTMLInputElement>("New Group name").value).toBe("Network");
  fireEvent.change(dialog.getByLabelText("Link"), { target: { value: "http://192.168.1.2" } });
  fireEvent.click(dialog.getByRole("button", { name: "Add to page" }));

  expect(screen.getByRole("heading", { level: 3, name: "Network" })).toBeTruthy();
  expect(screen.getByRole("form", { name: "Pi-hole" })).toBeTruthy();
});

test("Add Service inside a Group skips the Group selector and offers Plain Service", async () => {
  showEditor();
  press("Add Service to Network");

  const dialog = within(screen.getByRole("dialog", { name: "Add Service to Network" }));
  fireEvent.click(dialog.getByRole("button", { name: /Plain Service/ }));
  expect(dialog.queryByLabelText("Group")).toBeNull();

  fireEvent.change(dialog.getByLabelText("Name"), { target: { value: "Router" } });
  fireEvent.change(dialog.getByLabelText("Link"), { target: { value: "http://192.168.1.1" } });
  fireEvent.click(dialog.getByRole("button", { name: "Add Service" }));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("form", { name: "Router" })).toBeTruthy();
});

test("clicking a Group or Server heading directly opens its panel, and customized Disclosures show a mark", () => {
  showEditor({
    width: "normal",
    header: defaultHeader,
    blocks: [
      { ...newGroup(), name: "Network", background: {} },
      { ...newServer(), name: "NAS", address: "http://nas:61208" },
    ],
  });

  fireEvent.click(screen.getByRole("button", { name: "Network" }));
  const groupPanel = within(screen.getByRole("form", { name: "Edit Network" }));
  expect(groupPanel.getByText("Group background").closest("summary")?.textContent).toContain(
    "(customized)",
  );

  fireEvent.click(screen.getByRole("button", { name: "NAS" }));
  expect(screen.getByRole("form", { name: "Edit NAS" })).toBeTruthy();
});
