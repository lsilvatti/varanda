import "../i18n.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import { type Offset, withItemMoved } from "../moved.ts";
import { MoveButtons } from "./move-buttons.tsx";

afterEach(cleanup);

/** A list where only the first item has the buttons. */
function Example({ name }: { name?: string }) {
  const [items, setItems] = useState(["moved", "second", "third"]);
  const index = items.indexOf("moved");
  return (
    <>
      <output>{items.join(" ")}</output>
      <MoveButtons
        name={name}
        canMove={(offset: Offset) => items[index + offset] !== undefined}
        onMove={(offset) => setItems(withItemMoved(items, index, offset))}
      />
    </>
  );
}
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

test("moves one place at a time and is disabled at either end", () => {
  render(<Example />);
  expect(button("Move earlier").disabled).toBe(true);

  fireEvent.click(button("Move later"));
  expect(screen.getByRole("status").textContent).toBe("second moved third");
  expect(button("Move earlier").disabled).toBe(false);

  fireEvent.click(button("Move later"));
  expect(screen.getByRole("status").textContent).toBe("second third moved");
  expect(button("Move later").disabled).toBe(true);
});

test("keeps the focus on the button used, until it is disabled and the other one takes it", () => {
  render(<Example />);

  fireEvent.click(button("Move later"));
  expect(document.activeElement).toBe(button("Move later"));
  fireEvent.click(button("Move later"));
  expect(document.activeElement).toBe(button("Move earlier"));

  fireEvent.click(button("Move earlier"));
  expect(document.activeElement).toBe(button("Move earlier"));
  fireEvent.click(button("Move earlier"));
  expect(document.activeElement).toBe(button("Move later"));
});

test("says what it moves when it stands in a list", () => {
  render(<Example name="Clock" />);
  expect(button("Move Clock earlier")).toBeTruthy();
  expect(button("Move Clock later")).toBeTruthy();
});
