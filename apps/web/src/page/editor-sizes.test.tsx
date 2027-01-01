import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { defaultHeader, type Integration, type Page, type Service } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";
import { newGroup, newService } from "./page-changes.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
// Not in the simulated browser, which has no layout.
Element.prototype.scrollIntoView ??= () => {};

beforeEach(() => {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Definition = Integration["definition"];
const withFigures: Definition = {
  integrationFormat: 1,
  origin: "builtin",
  name: "Sonarr",
  key: { kind: "none" },
  extraFields: [],
  routes: [{ name: "series", path: "/series" }],
  figures: [
    {
      id: "series",
      description: { en: "Series", pt: "Séries" },
      expression: "length(series)",
      unit: "number",
    },
  ],
};
const withList: Definition = { ...withFigures, list: { rows: "series", title: "title" } };

const integration = {
  integrationId: "sonarr",
  key: { kind: "none" as const },
  credentials: {},
  extraFields: {},
  hiddenFigures: [],
  hidesList: false,
};

function edit(values: Partial<Service>, definition = withList, titles = ["The Pitt"]) {
  const service = { ...newService(), name: "Sonarr", url: "http://sonarr:8989", ...values };
  const page: Page = {
    width: "normal",
    header: defaultHeader,
    blocks: [{ ...newGroup(), name: "Media", services: [service] }],
  };
  const client = createQueryClient();
  client.setQueryData(["integrations"], {
    integrations: [{ id: "sonarr", testedVersion: "4", category: "media", definition }],
  });
  client.setQueryData(["service-figures", service.id, "sonarr"], {
    figures: [],
    list: {
      rows: titles.map((title) => ({ title, detail: null, progressPercent: null })),
      remainingCount: 0,
    },
    failure: null,
  });
  const element = <EditorScreen page={page} />;
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit Sonarr" }));
}

const field = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Size" });
const shown = () => document.querySelector<HTMLElement>(".varanda-service")?.dataset.size;
const choose = (size: string) => fireEvent.change(field(), { target: { value: size } });

test("offers the sizes that fit what the Banner shows, and says which one is automatic", () => {
  edit({ integration });
  expect([...field().options].map(({ text }) => text)).toEqual([
    "Automatic (Large)",
    "Small",
    "Medium",
    "Large",
    "Wide",
  ]);
  expect(
    screen.getByText("Large while the list has something, and Medium while it is empty."),
  ).toBeTruthy();

  cleanup();
  edit({ integration }, withFigures);
  expect([...field().options].map(({ text }) => text)).toEqual([
    "Automatic (Medium)",
    "Small",
    "Medium",
  ]);
});

test("an empty list makes an Automatic Banner Medium, and leaves a chosen size alone", () => {
  edit({ integration }, withList, []);
  expect(field().options[0]?.text).toBe("Automatic (Medium)");
  expect(shown()).toBe("medium");

  choose("large");
  expect(shown()).toBe("large");
  expect(screen.getByText("The figures and the list.")).toBeTruthy();
});

test("offers no size where there is only one", () => {
  edit({});
  expect(screen.queryByRole("combobox", { name: "Size" })).toBeNull();

  cleanup();
  edit({ integration, shownAs: "tile" });
  expect(screen.queryByRole("combobox", { name: "Size" })).toBeNull();
});

test("shows at once the size chosen, which is undone as one change", () => {
  edit({ integration });
  expect(shown()).toBe("large");

  choose("wide");
  expect(shown()).toBe("wide");
  expect(screen.getByText("The figures beside the list, across two columns.")).toBeTruthy();

  fireEvent.keyDown(window, { key: "z", ctrlKey: true });
  expect(field().value).toBe("");
  expect(shown()).toBe("large");
});

test("a size that no longer fits reads as the one shown, and comes back with the list", () => {
  edit({ integration: { ...integration, hidesList: true }, size: "wide" });
  expect(field().value).toBe("medium");
  expect(shown()).toBe("medium");

  fireEvent.click(screen.getByRole("checkbox", { name: "List", hidden: true }));
  expect(field().value).toBe("wide");
});
