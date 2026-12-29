import "../i18n.ts";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { maximumCodeLength } from "@varanda/contract";
import { afterEach, beforeAll, expect, test } from "vitest";
import { CodeList, type CodeRow } from "./code-list.tsx";

// jsdom has no dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
afterEach(cleanup);

const code = (key: number): CodeRow => ({ key, name: `CSS ${key + 1}`, content: "" });

test("says that the pieces load in order only when there is more than one", () => {
  const { rerender } = render(<CodeList language="css" codes={[code(0)]} onChange={() => {}} />);
  expect(screen.queryByText(/Loads in this order/)).toBeNull();

  rerender(<CodeList language="css" codes={[code(0), code(1)]} onChange={() => {}} />);
  expect(screen.getByText(/Loads in this order/)).toBeTruthy();
});

function openFirst(...contents: string[]) {
  const codes = contents.map((content, key) => ({ ...code(key), content }));
  render(<CodeList language="css" codes={codes} onChange={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "Edit CSS 1" }));
  return within(screen.getByRole("dialog"));
}

const limit = maximumCodeLength.toLocaleString("en");

test("counts the characters of every piece of the language against the limit", () => {
  const dialog = openFirst("a {}", "b {}");

  const content = dialog.getByLabelText("Code");
  expect(dialog.getByText(`All CSS together: 8 of ${limit} characters.`)).toBeTruthy();
  expect(content.getAttribute("aria-invalid")).toBeNull();
  expect(dialog.queryByRole("alert")).toBeNull();
});

test("accepts exactly the limit", () => {
  const dialog = openFirst("a".repeat(maximumCodeLength));

  expect(dialog.queryByRole("alert")).toBeNull();
});

test("says by how much all pieces together go over the limit, and still closes", () => {
  const dialog = openFirst("a".repeat(maximumCodeLength), "b");

  expect(dialog.getByRole("alert").textContent).toBe(
    `All CSS together is over the limit of ${limit} characters by 1. Shorten or delete code to save.`,
  );
  expect(dialog.getByRole("button", { name: "Done" }).hasAttribute("formnovalidate")).toBe(true);
});

test("keeps saying so after the dialog is closed", () => {
  const codes = [{ ...code(0), content: "a".repeat(maximumCodeLength + 1) }];
  render(<CodeList language="css" codes={codes} onChange={() => {}} />);

  expect(screen.getByRole("alert").textContent).toMatch(/over the limit/);
});
