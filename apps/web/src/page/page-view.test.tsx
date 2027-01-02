import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import {
  defaultHeader,
  type Page,
  type Server,
  type Settings,
  type Status,
  usualFigureChoices,
} from "@varanda/contract";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { newGroup, newService } from "./page-changes.ts";
import { PageEditor } from "./page-editor.tsx";
import { PageView } from "./page-view.tsx";
import { useDraftPage } from "./use-draft-page.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const server = (overrides: Partial<Server> = {}): Server => ({
  kind: "server",
  id: "00000000-0000-4000-8000-000000000001",
  name: "Proxmox",
  url: null,
  columns: 6,
  isCollapsible: false,
  surface: {},
  address: "http://192.168.1.10:61208",
  username: "",
  password: { kind: "none" },
  acceptsInvalidCertificate: false,
  figuresShownAs: "meter",
  layout: "grid",
  almostFullPercent: 90,
  figureChoices: usualFigureChoices,
  disks: [],
  adapters: [],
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

function renderPage(
  blocks: Page["blocks"],
  opensInNewTab = false,
  values: { settings?: Partial<Settings>; statuses?: Status[] } = {},
) {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const queryClient = createQueryClient();
  queryClient.setQueryData(["settings"], { ...baseSettings, opensInNewTab, ...values.settings });
  queryClient.setQueryData(["statuses"], values.statuses && { statuses: values.statuses });
  const page: Page = { width: "normal", header: defaultHeader, blocks };
  return render(
    <QueryClientProvider client={queryClient}>
      <PageView page={page} />
    </QueryClientProvider>,
  );
}

test("renders a Server heading as a link when url is set and honors opensInNewTab", () => {
  renderPage([server({ url: "https://proxmox.local:8006" })], false);

  const heading = screen.getByRole("heading", { level: 2, name: "Proxmox" });
  const link = heading.querySelector("a");
  expect(link?.getAttribute("href")).toBe("https://proxmox.local:8006");
  expect(link?.getAttribute("rel")).toBe("noopener");
  expect(link?.getAttribute("target")).toBeNull();

  cleanup();
  renderPage([server({ url: "https://proxmox.local:8006" })], true);

  const newTabLink = screen.getByRole("link", { name: "Proxmox" });
  expect(newTabLink.getAttribute("target")).toBe("_blank");
  expect(newTabLink.getAttribute("rel")).toBe("noopener");
});

test("renders a Server heading as plain text when url is null", () => {
  renderPage([server({ url: null })]);

  const heading = screen.getByRole("heading", { level: 2, name: "Proxmox" });
  expect(heading.querySelector("a")).toBeNull();
  expect(screen.queryByRole("link", { name: "Proxmox" })).toBeNull();
});

function Editor({ page }: { page: Page }) {
  const draft = useDraftPage(page);
  return (
    <PageEditor
      draft={draft}
      selectedId={undefined}
      onSelect={() => {}}
      onMoved={() => {}}
      onAddBlock={() => {}}
      onAddService={() => {}}
    />
  );
}

test("keeps a Server heading non-navigable in PageEditor even when url is set", () => {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const queryClient = createQueryClient();
  const page: Page = {
    width: "normal",
    header: defaultHeader,
    blocks: [server({ url: "https://proxmox.local:8006" })],
  };
  render(
    <QueryClientProvider client={queryClient}>
      <Editor page={page} />
    </QueryClientProvider>,
  );

  const heading = screen.getByRole("heading", { level: 3, name: "Proxmox" });
  expect(heading.querySelector("a")).toBeNull();
  expect(screen.queryByRole("link", { name: "Proxmox" })).toBeNull();
});

test("gives each Service of a Group its place and its size", () => {
  const services = ["A", "B"].map((name) => ({ ...newService(), name }));
  const { container } = renderPage([{ ...newGroup(), name: "Media", columns: 12, services }]);

  const [first, second] = container.querySelectorAll<HTMLElement>(".varanda-service");
  expect(first?.style.getPropertyValue("--wide-area")).toBe("1 / 1 / span 1 / span 3");
  expect(second?.style.getPropertyValue("--wide-area")).toBe("1 / 4 / span 1 / span 3");
  expect(second?.dataset.size).toBe("small");
});

const shown = (
  statusShownAs: Settings["statusShownAs"],
  shownAs: "banner" | "tile",
  values: Partial<Status>,
) => {
  const service = { ...newService(), name: "Plex", shownAs };
  const status: Status = {
    serviceId: service.id,
    state: "online",
    since: null,
    latencyInMilliseconds: 12,
    ...values,
  };
  const { container } = renderPage([{ ...newGroup(), services: [service] }], false, {
    settings: { statusShownAs },
    statuses: [status],
  });
  const text = container.querySelector(".varanda-service-status");
  return {
    dot: container.querySelector(".varanda-service-dot"),
    seen: [...(text?.childNodes ?? [])]
      .filter((node) => !(node instanceof Element && node.classList.contains("sr-only")))
      .map(({ textContent }) => textContent)
      .join(""),
    heard: [...(text?.childNodes ?? [])]
      .filter((node) => !(node instanceof Element && node.ariaHidden === "true"))
      .map(({ textContent }) => textContent)
      .join(""),
  };
};

test.each(["banner", "tile"] as const)("a %s shows its Status as text at first", (shownAs) => {
  const { dot, seen } = shown("text", shownAs, {});
  expect(dot).toBeNull();
  expect(seen).toBe("Online, 12 ms");
});

test.each(["banner", "tile"] as const)("a dot on a %s leaves only the latency", (shownAs) => {
  const { dot, seen, heard } = shown("dot", shownAs, {});
  expect(dot?.getAttribute("aria-hidden")).toBe("true");
  expect(seen).toBe("12 ms");
  expect(heard).toBe("Online, 12 ms");
});

test.each<[Partial<Status>, string]>([
  [{ latencyInMilliseconds: null }, "Online"],
  [{ state: "unknown", latencyInMilliseconds: null }, "Checking…"],
  [{ state: "offline", latencyInMilliseconds: null }, "Offline"],
])("keeps the words beside a dot for %o", (values, words) => {
  const { dot, seen } = shown("dot", "tile", values);
  expect(dot).not.toBeNull();
  expect(seen).toBe(words);
});
