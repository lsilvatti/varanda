import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Panel, SectionNav } from "./index.ts";

afterEach(cleanup);

test("renders a labelled navigation strip whose links scroll and move focus to each section", () => {
  render(
    <>
      <SectionNav
        label="Sections"
        sections={[
          { id: "first", label: "First" },
          { id: "second", label: "Second" },
        ]}
      />
      <Panel id="first" title="First">
        <p>One</p>
      </Panel>
      <Panel id="second" title="Second">
        <p>Two</p>
      </Panel>
    </>,
  );

  const nav = screen.getByRole("navigation", { name: "Sections" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["First", "Second"]);

  const target = screen.getByRole("region", { name: "Second" });
  const scrollIntoView = vi.fn();
  target.scrollIntoView = scrollIntoView;

  fireEvent.click(within(nav).getByRole("link", { name: "Second" }));

  expect(scrollIntoView).toHaveBeenCalledWith({ block: "start" });
  expect(document.activeElement).toBe(target);
});
