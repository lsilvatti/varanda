import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import { InputField, Tabs } from "./index.ts";

afterEach(cleanup);

const renderTabs = () =>
  render(
    <form>
      <Tabs
        label="Sections"
        tabs={[
          { id: "first", label: "First", content: <InputField label="Name" required /> },
          { id: "second", label: "Second", content: <InputField label="Address" required /> },
          { id: "third", label: "Third", content: <p>Three</p> },
        ]}
      />
      <button type="submit">Save</button>
    </form>,
  );

const tab = (name: string) => screen.getByRole("tab", { name });
const openTab = () => screen.getByRole("tab", { selected: true }).textContent;

test("shows the panel of the chosen tab, named after it, and keeps what the others hold", () => {
  renderTabs();
  expect(screen.getByRole("tablist", { name: "Sections" })).toBeTruthy();
  expect(screen.getByRole("tabpanel", { name: "First" }).id).toBe(
    tab("First").getAttribute("aria-controls"),
  );
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ocean" } });

  fireEvent.click(tab("Second"));
  expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
  expect(screen.getByRole("tabpanel", { name: "Second" })).toBeTruthy();

  fireEvent.click(tab("First"));
  expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Ocean");
});

test("the arrow, Home and End keys open tabs, of which only the open one takes the Tab key", () => {
  renderTabs();
  tab("First").focus();

  for (const [key, name] of [
    ["ArrowRight", "Second"],
    ["ArrowLeft", "First"],
    ["ArrowLeft", "Third"],
    ["ArrowRight", "First"],
    ["End", "Third"],
    ["Home", "First"],
  ] as const) {
    fireEvent.keyDown(document.activeElement as HTMLElement, { key });
    expect(openTab()).toBe(name);
    expect(document.activeElement).toBe(tab(name));
    expect(screen.getAllByRole("tab").filter(({ tabIndex }) => tabIndex === 0)).toEqual([
      tab(name),
    ]);
  }
});

test("a refused submit opens the tab of the first invalid field", () => {
  renderTabs();
  fireEvent.click(tab("Third"));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(openTab()).toBe("First");

  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ocean" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(openTab()).toBe("Second");
});

function Owner() {
  const [openId, setOpenId] = useState("second");
  return (
    <>
      <Tabs
        label="Sections"
        openId={openId}
        onOpenChange={setOpenId}
        tabs={[
          { id: "first", label: "First", content: "One" },
          { id: "second", label: "Second", content: "Two" },
        ]}
      />
      <button type="button" onClick={() => setOpenId("second")}>
        Go to {openId}
      </button>
    </>
  );
}

test("the owner can open a tab, and learns which one is opened", () => {
  render(<Owner />);
  expect(openTab()).toBe("Second");

  fireEvent.click(tab("First"));
  expect(openTab()).toBe("First");
  fireEvent.click(screen.getByRole("button", { name: "Go to first" }));
  expect(openTab()).toBe("Second");
});
