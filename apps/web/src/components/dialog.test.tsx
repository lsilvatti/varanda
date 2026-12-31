import { act, cleanup, render, screen } from "@testing-library/react";
import { createRef, StrictMode } from "react";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { Button, Dialog } from "./index.ts";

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

test("forwards ref to the dialog element", () => {
  const ref = createRef<HTMLDialogElement>();
  render(<Dialog ref={ref} title="Ref" onClose={() => {}} />);
  expect(ref.current).toBe(screen.getByRole("dialog", { name: "Ref" }));
});

test("closes the dialog before unmount without firing onClose, so the browser restores focus", () => {
  const onClose = vi.fn();
  const { unmount } = render(<Dialog title="Unmounted" onClose={onClose} />);
  const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Unmounted" });
  const closeSpy = vi.spyOn(dialog, "close");

  expect(dialog.open).toBe(true);
  unmount();

  expect(closeSpy).toHaveBeenCalledOnce();
  expect(dialog.open).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
});

test("stays open under StrictMode even when close dispatches asynchronously, then still reports a real close", async () => {
  const originalClose = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.close = function (value = "") {
    this.open = false;
    this.returnValue = value;
    queueMicrotask(() => this.dispatchEvent(new Event("close")));
  };
  try {
    const onClose = vi.fn();
    render(
      <StrictMode>
        <Dialog title="Strict" onClose={onClose} />
      </StrictMode>,
    );
    await act(async () => {});

    const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Strict" });
    expect(dialog.open).toBe(true);
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      dialog.close("done");
    });
    expect(onClose).toHaveBeenCalledExactlyOnceWith("done");
  } finally {
    HTMLDialogElement.prototype.close = originalClose;
  }
});
