import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { FileField } from "./index.ts";

afterEach(cleanup);

test("renders a button that opens the visually hidden file input while keeping its label", () => {
  render(<FileField label="Logo" help="PNG or SVG." buttonLabel="Choose image" />);

  const input = screen.getByLabelText<HTMLInputElement>("Logo");
  const button = screen.getByRole("button", { name: "Choose image" });
  const click = vi.spyOn(input, "click");

  expect(input.type).toBe("file");
  expect(input.hidden).toBe(false);
  expect(input.className).toContain("sr-only");
  expect(input.tabIndex).toBe(-1);
  expect(button.getAttribute("aria-describedby")).toBe(input.getAttribute("aria-describedby"));

  fireEvent.click(button);
  expect(click).toHaveBeenCalledTimes(1);
});

test("shows the chosen file name only when one is provided", () => {
  const { rerender } = render(<FileField label="Logo" buttonLabel="Choose image" />);
  expect(screen.queryByText(/no file/i)).toBeNull();

  rerender(
    <FileField
      label="Logo"
      buttonLabel="Replace image"
      fileName="very-long-homelab-logo-name.svg"
    />,
  );
  expect(screen.getByRole("button", { name: "Replace image" })).toBeTruthy();
  expect(screen.getByText("very-long-homelab-logo-name.svg")).toBeTruthy();
});

test("forwards required and error validity to the file input", () => {
  const { rerender } = render(<FileField label="Image file" buttonLabel="Choose image" required />);
  const input = screen.getByLabelText<HTMLInputElement>("Image file");
  expect(input.required).toBe(true);
  expect(input.validity.valueMissing).toBe(true);

  rerender(
    <FileField
      label="Image file"
      buttonLabel="Choose image"
      required
      error="This image was not accepted."
    />,
  );
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.validationMessage).toBe("This image was not accepted.");
  expect(screen.getByRole("alert").textContent).toBe("This image was not accepted.");
});
