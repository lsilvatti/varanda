import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { IntegrationReport, Service, Settings, Status } from "@varanda/contract";
import i18next from "i18next";
import { afterEach, expect, test, vi } from "vitest";
import { ServiceItem } from "../page/service-item.tsx";
import { createQueryClient } from "../query-client.ts";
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

  cleanup();
  const second = renderService({
    report: { ...sampleReport, list: null },
  });
  expect(second.container.querySelector("ul.varanda-service-list")).toBeNull();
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
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("renders LoadingText before the first answer without live region spam", () => {
  const { container } = renderService({});

  const loading = screen.getByText("Waiting for the figures…");
  expect(loading.className).toContain("varanda-loading");
  expect(loading.className).toContain("varanda-service-note");
  expect(container.querySelector("[aria-live]")).toBeNull();
  expect(container.querySelector('[role="status"]')).toBeNull();
});

test("renders en-dashes on offline Banners when figures are stale or unavailable, including for Visitors", () => {
  const offlineStatus: Status = {
    serviceId: "00000000-0000-4000-8000-000000000010",
    state: "offline",
    since: "2026-12-30T20:00:00.000Z",
    latencyInMilliseconds: null,
  };
  const { container } = renderService({
    status: offlineStatus,
    report: {
      figures: sampleReport.figures.map((figure) => ({ ...figure, value: null })),
      list: null,
      failure: null,
    },
  });

  expect(container.querySelector(".varanda-service")?.getAttribute("data-status")).toBe("offline");
  const values = [...container.querySelectorAll("dd.varanda-service-figure-value")].map(
    (node) => node.textContent,
  );
  expect(values).toEqual(["–", "–", "–", "–"]);
  expect(container.querySelector("ul.varanda-service-list")).toBeNull();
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
