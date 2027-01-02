import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { defaultHeader, type Page } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";
import { newGroup, newServer } from "./page-changes.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
Element.prototype.scrollIntoView ??= () => {};
// jsdom knows no pointer to capture.
Element.prototype.setPointerCapture = () => {};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const samplePage: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [],
};

function showEditor(page = samplePage) {
  const read: Record<string, unknown> = {
    "/api/access": { state: "administrator", canLogOut: true },
    "/api/page": page,
    "/api/statuses": {},
  };
  vi.stubGlobal("fetch", (path: string) =>
    path in read ? Promise.resolve(Response.json(read[path])) : new Promise<Response>(() => {}),
  );
  const element = <EditorScreen page={page} />;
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
  expect(settings().getAttribute("href")).toBe("/settings/general");

  fireEvent.click(panel().getByRole("button", { name: "All Header parts" }));
  fireEvent.click(panel().getByRole("button", { name: "Edit Weather" }));
  // Where the unit of the temperature is.
  expect(settings().getAttribute("href")).toBe("/settings/page");

  fireEvent.click(panel().getByRole("checkbox", { name: "Show on the page" }));
  fireEvent.click(settings());
  expect(screen.getByText("Leave without saving the changes?")).toBeTruthy();
});

const twoGroups: Page = {
  ...samplePage,
  blocks: [
    { ...newGroup(), name: "Media" },
    { ...newGroup(), name: "Network" },
  ],
};

const button = (name: string) => screen.getByRole("button", { name });
const panel = () => screen.queryByRole("form");

function openMedia() {
  showEditor(twoGroups);
  button("Edit Media").focus();
  fireEvent.click(button("Edit Media"));
}

/** As a pointer does it: the click lands on what holds both ends. */
function press(from: Element, { to = from, movedBy = 0 } = {}) {
  fireEvent.pointerDown(from, { button: 0, clientX: 10, clientY: 10 });
  fireEvent.click(to, { clientX: 10 + movedBy, clientY: 10 });
}

test("a click on empty space closes the panel, keeps what was typed and returns the focus", () => {
  openMedia();
  fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "Films" } });

  // Where the browser leaves the focus after a click there.
  screen.getByRole("main").focus();
  press(screen.getByRole("main"));

  expect(panel()).toBeNull();
  expect(screen.getByRole("heading", { name: "Films" })).toBeTruthy();
  expect(document.activeElement).toBe(button("Edit Films"));
});

test("a press on the panel, on a Block or on a control keeps the panel open", () => {
  openMedia();

  press(screen.getByRole("form"));
  press(screen.getByLabelText("Group name"));
  press(screen.getByRole("heading", { name: "Network" }));
  press(button("Undo"));

  expect(screen.getByRole("form", { name: "Edit Media" })).toBeTruthy();
});

test("dragging, or pulling a width, keeps the panel open when it ends on empty space", () => {
  openMedia();
  const empty = screen.getByRole("main");

  press(screen.getByRole("slider", { name: "Width of Network" }), { to: empty });
  press(screen.getByLabelText("Group name"), { to: empty });
  press(empty, { movedBy: 30 });

  expect(panel()).toBeTruthy();
});

test("a button in the panel moves it to the other side, except on a phone", () => {
  openMedia();
  const side = () => panel()?.getAttribute("data-side");
  expect(side()).toBe("right");

  const move = button("Move panel to the left");
  expect(move.getAttribute("title")).toBe("Move panel to the left");
  expect(move.className).toMatch(/max-sm:hidden/);
  fireEvent.click(move);
  expect(side()).toBe("left");

  fireEvent.click(button("Move panel to the right"));
  expect(side()).toBe("right");
});

test("the editor tips open above the Blocks, and grips are described without opening them", () => {
  showEditor({ ...samplePage, blocks: [{ ...newGroup(), name: "Media" }] });

  const tips = screen.getByText("Editing tips").closest("details");
  const block = screen.getByRole("heading", { name: "Media" });
  expect(tips?.open).toBe(false);
  expect(tips?.compareDocumentPosition(block)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(tips?.textContent).not.toMatch(/click/i);

  const grip = screen.getByRole("button", { name: "Move Media" });
  const help = document.getElementById(grip.getAttribute("aria-describedby") ?? "");
  expect(help?.textContent).toMatch(/arrow keys/);
  expect(help?.closest("details")).toBeNull();
});

test("the Header preview says that a part can be selected", () => {
  showEditor();
  fireEvent.click(screen.getByRole("button", { name: "Header" }));

  const preview = screen.getByRole("region", { name: "The Header on the page" });
  expect(within(preview).getByText("Select a part of the Header to change it.")).toBeTruthy();
});

test("Block headings sit under the editor's own, and the panel says what it does to one", () => {
  const group = { ...newGroup(), name: "Media" };
  const server = { ...newServer(), name: "NAS" };
  showEditor({ ...samplePage, blocks: [group, server] });

  expect(screen.getByRole("heading", { level: 2, name: "Editing the page" })).toBeTruthy();
  for (const name of ["Media", "NAS"]) {
    expect(screen.getByRole("heading", { level: 3, name })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: `Edit ${name}` }));
    expect(screen.getByRole("heading", { level: 2, name: `Edit ${name}` })).toBeTruthy();
    expect(screen.getByRole("form", { name: `Edit ${name}` })).toBeTruthy();
  }
});
