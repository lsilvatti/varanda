import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { defaultHeader, type Figures, type Page } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";
import { newServer } from "./page-changes.ts";
import { PageView } from "./page-view.tsx";
import { usePage } from "./use-page.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
Element.prototype.scrollIntoView ??= () => {};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const savedAddress = "http://192.168.1.10:61208";
const newAddress = "http://192.168.1.20:61208";
const page: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [{ ...newServer(), name: "Nas", address: savedAddress }],
};

const figures: Figures = {
  processor: { name: null, usedPercent: 25, temperatureInCelsius: null },
  memory: null,
  gpus: [],
  disks: [{ id: "/", name: "Root", usedPercent: 10, amount: { usedBytes: 1e9, totalBytes: 1e10 } }],
  adapters: [],
  uptimeInSeconds: 60,
};

/** The saved Server never answers, the one being tested does. */
function showEditor() {
  const polls = vi.fn();
  let answerTest = () => {};
  vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
    if (path === "/api/page" && init?.method === "PUT") {
      return Promise.resolve(Response.json(JSON.parse(String(init.body)).after));
    }
    if (path.endsWith("/figures")) {
      polls();
      const report = { state: "offline", offlineSince: null, figures: null, history: [] };
      return Promise.resolve(Response.json(report));
    }
    if (path === "/api/server-tests") {
      return new Promise<Response>((resolve) => {
        answerTest = () => resolve(Response.json({ isReachable: true, figures }));
      });
    }
    return new Promise<Response>(() => {});
  });
  const routes = [
    { path: "/", element: <SavedPage /> },
    { path: "/edit", element: <EditorScreen page={page} /> },
  ];
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/edit"] })} />
    </QueryClientProvider>,
  );
  return { polls, answerTest: () => answerTest() };
}

/** The Page as it is shown after Save. */
function SavedPage() {
  const saved = usePage().data;
  return saved ? <PageView page={saved} /> : null;
}

const wait = (milliseconds = 0) => act(() => vi.advanceTimersByTimeAsync(milliseconds));
const block = () => document.querySelector("section.varanda-server");
const state = () => block()?.getAttribute("data-status");

async function typeAddress(value: string) {
  fireEvent.change(screen.getByLabelText("Glances address"), { target: { value } });
  await wait();
}

async function testConnection(answerTest: () => void) {
  fireEvent.click(screen.getByRole("button", { name: "Test connection" }));
  await wait();
  answerTest();
  await wait();
}

async function openServer() {
  const editor = showEditor();
  await wait();
  fireEvent.click(screen.getByRole("button", { name: "Edit Nas" }));
  return editor;
}

test("a test of an edited connection is not overwritten by polling the saved Server", async () => {
  const { polls, answerTest } = await openServer();
  expect(state()).toBe("offline");

  await typeAddress(newAddress);
  expect(state()).toBe("unknown");
  const before = polls.mock.calls.length;

  await testConnection(answerTest);
  await wait(20_000);

  expect(state()).toBe("online");
  expect(screen.getByRole("checkbox", { name: /^Root/, hidden: true })).toBeTruthy();
  expect(polls.mock.calls.length).toBe(before);
});

test("editing again drops what was found, and Undo to the saved connection resumes polling", async () => {
  const { polls, answerTest } = await openServer();
  await typeAddress(newAddress);
  await testConnection(answerTest);

  await typeAddress("http://192.168.1.30:61208");
  expect(state()).toBe("unknown");
  expect(screen.queryByRole("checkbox", { name: /^Root/, hidden: true })).toBeNull();

  const before = polls.mock.calls.length;
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await wait(5_000);

  expect(polls.mock.calls.length).toBeGreaterThan(before);
  expect(state()).toBe("offline");
});

test("a test answered after more typing is not shown for the new address", async () => {
  const { answerTest } = await openServer();
  await typeAddress(newAddress);
  fireEvent.click(screen.getByRole("button", { name: "Test connection" }));
  await wait();
  await typeAddress("http://192.168.1.30:61208");

  answerTest();
  await wait();

  expect(state()).toBe("unknown");
});

test("saving an edited connection resumes polling", async () => {
  const { polls } = await openServer();
  await typeAddress(newAddress);
  const before = polls.mock.calls.length;

  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  // Once for the answer, once more for the screen it leads to.
  await wait();
  await wait(5_000);

  expect(polls.mock.calls.length).toBeGreaterThan(before);
  expect(state()).toBe("offline");
});
