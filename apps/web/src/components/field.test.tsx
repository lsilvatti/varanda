import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { InputField } from "./index.ts";

afterEach(cleanup);

const describedBy = (control: HTMLElement) =>
  (control.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent);

test("an error marks the control as invalid and describes it along with the help", () => {
  render(<InputField label="Port" help="A number." error="Not a number." />);

  const input = screen.getByLabelText("Port");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(describedBy(input)).toEqual(["A number.", "Not a number."]);
  expect(screen.getByRole("alert").textContent).toBe("Not a number.");
});

test("without an error the control keeps what the screen says about it", () => {
  render(
    <>
      <InputField label="Time" help="Of the day." aria-invalid aria-describedby="elsewhere" />
      <p id="elsewhere">Taken.</p>
    </>,
  );

  const input = screen.getByLabelText("Time");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(describedBy(input)).toEqual(["Of the day.", "Taken."]);
});

test("a control with an error is invalid to its form, until the error is gone", () => {
  const { rerender } = render(<InputField label="Port" error="Not a number." />);
  const input = screen.getByLabelText<HTMLInputElement>("Port");
  expect(input.validationMessage).toBe("Not a number.");

  rerender(<InputField label="Port" />);
  expect(input.validity.valid).toBe(true);
});
