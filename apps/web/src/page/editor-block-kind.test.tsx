import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { defaultHeader, type Page } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";
import { newGroup, newServer } from "./page-changes.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
Element.prototype.scrollIntoView ??= () => {};

const samplePage: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [
    { ...newGroup(), name: "Network" },
    { ...newServer(), name: "NAS", address: "http://nas:61208" },
  ],
};

beforeEach(() => {
  vi.stubGlobal("fetch", (path: string) =>
    path === "/api/access"
      ? Promise.resolve(Response.json({ state: "administrator" }))
      : new Promise<Response>(() => {}),
  );
  const element = <EditorScreen page={samplePage} />;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const kind = (name: string) => screen.getByRole<HTMLInputElement>("radio", { name });
const kinds = () => screen.queryByRole("group", { name: "Type" });

test("adding a Block creates a Group at once, ready for its name", () => {
  press("Add Block");

  expect(kind("Group").checked).toBe(true);
  expect(document.activeElement).toBe(screen.getByLabelText("Group name"));
});

test("a new Block becomes a Server and keeps its name, and Undo takes that back", () => {
  press("Add Block");
  fireEvent.change(screen.getByLabelText("Group name"), { target: { value: "Attic" } });
  const server = kind("Server");
  server.focus();
  fireEvent.click(server);

  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Attic");
  expect(screen.getByLabelText("Glances address")).toBeTruthy();
  // Still there, so that the arrow keys go on working.
  expect(document.activeElement).toBe(server);

  press("Undo");
  expect(kind("Group").checked).toBe(true);
  expect(screen.getByLabelText<HTMLInputElement>("Group name").value).toBe("Attic");
});

test("a new Block can still change after its panel was closed", () => {
  press("Add Block");
  press("Close");
  press("Edit New Group");
  expect(kinds()).toBeTruthy();
});

test("a Group with a Service cannot change, because the Service would be lost", () => {
  press("Add Block");
  press("Add Service to New Group");
  press("Edit New Group");
  expect(kinds()).toBeNull();
});

test("a saved Block cannot change", () => {
  press("Edit Network");
  expect(kinds()).toBeNull();
  press("Edit NAS");
  expect(kinds()).toBeNull();
});
