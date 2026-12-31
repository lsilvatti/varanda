import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { defaultHeader, type Page } from "@varanda/contract";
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

const samplePage: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [
    { ...newGroup(), name: "Media" },
    { ...newGroup(), name: "Network" },
  ],
};

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const isEntering = () => screen.getByRole("form").hasAttribute("data-opens");

test("the panel enters when it opens, and not when it goes on to something else", () => {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const element = <EditorScreen page={samplePage} />;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );

  press("Edit Media");
  expect(isEntering()).toBe(true);
  press("Edit Network");
  expect(isEntering()).toBe(false);
  press("Close");
  press("Edit Network");
  expect(isEntering()).toBe(true);
});
