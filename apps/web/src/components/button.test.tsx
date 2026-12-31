import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Button } from "./index.ts";

afterEach(cleanup);

test("a busy button stays enabled for focus, marks itself aria-disabled and ignores clicks", () => {
  const onClick = vi.fn();
  const { rerender } = render(<Button onClick={onClick}>Test</Button>);

  const button = screen.getByRole<HTMLButtonElement>("button", { name: "Test" });
  button.focus();
  expect(button.disabled).toBe(false);
  expect(button.getAttribute("aria-disabled")).toBeNull();

  rerender(
    <Button isBusy onClick={onClick}>
      Testing…
    </Button>,
  );
  expect(button.disabled).toBe(false);
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(document.activeElement).toBe(button);

  fireEvent.click(button);
  expect(onClick).not.toHaveBeenCalled();

  rerender(<Button onClick={onClick}>Test</Button>);
  expect(button.getAttribute("aria-disabled")).toBeNull();
  expect(document.activeElement).toBe(button);

  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test("a busy submit button does not submit its form", () => {
  const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <Button type="submit" isBusy>
        Saving…
      </Button>
    </form>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Saving…" }));
  expect(onSubmit).not.toHaveBeenCalled();
});

test("a disabled button stays natively disabled even when busy", () => {
  render(
    <Button disabled isBusy>
      Testing…
    </Button>,
  );

  const button = screen.getByRole<HTMLButtonElement>("button", { name: "Testing…" });
  expect(button.disabled).toBe(true);
  expect(button.getAttribute("aria-disabled")).toBeNull();
});
