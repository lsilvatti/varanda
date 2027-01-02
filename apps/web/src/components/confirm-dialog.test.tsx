import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { ConfirmDialog } from "./confirm-dialog.tsx";

// Missing from the test environment. As in a browser, the event comes after the dialog is closed.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  setTimeout(() => this.dispatchEvent(new Event("close")));
};

afterEach(cleanup);

function Example({ onConfirm }: { onConfirm: () => void }) {
  const [isAsking, setIsAsking] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setIsAsking(true)}>
        Ask
      </button>
      {isAsking && (
        <ConfirmDialog
          title="Discard?"
          confirmLabel="Discard"
          cancelLabel="Stay"
          onCancel={() => setIsAsking(false)}
          onConfirm={onConfirm}
        />
      )}
    </>
  );
}

test("Escape takes the question away at once, so that it can be asked again right after", () => {
  const onConfirm = vi.fn();
  render(<Example onConfirm={onConfirm} />);

  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.queryByRole("dialog", { hidden: true })).toBeNull();

  fireEvent.click(screen.getByText("Ask"));
  expect(screen.getByRole("dialog", { name: "Discard?" })).toBeTruthy();
  expect(onConfirm).not.toHaveBeenCalled();
});
