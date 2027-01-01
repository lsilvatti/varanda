import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { defaultHeader, type Page } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";
import { newServer } from "./page-changes.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
// Not in the simulated browser, which has no layout.
Element.prototype.scrollIntoView ??= () => {};

const page: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [{ ...newServer(), name: "NAS", address: "http://nas:61208" }],
};

beforeEach(() => {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const element = <EditorScreen page={page} />;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
  fireEvent.click(button("Edit NAS"));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = (name: string) => screen.getByRole("button", { name });
const undo = () => fireEvent.keyDown(window, { key: "z", ctrlKey: true });
const redo = () => fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
const announced = () =>
  screen
    .getAllByRole("status")
    .map(({ textContent }) => textContent)
    .join("");
const order = () =>
  within(screen.getByRole("list", { name: "Figures, in order" }))
    .getAllByRole("button", { name: /^Move .*(?<!earlier|later)$/ })
    .map((grip) => grip.getAttribute("aria-label")?.replace("Move ", ""));

const usual = ["Processor", "Memory", "GPU", "Disks", "Network", "Time since it started"];
const memoryFirst = ["Memory", "Processor", "GPU", "Disks", "Network", "Time since it started"];

test("moves a figure with its buttons or the arrow keys, and says where it went", () => {
  expect(order()).toEqual(usual);

  fireEvent.click(button("Move Memory earlier"));
  expect(order()).toEqual(memoryFirst);
  expect(announced()).toBe("Memory is now at position 1.");

  fireEvent.keyDown(button("Move Memory"), { key: "ArrowDown" });
  expect(order()).toEqual(usual);
  expect(announced()).toBe("Memory is now at position 2.");
  expect(document.activeElement).toBe(button("Move Memory"));
});

test("says nothing when a figure cannot go further", () => {
  expect(button("Move Processor earlier").hasAttribute("disabled")).toBe(true);
  fireEvent.keyDown(button("Move Processor"), { key: "ArrowUp" });

  expect(order()).toEqual(usual);
  expect(announced()).toBe("");
});

test("describes the grips of the figures with their own help", () => {
  const help = button("Move Memory").getAttribute("aria-describedby") ?? "";

  expect(help).not.toBe("editor-help");
  expect(document.getElementById(help)?.textContent).toMatch(/arrow keys/);
});

test("moves a figure by dragging, which is undone as one move", () => {
  const rows = document.querySelectorAll("[data-place]");
  const drag = (over: Element | undefined) => {
    document.elementFromPoint = () => over ?? null;
    fireEvent.pointerMove(window);
  };
  fireEvent.pointerDown(button("Move Processor"), { button: 0 });
  drag(rows[1]);
  drag(rows[2]);
  fireEvent.pointerUp(window);
  expect(order()).toEqual([
    "Memory",
    "GPU",
    "Processor",
    "Disks",
    "Network",
    "Time since it started",
  ]);

  undo();
  expect(order()).toEqual(usual);
});

test("undoes and redoes each choice for a figure by itself", () => {
  fireEvent.click(button("Options for GPU"));
  const label = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Label" });
  const style = () => screen.getByRole<HTMLSelectElement>("combobox", { name: "Style" });
  const box = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });
  const state = () => [
    label().value,
    style().value,
    box("Temperature").checked,
    box("GPU").checked,
    order()[0],
  ];
  const steps = [
    () => {
      fireEvent.change(label(), { target: { value: "G" } });
      fireEvent.change(label(), { target: { value: "Graphics" } });
    },
    () => fireEvent.change(style(), { target: { value: "ring" } }),
    () => fireEvent.click(box("Temperature")),
    () => fireEvent.click(box("GPU")),
    () => fireEvent.click(button("Move Memory earlier")),
  ];
  const states = [state()];
  for (const step of steps) {
    step();
    states.push(state());
  }
  expect(states.at(-1)).toEqual(["Graphics", "ring", false, false, "Memory"]);

  for (const expected of states.slice(0, -1).toReversed()) {
    undo();
    expect(state()).toEqual(expected);
  }
  for (const expected of states.slice(1)) {
    redo();
    expect(state()).toEqual(expected);
  }
});
