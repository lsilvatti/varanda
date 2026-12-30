import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { figureKinds, type Server, type ServerTest } from "@varanda/contract";
import { afterEach, expect, test, vi } from "vitest";
import en from "../locales/en.json";
import pt from "../locales/pt.json";
import { createQueryClient } from "../query-client.ts";
import { ServerFields } from "./server-fields.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const baseServer: Server = {
  id: "00000000-0000-4000-8000-000000000001",
  kind: "server",
  name: "Home",
  address: "http://192.168.1.10:61208",
  username: "",
  password: { kind: "none" },
  acceptsInvalidCertificate: false,
  columns: 6,
  surface: {},
  figuresShownAs: "meter",
  hiddenFigures: [],
  disks: [],
};

function renderFields(overrides: Partial<Server> = {}, testResponse?: ServerTest) {
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const url = String(input);
    if (testResponse && url.includes("/api/server-tests")) {
      return Promise.resolve(
        new Response(JSON.stringify(testResponse), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }
    return new Promise<Response>(() => {});
  });
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <ServerFields
        server={{ ...baseServer, ...overrides }}
        onChange={() => {}}
        moves={{ canMove: () => false, onMove: () => {} }}
        onDelete={() => {}}
      />
    </QueryClientProvider>,
  );
}

test("shows a notice when every visibility toggle is unchecked", () => {
  renderFields({ hiddenFigures: [...figureKinds] });

  expect(
    screen.getByText("Everything is hidden, so nothing will be shown on the server."),
  ).toBeTruthy();
});

test("does not show the all-hidden notice when at least one item is checked", () => {
  renderFields({ hiddenFigures: figureKinds.filter((kind) => kind !== "uptime") });

  expect(
    screen.queryByText("Everything is hidden, so nothing will be shown on the server."),
  ).toBeNull();
});

test("uses an action verb to dismiss a missing password", () => {
  renderFields({ password: { kind: "missing" } });

  fireEvent.click(screen.getByText("Glances authentication"));
  expect(screen.getByRole("button", { name: "Use without a password" })).toBeTruthy();
});

test("summarizes detected resources in role=status after a successful connection test", async () => {
  renderFields(
    {},
    {
      isReachable: true,
      figures: {
        processor: { name: "Ryzen", usedPercent: 12, temperatureInCelsius: 40 },
        memory: { usedPercent: 45, usedBytes: 8e9, totalBytes: 16e9 },
        gpus: [
          {
            id: "0",
            name: "RTX",
            usedPercent: 10,
            memoryUsedPercent: 20,
            temperatureInCelsius: 50,
          },
        ],
        disks: [
          { id: "/", name: "System", usedPercent: 50, usedBytes: 100e9, totalBytes: 200e9 },
          { id: "/data", name: "Data", usedPercent: 30, usedBytes: 300e9, totalBytes: 1000e9 },
        ],
        uptimeInSeconds: 3600,
      },
    },
  );

  fireEvent.click(screen.getByRole("button", { name: "Test the connection" }));

  const status = await screen.findByRole("status");
  expect(status.textContent).toBe("Connected: Processor, Memory, 1 GPU, 2 disks.");
});

test("shows invalid-certificate error without spatial wording", async () => {
  renderFields({}, { isReachable: false, reason: "invalid-certificate" });

  fireEvent.click(screen.getByRole("button", { name: "Test the connection" }));

  const error = await screen.findByText(/certificate at this address is not valid/i);
  expect(error.textContent?.toLowerCase()).not.toContain("above");
});

test("keeps server microcopy free of spatial wording and consistent in EN and PT", () => {
  expect(en.server.failures["invalid-certificate"].toLowerCase()).not.toContain("above");
  expect(pt.server.failures["invalid-certificate"].toLowerCase()).not.toContain("acima");
  expect(en.server.noPassword).toBe("Use without a password");
  expect(pt.server.noPassword).toBe("Usar sem senha");
  expect(en.server.passwordMissing).toContain("Menu → Edit page");
  expect(pt.server.passwordMissing).toContain("Menu → Editar página");
});
