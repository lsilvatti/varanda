import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { defaultHeader, type Page } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const samplePage: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [],
};

function showEditor() {
  const read: Record<string, unknown> = {
    "/api/access": { state: "administrator" },
    "/api/page": samplePage,
    "/api/statuses": {},
  };
  vi.stubGlobal("fetch", (path: string) =>
    path in read ? Promise.resolve(Response.json(read[path])) : new Promise<Response>(() => {}),
  );
  const element = <EditorScreen page={samplePage} isAdding={false} />;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
}

test("editor toolbar keeps the title visible, labels icon buttons with tooltips, and reaches Page width", () => {
  showEditor();

  const heading = screen.getByRole("heading", { name: "Editing the page" });
  expect(heading.className).not.toMatch(/sr-only/);

  const undo = screen.getByRole("button", { name: "Undo" });
  const redo = screen.getByRole("button", { name: "Redo" });
  const header = screen.getByRole("button", { name: "Header" });
  const pageWidth = screen.getByRole("button", { name: "Page width" });

  for (const [button, label] of [
    [undo, "Undo"],
    [redo, "Redo"],
    [header, "Header"],
    [pageWidth, "Page width"],
  ] as const) {
    expect(button.getAttribute("title")).toBe(label);
    expect(button.closest(".varanda-bar-tools")).toBeTruthy();
  }

  expect(pageWidth.className).not.toMatch(/hidden/);

  fireEvent.click(pageWidth);
  expect(screen.getByRole("form", { name: "Page" })).toBeTruthy();
  expect(screen.getByRole("radio", { name: "Wide" })).toBeTruthy();
});

test("each Header part is named by what it edits, and its Settings link asks before leaving unsaved changes", () => {
  // jsdom has no dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  showEditor();
  fireEvent.click(screen.getByRole("button", { name: "Header" }));
  const panel = () => within(screen.getByRole("form"));
  expect(panel().getByRole("button", { name: "Edit Weather" })).toBeTruthy();

  fireEvent.click(panel().getByRole("button", { name: "Edit Logo and name" }));
  const settings = () => panel().getByRole("link", { name: "Settings" });
  expect(settings().getAttribute("href")).toBe("/settings");

  fireEvent.click(panel().getByRole("button", { name: "All Header parts" }));
  fireEvent.click(panel().getByRole("button", { name: "Edit Weather" }));
  expect(settings().getAttribute("href")).toBe("/settings");

  fireEvent.click(panel().getByRole("checkbox", { name: "Show on the page" }));
  fireEvent.click(settings());
  expect(screen.getByText("Leave without saving the changes?")).toBeTruthy();
});
