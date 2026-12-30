import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import type { Figures, Server, ServerReport } from "@varanda/contract";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { ServerBlock } from "./server-block.tsx";
import { serversQueryKey } from "./use-server-report.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const baseServer: Server = {
  id: "srv-1",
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

const sampleFigures: Figures = {
  processor: { usedPercent: 25, temperatureInCelsius: 45 },
  memory: { usedPercent: 50, usedBytes: 8e9, totalBytes: 16e9 },
  gpus: [],
  disks: [],
  uptimeInSeconds: 0,
};

function renderBlock(options: {
  server?: Partial<Server>;
  report?: ServerReport;
  isSaved?: boolean;
}) {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const queryClient = createQueryClient();
  const server: Server = { ...baseServer, ...options.server };
  if (options.report) {
    queryClient.setQueryData([...serversQueryKey, server.id], options.report);
  }
  return render(
    <QueryClientProvider client={queryClient}>
      <ServerBlock
        server={server}
        surface={{}}
        isSaved={options.isSaved}
        heading={<h2>{server.name}</h2>}
      />
    </QueryClientProvider>,
  );
}

test("renders formatted uptime when uptimeInSeconds is 0 without a stray 0", () => {
  const { container } = renderBlock({
    report: { state: "online", offlineSince: null, figures: sampleFigures, history: [] },
  });

  expect(screen.getByText("On for 0 minutes")).toBeTruthy();
  const section = container.querySelector("section");
  const directTextNodes = Array.from(section?.childNodes ?? [])
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent?.trim())
    .filter(Boolean);
  expect(directTextNodes).toEqual([]);
});

test("does not render an empty figures list when all figures are hidden", () => {
  const { container } = renderBlock({
    server: { hiddenFigures: ["processor", "memory", "gpu", "disks"] },
    report: { state: "online", offlineSince: null, figures: sampleFigures, history: [] },
  });

  expect(container.querySelector("dl.varanda-figures")).toBeNull();
});

test("renders untested note immediately without varanda-loading for a new server", () => {
  renderBlock({ isSaved: false });

  const note = screen.getByText("Test the connection to see the figures here.");
  expect(note.className).toContain("varanda-server-note");
  expect(note.className).not.toContain("varanda-loading");
});

test("renders waiting note with varanda-loading for a saved server", () => {
  renderBlock({ isSaved: true });

  const note = screen.getByText("Waiting for the figures…");
  expect(note.className).toContain("varanda-server-note");
  expect(note.className).toContain("varanda-loading");
});
