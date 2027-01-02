import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { IntegrationReport, Service, ServiceSize, Settings, Status } from "@varanda/contract";
import i18next from "i18next";
import { afterEach, expect, test, vi } from "vitest";
import { ServiceItem } from "../page/service-item.tsx";
import { createQueryClient } from "../query-client.ts";
import { rowsFor } from "./rows-for.ts";
import { integrationReportQueryKey } from "./use-integration-report.ts";

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (i18next.language !== "en") await i18next.changeLanguage("en");
});

const baseService = (overrides: Partial<Service> = {}): Service => ({
  id: "00000000-0000-4000-8000-000000000010",
  name: "qBittorrent",
  url: "http://192.168.1.20:8080",
  icon: null,
  hasIconBackground: true,
  isChecked: true,
  checkAddress: null,
  acceptsInvalidCertificate: false,
  shownAs: "banner",
  size: null,
  isShortcut: false,
  surface: {},
  integration: {
    integrationId: "qbittorrent",
    key: { kind: "stored" },
    credentials: {},
    extraFields: {},
    hiddenFigures: [],
    hidesList: false,
  },
  ...overrides,
});

const baseSettings: Settings = {
  customJavaScript: [],
  checkIntervalInSeconds: 60,
  integrationIntervalInSeconds: 30,
  searchEngine: "google",
  opensInNewTab: false,
  temperatureUnit: "celsius",
  sizeUnit: "automatic",
  statusShownAs: "text",
  hidesEditingButton: false,
  openNetworks: [],
  trustedProxies: [],
};

const sampleReport: IntegrationReport = {
  figures: [
    {
      id: "download",
      description: { en: "Download", pt: "Download" },
      unit: "bytes-per-second",
      value: 1_500_000,
    },
    {
      id: "downloading",
      description: { en: "Downloading", pt: "Baixando" },
      unit: "number",
      value: 1234,
    },
    {
      id: "uptime",
      description: { en: "Session", pt: "Sessão" },
      unit: "duration",
      value: 8100,
    },
    {
      id: "size",
      description: { en: "Size", pt: "Tamanho" },
      unit: "bytes",
      value: 2_500_000_000,
    },
  ],
  list: {
    rows: [
      { title: "Ubuntu 24.04 LTS", detail: "linux", progressPercent: 64 },
      { title: "Debian 12", detail: null, progressPercent: 7.5 },
      { title: "Arch Linux", detail: "iso", progressPercent: null },
    ],
    remainingCount: 3,
  },
  failure: null,
};

function renderService(options: {
  service?: Partial<Service>;
  size?: ServiceSize;
  status?: Status;
  report?: IntegrationReport;
  settings?: Partial<Settings>;
  fetch?: typeof globalThis.fetch;
}) {
  vi.stubGlobal("fetch", options.fetch ?? (() => new Promise<Response>(() => {})));
  const queryClient = createQueryClient();
  queryClient.setQueryData(["settings"], { ...baseSettings, ...options.settings });
  const service = baseService(options.service);
  if (options.report && service.integration) {
    queryClient.setQueryData(
      integrationReportQueryKey(service.id, service.integration.integrationId),
      options.report,
    );
  }
  return render(
    <QueryClientProvider client={queryClient}>
      <ul>
        <ServiceItem
          service={service}
          status={options.status}
          size={options.size ?? "large"}
          surface={{ style: {}, icon: { isSurfaceDark: false, isBackgroundDark: true } }}
        >
          <a href={service.url} className="varanda-service-name">
            {service.name}
          </a>
        </ServiceItem>
      </ul>
    </QueryClientProvider>,
  );
}

test("renders up to 4 figures in a semantic dl and optional list with progress bars and + N more on Banners", () => {
  const { container } = renderService({ report: sampleReport });

  const dl = container.querySelector("dl.varanda-service-figures");
  expect(dl).toBeTruthy();
  const terms = [...(dl?.querySelectorAll("dt.varanda-service-figure-name") ?? [])].map(
    (node) => node.textContent,
  );
  const values = [...(dl?.querySelectorAll("dd.varanda-service-figure-value") ?? [])].map(
    (node) => node.textContent,
  );
  expect(terms).toEqual(["Download", "Downloading", "Session", "Size"]);
  expect(values).toEqual(["1.5 MB/s", "1,234", "2h 15m", "2.5 GB"]);

  const list = container.querySelector("ul.varanda-service-list");
  expect(list).toBeTruthy();
  expect(list?.querySelectorAll("li.varanda-service-list-row")).toHaveLength(3);

  const progressBars = screen.getAllByRole("progressbar");
  expect(progressBars).toHaveLength(2);
  expect(progressBars[0]?.getAttribute("value")).toBe("64");
  expect(progressBars[0]?.getAttribute("max")).toBe("100");
  expect(progressBars[0]?.getAttribute("aria-label")).toBe("Ubuntu 24.04 LTS");
  expect(screen.getByText("64%")).toBeTruthy();
  expect(screen.getByText("7.5%")).toBeTruthy();
  expect(screen.getByText("+ 3 more")).toBeTruthy();
});

test("keeps the Service link strictly on the Service name alone", () => {
  const { container } = renderService({ report: sampleReport });

  const link = screen.getByRole("link", { name: "qBittorrent" });
  expect(link.textContent).toBe("qBittorrent");
  expect(link.querySelector(".varanda-service-figures")).toBeNull();
  expect(link.querySelector(".varanda-service-list")).toBeNull();
  expect(container.querySelector(".varanda-service-figures")?.closest("a")).toBeNull();
  expect(container.querySelector(".varanda-service-list")?.closest("a")).toBeNull();
});

test("omits list and + N more when list is null or empty", () => {
  const { container } = renderService({
    report: { ...sampleReport, list: { rows: [], remainingCount: 0 } },
  });
  expect(container.querySelector("ul.varanda-service-list")).toBeNull();
  expect(container.querySelector(".varanda-service-list-more")).toBeNull();
  expect(screen.getByText("Nothing here now")).toBeTruthy();

  cleanup();
  const second = renderService({
    size: "medium",
    report: { ...sampleReport, list: null },
  });
  expect(second.container.querySelector("ul.varanda-service-list")).toBeNull();
  expect(screen.queryByText("The list is not available now")).toBeNull();
});

test("says how large a Banner is, and a Small one asks for nothing", () => {
  const fetchSpy = vi.fn(() => new Promise<Response>(() => {}));
  const { container } = renderService({ size: "small", report: sampleReport, fetch: fetchSpy });

  expect(container.querySelector(".varanda-service")?.getAttribute("data-size")).toBe("small");
  expect(container.querySelector(".varanda-service-integration")).toBeNull();
  expect(fetchSpy).not.toHaveBeenCalledWith(expect.stringContaining("figures"), expect.anything());

  cleanup();
  const tile = renderService({ service: { shownAs: "tile" } });
  expect(tile.container.querySelector("[data-size]")).toBeNull();
});

test.each([
  // size, figures, all rows, and how many of them are shown in each room
  ["large", 4, 8, { narrow: 3, roomy: 3, wide: 3 }],
  ["large", 0, 8, { narrow: 4, roomy: 4, wide: 4 }],
  ["medium", 4, 8, { narrow: 1, roomy: 2, wide: 2 }],
  ["medium", 2, 8, { narrow: 2, roomy: 2, wide: 2 }],
  ["medium", 0, 8, { narrow: 3, roomy: 3, wide: 3 }],
  ["wide", 4, 5, { narrow: 1, roomy: 2, wide: 5 }],
  ["wide", 4, 6, { narrow: 1, roomy: 2, wide: 4 }],
] as const)("a %s Banner with %s figures and a list of %s", (size, figures, all, shown) => {
  expect(rowsFor(size, figures, all)).toEqual(shown);
});

test("counts what is left out, and says in which rooms a row is shown", () => {
  const row = { title: "Ubuntu", detail: null, progressPercent: 1 };
  const report = { ...sampleReport, list: { rows: Array(5).fill(row), remainingCount: 2 } };
  const roomsOf = (container: HTMLElement, selector: string) =>
    [...container.querySelectorAll(selector)].map((element) => [
      element.textContent,
      element.getAttribute("data-at"),
    ]);

  const large = renderService({ report }).container;
  expect(roomsOf(large, ".varanda-service-list-row").map(([, rooms]) => rooms)).toEqual([
    null,
    null,
    null,
  ]);
  expect(roomsOf(large, ".varanda-service-list-more")).toEqual([["+ 4 more", null]]);

  cleanup();
  const wide = renderService({ size: "wide", report }).container;
  expect(roomsOf(wide, ".varanda-service-list-row").map(([, rooms]) => rooms)).toEqual([
    null,
    "roomy wide",
    "wide",
    "wide",
  ]);
  expect(roomsOf(wide, ".varanda-service-list-more")).toEqual([["+ 3 more", "wide"]]);

  cleanup();
  const medium = renderService({ size: "medium", report });
  expect(medium.container.querySelector(".varanda-service-list-more")).toBeNull();
});

test("a row without progress keeps an empty track, and a cut title can be read whole", () => {
  renderService({ report: sampleReport });
  const row = screen.getByText("Arch Linux").closest("li");
  expect(row?.querySelector("progress")).toBeNull();
  expect(row?.querySelector(".varanda-service-progress-bar")?.getAttribute("aria-hidden")).toBe(
    "true",
  );
  expect(screen.getByText("Arch Linux").getAttribute("title")).toBe("Arch Linux");
});

test("never renders figures or polls on Tiles", () => {
  const fetchSpy = vi.fn(() => new Promise<Response>(() => {}));
  const { container } = renderService({
    service: { shownAs: "tile" },
    report: sampleReport,
    fetch: fetchSpy,
  });

  expect(container.querySelector(".varanda-service-integration")).toBeNull();
  expect(container.querySelector("dl.varanda-service-figures")).toBeNull();
  expect(container.querySelector("ul.varanda-service-list")).toBeNull();
  expect(fetchSpy).not.toHaveBeenCalledWith(expect.stringContaining("figures"), expect.anything());
});

test("renders LoadingText before the first answer without live region spam", () => {
  const { container } = renderService({});

  const loading = screen.getByText("Waiting for the figures…");
  expect(loading.className).toContain("varanda-loading");
  expect(loading.className).toContain("varanda-service-note");
  expect(container.querySelector("[aria-live]")).toBeNull();
  expect(container.querySelector('[role="status"]')).toBeNull();
});

const offlineStatus: Status = {
  serviceId: "00000000-0000-4000-8000-000000000010",
  state: "offline",
  since: "2026-12-30T20:00:00.000Z",
  latencyInMilliseconds: null,
};
const nothingCurrent: IntegrationReport = {
  figures: sampleReport.figures.map((figure) => ({ ...figure, value: null })),
  list: null,
  failure: null,
};

test.each([
  ["large", "Figures and list return when the Service answers."],
  ["wide", "Figures and list return when the Service answers."],
  ["medium", "Figures return when the Service answers."],
] as const)("an offline %s Banner says what comes back, in place of dashes", (size, note) => {
  const { container } = renderService({ size, status: offlineStatus, report: nothingCurrent });

  expect(container.querySelector(".varanda-service")?.getAttribute("data-status")).toBe("offline");
  expect(screen.getByText(note)).toBeTruthy();
  expect(container.querySelector(".varanda-service-figures")).toBeNull();
  expect(container.querySelector("ul.varanda-service-list")).toBeNull();
});

test("keeps what an offline Service still answers, and dashes while it is not offline", () => {
  const { container } = renderService({ status: offlineStatus, report: sampleReport });
  expect(screen.getByText("1,234")).toBeTruthy();
  expect(container.querySelectorAll("li.varanda-service-list-row")).toHaveLength(3);

  cleanup();
  renderService({ report: nothingCurrent });
  expect(screen.getAllByText("–")).toHaveLength(4);
  expect(screen.getByText("The list is not available now")).toBeTruthy();
});

test("localizes labels, numbers and + N more in Portuguese", async () => {
  await i18next.changeLanguage("pt");
  const { container } = renderService({ report: sampleReport });

  const terms = [...container.querySelectorAll("dt.varanda-service-figure-name")].map(
    (node) => node.textContent,
  );
  const values = [...container.querySelectorAll("dd.varanda-service-figure-value")].map(
    (node) => node.textContent,
  );
  expect(terms).toEqual(["Download", "Baixando", "Sessão", "Tamanho"]);
  expect(values).toEqual(["1,5 MB/s", "1.234", "2 h 15 min", "2,5 GB"]);
  expect(screen.getByText("+ 3 mais")).toBeTruthy();
});

test("polls according to integrationIntervalInSeconds and turns values into dashes if Varanda stops answering", async () => {
  vi.useFakeTimers();
  let calls = 0;
  const fetchSpy = vi.fn((path: RequestInfo | URL) => {
    if (String(path).endsWith("/figures")) {
      calls += 1;
      if (calls === 1) return Promise.resolve(Response.json(sampleReport));
      return Promise.resolve(Response.json({ error: "internal-error" }, { status: 500 }));
    }
    return new Promise<Response>(() => {});
  });

  const { container } = renderService({
    settings: { integrationIntervalInSeconds: 15 },
    fetch: fetchSpy,
  });

  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(calls).toBe(1);
  expect(screen.getByText("1.5 MB/s")).toBeTruthy();

  await act(() => vi.advanceTimersByTimeAsync(14_000));
  expect(calls).toBe(1);

  await act(() => vi.advanceTimersByTimeAsync(1_000));
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(calls).toBe(2);
  const values = [...container.querySelectorAll("dd.varanda-service-figure-value")].map(
    (node) => node.textContent,
  );
  expect(values).toEqual(["–", "–", "–", "–"]);
  expect(container.querySelector("ul.varanda-service-list")).toBeNull();
});
