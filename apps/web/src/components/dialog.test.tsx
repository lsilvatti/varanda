import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { Button, Dialog } from "./index.ts";

// jsdom has no dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
afterEach(cleanup);

test("renders without body or footer wrappers when no footer is given", () => {
  render(
    <Dialog title="Simple" onClose={() => {}}>
      <p>Body</p>
    </Dialog>,
  );

  const dialog = screen.getByRole("dialog", { name: "Simple" });
  expect(dialog.querySelector(".varanda-dialog-body")).toBeNull();
  expect(dialog.querySelector(".varanda-dialog-footer")).toBeNull();
  expect(dialog.textContent).toContain("Body");
});

test("places content and actions in separate body and footer regions when a footer is given", () => {
  render(
    <Dialog title="With footer" size="large" footer={<Button>Save</Button>} onClose={() => {}}>
      <p>Fields</p>
    </Dialog>,
  );

  const dialog = screen.getByRole("dialog", { name: "With footer" });
  const body = dialog.querySelector(".varanda-dialog-body");
  const footer = dialog.querySelector(".varanda-dialog-footer");
  expect(body?.textContent).toContain("Fields");
  expect(footer?.textContent).toContain("Save");
});

test("keeps tools beside the title, which alone names the dialog", () => {
  render(
    <Dialog title="With tools" tools={<Button>Undo</Button>} footer="Actions" onClose={() => {}} />,
  );
  const heading = screen
    .getByRole("dialog", { name: "With tools" })
    .querySelector(".varanda-dialog-heading");
  expect(heading?.textContent).toBe("With toolsUndo");
});
