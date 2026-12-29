import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { defaultHeader, type Group, type Page } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";
import { newGroup } from "./page-changes.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
Element.prototype.scrollIntoView ??= () => {};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function editGroup(values: Partial<Group>) {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const page: Page = {
    width: "normal",
    header: defaultHeader,
    blocks: [{ ...newGroup(), name: "Media", ...values }],
  };
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider
        router={createMemoryRouter([{ path: "*", element: <EditorScreen page={page} /> }])}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit Media" }));
  fireEvent.click(screen.getByText("Group background"));
}

const checkbox = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });
const behindName = () => checkbox("Background behind the name");
const wholeGroup = () => checkbox("Background behind the whole Group");
const checked = () => [behindName().checked, wholeGroup().checked];

test.each([true, false])(
  "the Group background leaves the one behind the name at %s, both ways and in one undo step",
  (hasNameBackground) => {
    editGroup({ hasNameBackground });

    fireEvent.click(wholeGroup());
    expect(checked()).toEqual([hasNameBackground, true]);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(checked()).toEqual([hasNameBackground, false]);

    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    fireEvent.click(wholeGroup());
    expect(checked()).toEqual([hasNameBackground, false]);
  },
);

test("the background behind the name leaves the Group background as it is", () => {
  editGroup({ hasNameBackground: true, background: {} });

  fireEvent.click(behindName());
  expect(checked()).toEqual([false, true]);
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(checked()).toEqual([true, true]);
});
