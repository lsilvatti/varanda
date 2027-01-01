import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import {
  type FigureChoice,
  type FigureKind,
  type Figures,
  type Server,
  type ServerReport,
  serverLayouts,
  usualFigureChoices,
} from "@varanda/contract";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { ServerBlock } from "./server-block.tsx";
import { reportQueryKey } from "./use-server-report.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const baseServer: Server = {
  id: "srv-1",
  kind: "server",
  name: "Home",
  url: null,
  address: "http://192.168.1.10:61208",
  username: "",
  password: { kind: "none" },
  acceptsInvalidCertificate: false,
  columns: 6,
  isCollapsible: false,
  surface: {},
  figuresShownAs: "meter",
  layout: "grid",
  almostFullPercent: 90,
  figureChoices: usualFigureChoices,
  disks: [],
  adapters: [],
};

const sampleFigures: Figures = {
  processor: { name: null, usedPercent: 25, temperatureInCelsius: 45 },
  memory: { usedPercent: 50, amount: { usedBytes: 8e9, totalBytes: 16e9 } },
  gpus: [],
  disks: [],
  adapters: [],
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
    queryClient.setQueryData(reportQueryKey(server), options.report);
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

const choicesWith = (changes: Partial<Record<FigureKind, Partial<FigureChoice>>>) =>
  usualFigureChoices.map((choice) => ({ ...choice, ...changes[choice.kind] }));
const online = (figures: Figures): ServerReport => ({
  state: "online",
  offlineSince: null,
  figures,
  history: [],
});

test("draws each figure in its own style, and the others in that of the Block", () => {
  const { container } = renderBlock({
    server: {
      figuresShownAs: "ring",
      figureChoices: choicesWith({ memory: { shownAs: "meter", label: "RAM" } }),
    },
    report: online(sampleFigures),
  });
  const figure = (kind: string) => container.querySelector(`.varanda-figure[data-kind="${kind}"]`);

  expect(container.querySelector("section")?.getAttribute("data-shown-as")).toBe("ring");
  expect(figure("processor")?.getAttribute("data-shown-as")).toBe("ring");
  expect(figure("processor")?.querySelector(".varanda-ring")).toBeTruthy();
  expect(figure("memory")?.getAttribute("data-shown-as")).toBe("meter");
  expect(figure("memory")?.querySelector(".varanda-meter")).toBeTruthy();
  expect(figure("memory")?.querySelector("dt")?.textContent).toBe("RAM");
});

test.each(["meter", "ring", "history"] as const)(
  "writes the model below the %s, so that it starts where the others do",
  (figuresShownAs) => {
    const { container } = renderBlock({
      server: { figuresShownAs },
      report: online({
        ...sampleFigures,
        processor: { name: "Ryzen 7", usedPercent: 25, temperatureInCelsius: 45 },
      }),
    });
    const [drawing, model, details] = [figuresShownAs, "figure-model", "figure-details"].map(
      (part) => container.querySelector(`[data-kind="processor"] .varanda-${part}`) as Element,
    );
    const isBefore = (one?: Element, other?: Element) =>
      one?.compareDocumentPosition(other as Element) === Node.DOCUMENT_POSITION_FOLLOWING;

    expect(isBefore(drawing, model)).toBe(true);
    expect(isBefore(model, details)).toBe(true);
  },
);

test.each(serverLayouts)("says that its layout is %s", (layout) => {
  const { container } = renderBlock({ server: { layout }, report: online(sampleFigures) });

  expect(container.querySelector(".varanda-server")?.getAttribute("data-layout")).toBe(layout);
});

test("puts the uptime where it was moved to", () => {
  const { container } = renderBlock({
    server: { figureChoices: usualFigureChoices.toReversed() },
    report: online(sampleFigures),
  });

  const [note, list] = container.querySelectorAll(".varanda-server-note, .varanda-figures");
  expect(note?.textContent).toBe("On for 0 minutes");
  expect([...(list?.querySelectorAll("dt") ?? [])].map(({ textContent }) => textContent)).toEqual([
    "Memory",
    "Processor",
  ]);
  expect(container.querySelectorAll(".varanda-figures")).toHaveLength(1);
});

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
    server: {
      figureChoices: usualFigureChoices.map((choice) => ({
        ...choice,
        isShown: choice.kind === "uptime",
      })),
    },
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

test("places the almostFull marker beside the figure name in ring mode", () => {
  const { container } = renderBlock({
    server: { figuresShownAs: "ring" },
    report: {
      state: "online",
      offlineSince: null,
      figures: {
        processor: { name: null, usedPercent: 9.5, temperatureInCelsius: null },
        memory: { usedPercent: 100, amount: { usedBytes: 16e9, totalBytes: 16e9 } },
        gpus: [],
        disks: [],
        adapters: [],
        uptimeInSeconds: 60,
      },
      history: [],
    },
  });

  const processor = container.querySelector('.varanda-figure[data-kind="processor"]');
  expect(processor?.querySelector(".varanda-figure-value")?.textContent).toBe("9.5%");
  expect(processor?.querySelector(".varanda-figure-name")?.textContent).toBe("Processor");

  const memory = container.querySelector('.varanda-figure[data-kind="memory"]');
  expect(memory?.getAttribute("data-is-almost-full")).toBe("true");
  expect(memory?.querySelector(".varanda-figure-value")?.textContent).toBe("100%");
  expect(memory?.querySelector('.varanda-figure-name [role="img"]')).toBeNull();
  expect(
    memory?.querySelector('.varanda-figure-name [aria-hidden="true"]')?.textContent?.trim(),
  ).toBe("!");
  expect(memory?.querySelector(".varanda-figure-name .sr-only")?.textContent).toBe(
    " (Almost full)",
  );
});

test("keeps the almostFull marker inside the figure value outside ring mode", () => {
  const { container } = renderBlock({
    server: { figuresShownAs: "meter" },
    report: {
      state: "online",
      offlineSince: null,
      figures: {
        processor: { name: null, usedPercent: 25, temperatureInCelsius: null },
        memory: { usedPercent: 93, amount: { usedBytes: 15e9, totalBytes: 16e9 } },
        gpus: [],
        disks: [],
        adapters: [],
        uptimeInSeconds: 60,
      },
      history: [],
    },
  });

  const memory = container.querySelector('.varanda-figure[data-kind="memory"]');
  expect(memory?.querySelector(".varanda-figure-name")?.textContent).toBe("Memory");
  expect(memory?.querySelector('.varanda-figure-value [role="img"]')).toBeNull();
  expect(
    memory?.querySelector('.varanda-figure-value [aria-hidden="true"]')?.textContent?.trim(),
  ).toBe("!");
  expect(memory?.querySelector(".varanda-figure-value .sr-only")?.textContent).toBe(
    " (Almost full)",
  );
});

test("includes the full menu path when the server password is missing", () => {
  renderBlock({ server: { password: { kind: "missing" } } });

  expect(
    screen.getByText("Glances needs its password again. Type it in Menu → Edit page."),
  ).toBeTruthy();
});

test("separates multiple figure detail items with a middle dot", () => {
  const { container } = renderBlock({
    report: {
      state: "online",
      offlineSince: null,
      figures: {
        processor: { name: null, usedPercent: 25, temperatureInCelsius: 45 },
        memory: { usedPercent: 50, amount: { usedBytes: 8e9, totalBytes: 16e9 } },
        gpus: [
          {
            id: "gpu-0",
            name: "RTX",
            usedPercent: 40,
            memoryUsedPercent: 30,
            temperatureInCelsius: 62,
          },
        ],
        disks: [],
        adapters: [],
        uptimeInSeconds: 60,
      },
      history: [],
    },
  });

  const gpuDetails = container.querySelector(
    '.varanda-figure[data-kind="gpu"] .varanda-figure-details',
  );
  expect(gpuDetails?.textContent).toContain(" · ");
  expect(gpuDetails?.textContent).not.toContain(", ");
});

test("shows each model under the short name", () => {
  const { container } = renderBlock({
    report: {
      state: "online",
      offlineSince: null,
      figures: {
        ...sampleFigures,
        processor: { name: "AMD Ryzen 5 5600G", usedPercent: 25, temperatureInCelsius: null },
        gpus: [
          {
            id: "0",
            name: "GeForce RTX 3060",
            usedPercent: 4,
            memoryUsedPercent: null,
            temperatureInCelsius: null,
          },
        ],
      },
      history: [],
    },
  });

  for (const [kind, name, model] of [
    ["processor", "Processor", "AMD Ryzen 5 5600G"],
    ["gpu", "GPU", "GeForce RTX 3060"],
  ]) {
    const figure = container.querySelector(`.varanda-figure[data-kind="${kind}"]`);
    expect(figure?.querySelector("dt")?.textContent).toBe(name);
    expect(figure?.querySelector(".varanda-figure-model")?.textContent).toBe(model);
  }
  expect(container.querySelector('[data-kind="memory"] .varanda-figure-model')).toBeNull();
});
