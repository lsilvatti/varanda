import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { defaultHeader, type Group, type Page } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";
import { newGroup, newService } from "./page-changes.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
// Not in the simulated browser, which has no layout.
Element.prototype.scrollIntoView ??= () => {};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const samplePage: Page = { width: "normal", header: defaultHeader, blocks: [] };

function showEditor(page: Page = samplePage) {
  const read: Record<string, unknown> = {
    "/api/access": { state: "administrator" },
    "/api/page": page,
    "/api/statuses": {},
  };
  vi.stubGlobal("fetch", (path: string) =>
    path in read ? Promise.resolve(Response.json(read[path])) : new Promise<Response>(() => {}),
  );
  const element = <EditorScreen page={page} isAdding={false} />;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
}

const groupOf = (name: string, ...services: string[]): Group => ({
  ...newGroup(),
  name,
  services: services.map((name) => ({ ...newService(), name, url: "http://nas.lan" })),
});
const filledPage: Page = {
  ...samplePage,
  blocks: [groupOf("Media", "Jellyfin", "Sonarr"), groupOf("Network", "Pi-hole")],
};
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string, key: string) => fireEvent.keyDown(button(name), { key });
const announced = () =>
  screen
    .getAllByRole("status")
    .map(({ textContent }) => textContent)
    .join("");

test("says where the arrow keys moved a Service, and in which Group", () => {
  showEditor(filledPage);
  expect(announced()).toBe("");

  press("Move Jellyfin", "ArrowRight");
  expect(announced()).toBe("Jellyfin is now at position 2 in Media.");

  press("Move Jellyfin", "ArrowRight");
  expect(announced()).toBe("Jellyfin is now at position 1 in Network.");
});

test("says where the arrow keys moved a Block, and nothing when it cannot move", () => {
  showEditor(filledPage);

  press("Move Media", "ArrowUp");
  expect(announced()).toBe("");

  press("Move Media", "ArrowDown");
  expect(announced()).toBe("Media is now at position 2.");
});

test("says where the buttons of a panel moved a Block or a Service", () => {
  showEditor(filledPage);

  fireEvent.click(button("Edit Media"));
  fireEvent.click(button("Move later"));
  expect(announced()).toBe("Media is now at position 2.");

  fireEvent.click(button("Edit Sonarr"));
  fireEvent.click(button("Move earlier"));
  expect(announced()).toBe("Sonarr is now at position 1 in Media.");
});

test("says a move again after it was undone", () => {
  showEditor(filledPage);
  const message = () => screen.getByText("Media is now at position 2.");

  press("Move Media", "ArrowDown");
  const first = message();
  fireEvent.click(button("Undo"));
  press("Move Media", "ArrowDown");

  // A new node, because a live region keeps quiet about text that stays the same.
  expect(message()).not.toBe(first);
});

test("says where a Header part moved, with its buttons or the arrow keys", () => {
  showEditor();
  fireEvent.click(button("Header"));

  fireEvent.click(button("Move Logo and name later"));
  expect(announced()).toBe("Logo and name is now at position 2.");

  press("Move Logo and name", "ArrowUp");
  expect(announced()).toBe("Logo and name is now at position 1.");
});

test("describes the grips of the Header parts with their own help", () => {
  showEditor();
  fireEvent.click(button("Header"));

  const help = button("Move Logo and name").getAttribute("aria-describedby") ?? "";
  expect(help).not.toBe("editor-help");
  expect(document.getElementById(help)?.textContent).toMatch(/arrow keys/);
});
