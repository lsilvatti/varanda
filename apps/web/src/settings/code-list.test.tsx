import "../i18n.ts";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { maximumCodeLength } from "@varanda/contract";
import { useState } from "react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { CodeList, type CodeRow } from "./code-list.tsx";

// jsdom has no dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (value = "") {
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent(new Event("close"));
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
  expect(dialog.getByRole("button", { name: "Apply" }).hasAttribute("formnovalidate")).toBe(true);
});

test("keeps saying so after the dialog is closed", () => {
  const codes = [{ ...code(0), content: "a".repeat(maximumCodeLength + 1) }];
  render(<CodeList language="css" codes={codes} onChange={() => {}} />);

  expect(screen.getByRole("alert").textContent).toMatch(/over the limit/);
});

type HeldListProps = { initial: CodeRow[]; onChange: (codes: CodeRow[]) => void };

/** Holds the pieces as the Settings do. */
function HeldList({ initial, onChange }: HeldListProps) {
  const [codes, setCodes] = useState(initial);
  return (
    <CodeList
      language="css"
      codes={codes}
      onChange={(next) => {
        onChange(next);
        setCodes(next);
      }}
    />
  );
}

function showList(...contents: string[]) {
  const changed = vi.fn<(codes: CodeRow[]) => void>();
  const initial = contents.map((content, key) => ({ ...code(key), content }));
  render(<HeldList initial={initial} onChange={changed} />);
  return changed;
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const typeCode = (value: string) =>
  fireEvent.change(screen.getByLabelText("Code"), { target: { value } });
const pressEscape = () => fireEvent.keyDown(screen.getByLabelText("Code"), { key: "Escape" });
const question = "Discard the code you typed?";

test("changes the list only when applied", () => {
  const changed = showList("a {}");
  click("Edit CSS 1");
  typeCode("b {}");
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Base" } });
  expect(changed).not.toHaveBeenCalled();

  click("Apply");

  expect(changed).toHaveBeenCalledExactlyOnceWith([{ key: 0, name: "Base", content: "b {}" }]);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("names a piece applied with a blank name", () => {
  const changed = showList("a {}");
  click("Edit CSS 1");
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: " " } });
  click("Apply");

  expect(changed.mock.lastCall?.[0][0]?.name).toBe("CSS 1");
});

test.each([
  ["Cancel", () => click("Cancel")],
  ["Escape", pressEscape],
])("%s closes at once when no code was typed", (_, leave) => {
  const changed = showList("a {}");
  click("Edit CSS 1");

  leave();

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(changed).not.toHaveBeenCalled();
});

test.each([
  ["Cancel", () => click("Cancel")],
  ["Escape", pressEscape],
])("%s asks before discarding typed code, and can keep editing", (_, leave) => {
  const changed = showList("a {}");
  click("Edit CSS 1");
  typeCode("b {}");

  leave();
  expect(screen.getByRole("dialog", { name: question })).toBeTruthy();
  click("Keep editing");
  fireEvent(screen.getByRole("dialog", { name: question }), new Event("close"));

  expect(screen.queryByRole("dialog", { name: question })).toBeNull();
  expect(screen.getByLabelText<HTMLTextAreaElement>("Code").value).toBe("b {}");

  leave();
  const confirm = screen.getByRole<HTMLDialogElement>("dialog", { name: question });
  act(() => confirm.close("confirm"));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(changed).not.toHaveBeenCalled();
});

test("cancelling a piece just added leaves the list as it was", () => {
  const changed = showList("a {}");
  click("Add CSS");

  click("Cancel");

  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(changed).not.toHaveBeenCalled();
});

test("adds the new piece when applied", () => {
  const changed = showList("a {}");
  click("Add CSS");
  typeCode("b {}");
  click("Apply");

  expect(changed).toHaveBeenCalledExactlyOnceWith([
    { key: 0, name: "CSS 1", content: "a {}" },
    { key: 1, name: "CSS 2", content: "b {}" },
  ]);
});
