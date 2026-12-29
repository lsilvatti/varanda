import "../i18n.ts";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { CodeList, type CodeRow } from "./code-list.tsx";

afterEach(cleanup);

const code = (key: number): CodeRow => ({ key, name: `CSS ${key + 1}`, content: "" });

test("says that the pieces load in order only when there is more than one", () => {
  const { rerender } = render(<CodeList language="css" codes={[code(0)]} onChange={() => {}} />);
  expect(screen.queryByText(/Loads in this order/)).toBeNull();

  rerender(<CodeList language="css" codes={[code(0), code(1)]} onChange={() => {}} />);
  expect(screen.getByText(/Loads in this order/)).toBeTruthy();
});
