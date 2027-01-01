import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { SideMenu } from "./index.ts";

afterEach(cleanup);

function showMenu() {
  const onOpen = vi.fn();
  render(
    <MemoryRouter>
      <SideMenu
        label="Parts"
        links={[
          { id: "first", label: "First", to: "/first" },
          { id: "second", label: "Second", to: "/second", mark: "changed" },
        ]}
        openId="first"
        onOpen={onOpen}
      />
    </MemoryRouter>,
  );
  return onOpen;
}

test("says which part is open, and reads the mark after the name", () => {
  showMenu();

  expect(screen.getByRole("navigation", { name: "Parts" })).toBeTruthy();
  const first = screen.getByRole("link", { name: "First" });
  const second = screen.getByRole("link", { name: "Second (changed)" });
  expect(first.getAttribute("aria-current")).toBe("page");
  expect(second.getAttribute("aria-current")).toBeNull();
  expect(second.getAttribute("href")).toBe("/second");
});

test("a click opens the part, and one meant for a new tab is left to the browser", () => {
  const onOpen = showMenu();
  const second = screen.getByRole("link", { name: /^Second/ });

  const newTab = createEvent.click(second, { ctrlKey: true });
  fireEvent(second, newTab);
  expect(onOpen).not.toHaveBeenCalled();
  expect(newTab.defaultPrevented).toBe(false);

  fireEvent.click(second);
  expect(onOpen).toHaveBeenCalledExactlyOnceWith("second");
});

test("groups links under optional headings and renders leading icons without changing accessible names", () => {
  render(
    <MemoryRouter>
      <SideMenu
        label="Sections"
        links={[
          { id: "general", label: "General", to: "/general", icon: "home", group: "Appearance" },
          { id: "page", label: "Page", to: "/page", icon: "header", group: "Appearance" },
          { id: "export", label: "Export", to: "/export", icon: "download", group: "Advanced" },
        ]}
        openId="general"
        onOpen={() => {}}
      />
    </MemoryRouter>,
  );

  expect(screen.getByText("Appearance")).toBeTruthy();
  expect(screen.getByText("Advanced")).toBeTruthy();
  expect(screen.getByRole("link", { name: "General" }).querySelector("svg")).not.toBeNull();
  expect(screen.getByRole("link", { name: "Export" })).toBeTruthy();
});
