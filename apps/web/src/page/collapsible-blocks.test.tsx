import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type Block, defaultHeader, type ServerReport, type Status } from "@varanda/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { reportQueryKey } from "../servers/use-server-report.ts";
import { newGroup, newServer, newService } from "./page-changes.ts";
import { PageView } from "./page-view.tsx";
import { statusesQueryKey } from "./use-statuses.ts";

const plex = { ...newService(), name: "Plex", url: "http://plex" };
const media = { ...newGroup(), name: "Media", isCollapsible: true, services: [plex] };
const nas = {
  ...newServer(),
  name: "NAS",
  url: "https://nas.local",
  address: "http://nas:61208",
  isCollapsible: true,
};
const online: ServerReport = {
  state: "online",
  offlineSince: null,
  figures: {
    processor: null,
    memory: { usedPercent: 50, amount: { usedBytes: 4, totalBytes: 8 } },
    gpus: [],
    disks: [],
    adapters: [],
    uptimeInSeconds: null,
  },
  history: [],
};
const offline: ServerReport = {
  state: "offline",
  offlineSince: "2026-01-01T00:00:00.000Z",
  figures: null,
  history: [],
};

beforeEach(() => {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function show(
  blocks: Block[],
  options: { report?: ServerReport; plexState?: Status["state"]; isSearching?: boolean } = {},
) {
  const { report = online, plexState = "online", isSearching = false } = options;
  const queryClient = createQueryClient();
  queryClient.setQueryData(reportQueryKey(nas), report);
  queryClient.setQueryData(statusesQueryKey, {
    statuses: [{ serviceId: plex.id, state: plexState, since: null, latencyInMilliseconds: 1 }],
  });
  const page = { width: "normal" as const, header: defaultHeader, blocks };
  return render(
    <QueryClientProvider client={queryClient}>
      <PageView page={page} isSearching={isSearching} />
    </QueryClientProvider>,
  );
}

const toggle = (name: string) => screen.getByRole("button", { name: `Contents of ${name}` });
/** Out of reach of the pointer, the keyboard and screen readers. */
const isHidden = (element: HTMLElement) => element.closest("[inert]") !== null;
const plexLink = () => screen.getByRole("link", { name: "Plex" });
const isOpen = (name: string) => toggle(name).getAttribute("aria-expanded") === "true";

test("a Block has nothing to collapse it until the Administrator allows it", () => {
  show([
    { ...media, isCollapsible: false },
    { ...nas, isCollapsible: false },
  ]);
  expect(screen.queryByRole("button")).toBeNull();
  expect(isHidden(plexLink())).toBe(false);
});

test("a Group starts open, and its button hides and shows its Services", () => {
  show([media]);
  expect(isOpen("Media")).toBe(true);

  fireEvent.click(toggle("Media"));
  expect(isOpen("Media")).toBe(false);
  expect(isHidden(plexLink())).toBe(true);
  expect(screen.getByRole("region", { name: "Media" })).toBeTruthy();

  fireEvent.click(toggle("Media"));
  expect(isHidden(plexLink())).toBe(false);
});

test("a Server hides its figures and keeps its link", () => {
  show([nas]);
  expect(screen.getByText("50%")).toBeTruthy();

  fireEvent.click(toggle("NAS"));
  expect(isHidden(screen.getByText("50%"))).toBe(true);
  expect(isHidden(screen.getByRole("link", { name: "NAS" }))).toBe(false);
  expect(screen.getByRole("link", { name: "NAS" }).getAttribute("href")).toBe("https://nas.local");
});

test("the browser remembers which Blocks are collapsed", () => {
  show([media, nas]);
  fireEvent.click(toggle("Media"));
  cleanup();

  show([media, nas]);
  expect(isOpen("Media")).toBe(false);
  expect(isOpen("NAS")).toBe(true);
});

test("a Block that can no longer be collapsed is open, whatever was remembered", () => {
  show([media]);
  fireEvent.click(toggle("Media"));
  cleanup();

  show([{ ...media, isCollapsible: false }]);
  expect(isHidden(plexLink())).toBe(false);
});

test("a search shows what it finds in a collapsed Group, which stays collapsed after it", () => {
  show([media]);
  fireEvent.click(toggle("Media"));
  cleanup();

  show([media], { isSearching: true });
  expect(isHidden(plexLink())).toBe(false);
  expect(screen.queryByRole("button")).toBeNull();
  cleanup();

  show([media]);
  expect(isOpen("Media")).toBe(false);
});

test("a collapsed Block still says that something in it is offline", () => {
  show([media, nas], { plexState: "offline", report: offline });
  fireEvent.click(toggle("Media"));
  fireEvent.click(toggle("NAS"));

  expect(screen.getByRole("button", { name: "Contents of Media 1 offline" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Contents of NAS Offline" })).toBeTruthy();
});
