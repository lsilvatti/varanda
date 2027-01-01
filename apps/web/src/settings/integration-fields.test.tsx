import "../i18n.ts";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Integration } from "@varanda/contract";
import { afterEach, expect, test, vi } from "vitest";
import { ApiError } from "../api.ts";
import en from "../locales/en.json" with { type: "json" };
import pt from "../locales/pt.json" with { type: "json" };
import { IntegrationFields } from "./integration-fields.tsx";

afterEach(cleanup);

const builtIn: Integration = {
  id: "jellyfin",
  testedVersion: "10.10.0",
  category: "media",
  definition: {
    integrationFormat: 1,
    origin: "builtin",
    name: "Jellyfin",
    key: { kind: "header", name: "X-Emby-Token", pattern: "{key}" },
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
};

const created: Integration = {
  id: "11111111-1111-4111-8111-111111111111",
  testedVersion: null,
  definition: {
    integrationFormat: 1,
    origin: "created",
    name: "My Media",
    key: { kind: "none" },
    extraFields: [],
    routes: [{ name: "status", path: "/api/status" }],
    figures: [{ id: "items", description: "Items", expression: "status.count", unit: "number" }],
  },
};

const imported: Integration = {
  id: "22222222-2222-4222-8222-222222222222",
  testedVersion: null,
  definition: {
    integrationFormat: 1,
    origin: "imported",
    name: "Imported NAS",
    key: { kind: "none" },
    extraFields: [],
    routes: [{ name: "status", path: "/api/status" }],
    figures: [{ id: "disks", description: "Disks", expression: "status.disks", unit: "number" }],
  },
};

function renderFields(overrides?: Partial<Parameters<typeof IntegrationFields>[0]>) {
  const handlers = {
    onCreateIntegration: vi.fn(),
    onViewIntegration: vi.fn(),
    onEditIntegration: vi.fn(),
    onDuplicateIntegration: vi.fn(),
    onExportIntegration: vi.fn(),
    onImportIntegrationFile: vi.fn(),
    onDeleteIntegration: vi.fn(),
  };
  render(
    <IntegrationFields
      integrations={[builtIn, created, imported]}
      servicesByIntegration={new Map()}
      {...handlers}
      {...overrides}
    />,
  );
  return handlers;
}

test("offers View and Duplicate for ready-made Integrations and Edit, Duplicate, Export and Delete for custom ones", () => {
  const handlers = renderFields();

  const readyMade = within(screen.getByRole("list", { name: "Ready-made" }));
  expect(readyMade.getByText("Jellyfin")).toBeTruthy();
  expect(readyMade.getByText("Movies")).toBeTruthy();
  fireEvent.click(readyMade.getByRole("button", { name: "View Jellyfin" }));
  expect(handlers.onViewIntegration).toHaveBeenCalledWith(builtIn);
  fireEvent.click(readyMade.getByRole("button", { name: "Duplicate Jellyfin" }));
  expect(handlers.onDuplicateIntegration).toHaveBeenCalledWith(builtIn);
  expect(readyMade.queryByRole("button", { name: /Edit/ })).toBeNull();
  expect(readyMade.queryByRole("button", { name: /Export/ })).toBeNull();
  expect(readyMade.queryByRole("button", { name: /Delete/ })).toBeNull();

  const own = within(screen.getByRole("list", { name: "Your Integrations" }));
  expect(own.getByText("My Media")).toBeTruthy();
  expect(own.getByText("Created here")).toBeTruthy();
  expect(own.getByText("Imported NAS")).toBeTruthy();
  expect(own.getByText("Imported")).toBeTruthy();

  fireEvent.click(own.getByRole("button", { name: "Edit My Media" }));
  expect(handlers.onEditIntegration).toHaveBeenCalledWith(created);
  fireEvent.click(own.getByRole("button", { name: "Export My Media" }));
  expect(handlers.onExportIntegration).toHaveBeenCalledWith(created);
  fireEvent.click(own.getByRole("button", { name: "Export Imported NAS" }));
  expect(handlers.onExportIntegration).toHaveBeenCalledWith(imported);
  fireEvent.click(own.getByRole("button", { name: "Delete My Media" }));
  expect(handlers.onDeleteIntegration).toHaveBeenCalledWith(created);
});

test("disables Delete and names the Services using an Integration in use", () => {
  renderFields({
    servicesByIntegration: new Map([[created.id, ["Living Room Jellyfin", "Bedroom TV"]]]),
  });

  const own = within(screen.getByRole("list", { name: "Your Integrations" }));
  const deleteCreated = own.getByRole<HTMLButtonElement>("button", { name: "Delete My Media" });
  expect(deleteCreated.disabled).toBe(true);
  const explanationId = deleteCreated.getAttribute("aria-describedby");
  expect(explanationId).toBeTruthy();
  expect(document.getElementById(explanationId ?? "")?.textContent).toBe(
    "Cannot be deleted while used by Living Room Jellyfin and Bedroom TV.",
  );

  const deleteImported = own.getByRole<HTMLButtonElement>("button", {
    name: "Delete Imported NAS",
  });
  expect(deleteImported.disabled).toBe(false);
  expect(deleteImported.getAttribute("aria-describedby")).toBeNull();
});

test("shows an empty state when the Administrator has no custom Integrations yet", () => {
  const handlers = renderFields({ integrations: [builtIn] });

  expect(screen.queryByRole("list", { name: "Your Integrations" })).toBeNull();
  expect(
    screen.getByText(
      "No custom Integrations yet. Create one, import an Integration File, or duplicate a ready-made one to customize it.",
    ),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Create an Integration" }));
  expect(handlers.onCreateIntegration).toHaveBeenCalledOnce();
});

test("filters ready-made Integrations by search query and category, and notes immediate saving", () => {
  const extraBuiltIns: Integration[] = [
    builtIn,
    {
      ...builtIn,
      id: "sonarr",
      category: "downloads",
      definition: { ...builtIn.definition, name: "Sonarr" },
    },
    {
      ...builtIn,
      id: "radarr",
      category: "downloads",
      definition: { ...builtIn.definition, name: "Radarr" },
    },
    {
      ...builtIn,
      id: "pi-hole",
      category: "network",
      definition: { ...builtIn.definition, name: "Pi-hole" },
    },
  ];
  renderFields({ integrations: extraBuiltIns });

  expect(
    screen.getByText(
      "Integrations you create, import, edit, duplicate or delete here are saved immediately.",
    ),
  ).toBeTruthy();

  const readyList = () => within(screen.getByRole("list", { name: "Ready-made" }));
  expect(readyList().getAllByRole("listitem")).toHaveLength(4);

  fireEvent.click(screen.getByRole("button", { name: /^Automation and downloads/ }));
  expect(readyList().getAllByRole("listitem")).toHaveLength(2);
  expect(readyList().getByText("Sonarr")).toBeTruthy();
  expect(readyList().queryByText("Jellyfin")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: /^All \(4\)/ }));
  fireEvent.change(screen.getByRole("searchbox", { name: "Filter ready-made" }), {
    target: { value: "pihole" },
  });
  // Matches Pi-hole via accent/case-insensitive search on name ("pi-hole" -> wait: hyphen stays, search "pi-hole").
  fireEvent.change(screen.getByRole("searchbox", { name: "Filter ready-made" }), {
    target: { value: "pi-hole" },
  });
  expect(readyList().getAllByRole("listitem")).toHaveLength(1);
  expect(readyList().getByText("Pi-hole")).toBeTruthy();
});

test("renders Your Integrations above Ready-made with action feedback next to Your Integrations and scrolls it into view", () => {
  const scrollIntoView = vi.fn();
  const original = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = scrollIntoView;

  try {
    const handlers = {
      onCreateIntegration: vi.fn(),
      onViewIntegration: vi.fn(),
      onEditIntegration: vi.fn(),
      onDuplicateIntegration: vi.fn(),
      onExportIntegration: vi.fn(),
      onImportIntegrationFile: vi.fn(),
      onDeleteIntegration: vi.fn(),
    };
    const { rerender } = render(
      <IntegrationFields
        integrations={[builtIn, created]}
        servicesByIntegration={new Map()}
        {...handlers}
      />,
    );
    expect(scrollIntoView).not.toHaveBeenCalled();

    const isBefore = (first: Element, second: Element) =>
      Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

    rerender(
      <IntegrationFields
        integrations={[builtIn, created]}
        servicesByIntegration={new Map()}
        error={new ApiError("integration-file-not-accepted")}
        {...handlers}
      />,
    );

    const readyMadeList = screen.getByRole("list", { name: "Ready-made" });
    const importButton = screen.getByRole("button", { name: "Import Integration File" });
    const ownList = screen.getByRole("list", { name: "Your Integrations" });
    const alert = screen.getByRole("alert");

    expect(isBefore(importButton, alert)).toBe(true);
    expect(isBefore(alert, ownList)).toBe(true);
    expect(isBefore(ownList, readyMadeList)).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });

    scrollIntoView.mockClear();
    rerender(
      <IntegrationFields
        integrations={[builtIn, created]}
        servicesByIntegration={new Map()}
        importedName="Imported NAS"
        {...handlers}
      />,
    );

    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Imported NAS was imported.");
    expect(isBefore(importButton, status)).toBe(true);
    expect(isBefore(status, ownList)).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });

    scrollIntoView.mockClear();
    rerender(
      <IntegrationFields
        integrations={[builtIn, created]}
        servicesByIntegration={new Map()}
        duplicatedName="Jellyfin copy"
        {...handlers}
      />,
    );

    const duplicated = screen.getByRole("status");
    expect(duplicated.textContent).toBe("Jellyfin copy was added.");
    expect(isBefore(importButton, duplicated)).toBe(true);
    expect(isBefore(duplicated, ownList)).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
  } finally {
    Element.prototype.scrollIntoView = original;
  }
});

test("keeps Integrations translations in sync between English and Portuguese and avoids safe/verified claims", () => {
  const keys = (object: Record<string, unknown>, prefix = ""): string[] =>
    Object.entries(object)
      .flatMap(([key, value]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        return typeof value === "object" && value !== null
          ? keys(value as Record<string, unknown>, path)
          : [path];
      })
      .sort();

  const values = (object: Record<string, unknown>): string[] =>
    Object.values(object).flatMap((value) =>
      typeof value === "object" && value !== null
        ? values(value as Record<string, unknown>)
        : [String(value)],
    );

  expect(keys(en.integrations)).toEqual(keys(pt.integrations));
  expect(en.errors["integration-in-use-named"]).toBeTruthy();
  expect(pt.errors["integration-in-use-named"]).toBeTruthy();
  for (const copy of [...values(en.integrations), ...values(pt.integrations)]) {
    expect(copy).not.toMatch(/\b(safe|verified|segur[ao]|verificad[ao])\b/i);
  }
});
