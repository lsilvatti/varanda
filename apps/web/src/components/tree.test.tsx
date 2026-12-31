import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Tree, type TreeNode } from "./tree.tsx";

afterEach(cleanup);

function showTree() {
  const onActivate = vi.fn();
  const name = { id: "name", label: "name", value: '"a"' };
  const nodes: TreeNode[] = [
    {
      id: "root",
      label: "data",
      value: "2 fields",
      children: () => [
        { id: "count", label: "count", value: "3", onActivate: () => onActivate("count") },
        {
          id: "items",
          label: "items",
          value: "1 item",
          onActivate: () => onActivate("items"),
          children: () => [name],
        },
      ],
    },
  ];
  render(<Tree label="Fields" nodes={nodes} />);
  return onActivate;
}

const item = (name: string | RegExp) => screen.getByRole("treeitem", { name });
const press = (key: string) => fireEvent.keyDown(document.activeElement as Element, { key });
const focused = () =>
  document.getElementById(document.activeElement?.getAttribute("aria-labelledby") ?? "")
    ?.textContent;
const names = () => screen.getAllByRole("treeitem").length;

test("is a named tree with only one item in the order of Tab, the first one open", () => {
  showTree();
  expect(screen.getByRole("tree", { name: "Fields" })).toBeTruthy();
  expect(item(/^data/).getAttribute("aria-expanded")).toBe("true");
  expect(item(/^data/).tabIndex).toBe(0);
  expect(item(/^count 3/).tabIndex).toBe(-1);
  expect(item(/^items/).getAttribute("aria-expanded")).toBe("false");
  expect(names()).toBe(3);
});

test("moves, opens and closes with the arrow keys, Home and End", () => {
  showTree();
  item(/^data/).focus();
  press("ArrowDown");
  expect(focused()).toContain("count");
  expect(item(/^count/).tabIndex).toBe(0);
  press("ArrowDown");
  press("ArrowRight");
  expect(item(/^items/).getAttribute("aria-expanded")).toBe("true");
  press("ArrowRight");
  expect(focused()).toContain("name");
  press("ArrowLeft");
  expect(focused()).toContain("items");
  press("ArrowLeft");
  expect(item(/^items/).getAttribute("aria-expanded")).toBe("false");
  press("ArrowUp");
  expect(focused()).toContain("count");
  press("End");
  expect(focused()).toContain("items");
  press("Home");
  expect(focused()).toContain("data");
  press("ArrowLeft");
  expect(names()).toBe(1);
});

test("Enter, Space and a click activate a value or a branch that says so, and open any other", () => {
  const onActivate = showTree();
  item(/^data/).focus();
  press("Enter");
  expect(item(/^data/).getAttribute("aria-expanded")).toBe("false");
  press(" ");
  expect(onActivate).not.toHaveBeenCalled();

  press("ArrowDown");
  press("Enter");
  press("ArrowDown");
  press(" ");
  fireEvent.click(screen.getByText("count"));
  expect(onActivate.mock.calls).toEqual([["count"], ["items"], ["count"]]);
});

test("names an item also when what tells it apart has spaces", () => {
  render(<Tree label="Fields" nodes={[{ id: 'data."disk usage"', label: "disk usage" }]} />);
  expect(screen.getByRole("treeitem", { name: "disk usage" })).toBeTruthy();
});
