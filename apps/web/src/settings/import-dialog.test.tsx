import "../i18n.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Export, Settings } from "@varanda/contract";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ImportDialog } from "./import-dialog.tsx";

const downloadExport = vi.fn<() => Promise<void>>();

vi.mock("./export-file.ts", async (actual) => ({
  ...(await actual<typeof import("./export-file.ts")>()),
  downloadExport: () => downloadExport(),
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (value = "") {
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent(new Event("close"));
  };
});

afterEach(() => {
  cleanup();
  downloadExport.mockReset();
});

const baseSettings = {
  openNetworks: [],
  trustedProxies: [],
  customJavaScript: [],
} as unknown as Settings;

function makeExport(overrides?: {
  hasJavaScript?: boolean;
  hasServerPassword?: boolean;
  integrationKey?: "none" | "missing";
  integrationPassword?: "none" | "missing";
  integrationsCount?: number;
}): Export {
  return {
    format: 1,
    exportedAt: "2026-04-01T12:00:00.000Z",
    page: {
      width: "normal",
      header: {
        staysAtTop: true,
        background: "none",
        look: { kind: "theme" },
        parts: [],
      },
      blocks: [
        {
          kind: "group",
          id: "g1",
          name: "Media",
          columns: 6,
          hasBackground: true,
          hasBareName: false,
          look: { kind: "theme" },
          services: [
            {
              id: "s1",
              name: "Jellyfin",
              url: "https://jellyfin.local",
              icon: { kind: "none" },
              shownAs: "banner",
              look: { kind: "theme" },
              check: { kind: "none" },
              integration: overrides?.integrationKey
                ? {
                    integrationId: "jellyfin",
                    key: { kind: overrides.integrationKey },
                    credentials: { password: { kind: overrides.integrationPassword ?? "none" } },
                  }
                : null,
            },
          ],
        },
        {
          kind: "server",
          id: "srv1",
          name: "NAS",
          columns: 6,
          url: "http://nas.local:61208",
          password: overrides?.hasServerPassword
            ? { kind: "stored", encrypted: "secret" }
            : { kind: "none" },
          shownAs: "meter",
          look: { kind: "theme" },
          figures: ["processor"],
        },
      ],
    },
    settings: {
      ...baseSettings,
      customJavaScript: overrides?.hasJavaScript
        ? [{ name: "Script", content: "console.log(1);" }]
        : [],
    },
    integrations: Array.from({ length: overrides?.integrationsCount ?? 0 }, (_, index) => ({
      id: `00000000-0000-4000-8000-00000000000${index + 1}`,
      definition: {},
    })),
    images: [],
  } as unknown as Export;
}

function renderDialog(file: Export) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ImportDialog file={file} settings={baseSettings} onClose={() => {}} />
    </QueryClientProvider>,
  );
}

test("groups export date and counts in a summary block and omits warnings when none apply", () => {
  const { container } = renderDialog(makeExport({ integrationsCount: 2 }));

  const summary = container.querySelector(".varanda-import-summary");
  expect(summary).not.toBeNull();
  expect(summary?.textContent).toMatch(/Exported on/);
  expect(summary?.textContent).toContain("Groups: 1. Services: 1. Servers: 1. Integrations: 2.");
  expect(container.querySelector(".varanda-import-warnings")).toBeNull();
});

test("places JavaScript and missing Glances password warnings inside a warnings callout", () => {
  const { container } = renderDialog(makeExport({ hasJavaScript: true, hasServerPassword: true }));

  const warnings = container.querySelector(".varanda-import-warnings");
  expect(warnings).not.toBeNull();
  expect(warnings?.textContent).toContain("The Glances password has to be typed again for: NAS.");
  expect(warnings?.textContent).toContain(
    "This file has JavaScript that runs while you are logged in.",
  );
});

test("names the Services whose Integration needs its key or login again", () => {
  for (const missing of [
    { integrationKey: "missing" },
    { integrationKey: "none", integrationPassword: "missing" },
  ] as const) {
    const { container } = renderDialog(makeExport(missing));
    expect(container.querySelector(".varanda-import-warnings")?.textContent).toBe(
      "The Integration key or login has to be typed again for: Jellyfin.",
    );
    cleanup();
  }

  const { container: withoutKey } = renderDialog(makeExport({ integrationKey: "none" }));
  expect(withoutKey.querySelector(".varanda-import-warnings")).toBeNull();
});

test("announces when the current configuration has been exported from the dialog", async () => {
  downloadExport.mockResolvedValueOnce(undefined);
  renderDialog(makeExport());

  expect(screen.queryByRole("status")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Export current configuration first" }));

  await waitFor(() => {
    expect(screen.getByRole("status").textContent).toBe("Current configuration exported.");
  });
  expect(downloadExport).toHaveBeenCalledTimes(1);
});
