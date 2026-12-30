import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { ColorField } from "./index.ts";

afterEach(cleanup);

const invalid = "Write a color as #RRGGBB.";

function Example({ onChange = () => {} }: { onChange?: (color: string) => void }) {
  const [color, setColor] = useState("#101010");
  return (
    <>
      <ColorField
        label="Wall"
        value={color}
        onChange={(next) => {
          setColor(next);
          onChange(next);
        }}
        invalidMessage={invalid}
        swatchesLabel="Theme colors"
        swatches={[{ name: "Primary", color: "#00aaff" }]}
      />
      <button type="button" onClick={() => setColor("#222222")}>
        Reset
      </button>
    </>
  );
}

const hex = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Wall" });
const picker = () => screen.getByLabelText<HTMLInputElement>("Wall", { selector: "[type=color]" });
const write = (value: string) => fireEvent.change(hex(), { target: { value } });
const error = () => screen.queryByRole("alert")?.textContent;

test("the picker and the text share one name and stay in step", () => {
  render(<Example />);
  expect(hex().value).toBe("#101010");
  expect(picker().value).toBe("#101010");

  write("#aabbcc");
  expect(picker().value).toBe("#aabbcc");

  fireEvent.change(picker(), { target: { value: "#334455" } });
  expect(hex().value).toBe("#334455");
});

test.each(["#AaBbCc", "aabbcc", " #aabbcc "])("takes %s at once as #aabbcc", (written) => {
  const onChange = vi.fn();
  render(<Example onChange={onChange} />);

  write(written);
  expect(onChange).toHaveBeenLastCalledWith("#aabbcc");

  fireEvent.blur(hex());
  expect(hex().value).toBe("#aabbcc");
});

test.each([
  ["#abc", () => fireEvent.blur(hex())],
  ["abc", () => fireEvent.keyDown(hex(), { key: "Enter" })],
])("takes the short %s only when done, as it may be the start of six digits", (written, done) => {
  const onChange = vi.fn();
  render(<Example onChange={onChange} />);

  write(written);
  expect(onChange).not.toHaveBeenCalled();
  expect(error()).toBeUndefined();

  done();
  expect(onChange).toHaveBeenCalledExactlyOnceWith("#aabbcc");
  expect(hex().value).toBe("#aabbcc");
});

test("an invalid value is flagged once left, and keeps the last valid color", () => {
  const onChange = vi.fn();
  render(<Example onChange={onChange} />);

  write("#12");
  expect(error()).toBeUndefined();

  fireEvent.blur(hex());
  expect(error()).toBe(invalid);
  expect(hex().value).toBe("#12");
  expect(hex().getAttribute("aria-invalid")).toBe("true");
  expect(hex().validity.valid).toBe(false);
  expect(picker().value).toBe("#101010");
  expect(onChange).not.toHaveBeenCalled();

  write("#123456");
  expect(error()).toBeUndefined();
  expect(hex().validity.valid).toBe(true);
});

test("a color set elsewhere replaces what was wrongly written", () => {
  render(<Example />);
  write("red");
  fireEvent.blur(hex());

  fireEvent.click(screen.getByRole("button", { name: "Reset" }));

  expect(hex().value).toBe("#222222");
  expect(error()).toBeUndefined();
});

test("a swatch chooses its color", () => {
  const onChange = vi.fn();
  render(<Example onChange={onChange} />);
  write("red");
  fireEvent.blur(hex());

  const swatches = within(screen.getByRole("group", { name: "Wall: Theme colors" }));
  fireEvent.click(swatches.getByRole("button", { name: "Primary" }));

  expect(onChange).toHaveBeenCalledExactlyOnceWith("#00aaff");
  expect(hex().value).toBe("#00aaff");
  expect(error()).toBeUndefined();
});

function Undoable() {
  const [color, setColor] = useState("#101010");
  return (
    <>
      <ColorField
        label="Wall"
        value={color}
        onChange={setColor}
        invalidMessage={invalid}
        swatchesLabel="Theme colors"
        swatches={[]}
      />
      <button type="button" onClick={() => setColor("#101010")}>
        Undo
      </button>
      <button type="button" onClick={() => setColor("#123456")}>
        Redo
      </button>
    </>
  );
}

test("text that gave its color does not come back with that color", () => {
  render(<Undoable />);
  write("#123456");
  write("#1234");
  fireEvent.blur(hex());
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  fireEvent.click(screen.getByRole("button", { name: "Redo" }));
  expect(hex().value).toBe("#123456");
  expect(error()).toBeUndefined();
});
