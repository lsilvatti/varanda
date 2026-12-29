import "../i18n.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import en from "../locales/en.json" with { type: "json" };
import pt from "../locales/pt.json" with { type: "json" };
import { WidthSlider } from "./width-slider.tsx";

afterEach(cleanup);

test("connects the narrow-screen help line to the slider", () => {
  render(<WidthSlider columns={6} onChange={() => {}} />);

  const slider = screen.getByRole("slider", { name: "Width" });
  const helpId = slider.getAttribute("aria-describedby") ?? "";
  expect(helpId).toBeTruthy();
  expect(document.getElementById(helpId)?.textContent).toBe(en.group.widthHelp);
  expect(en.group.widthHelp).toMatch(/wide screens/i);
  expect(pt.group.widthHelp).toMatch(/telas largas/i);
});

test("shows the current width next to the label and marks the active fraction", () => {
  const { container } = render(<WidthSlider columns={8} onChange={() => {}} />);

  const value = container.querySelector(".varanda-width-value");
  expect(value?.textContent).toBe("Two thirds of the page");

  const active = container.querySelector(".varanda-width-marks [data-selected]");
  expect(active?.textContent).toBe("2/3");
});

test("reports the new column count when moved", () => {
  const onChange = vi.fn();
  render(<WidthSlider columns={6} onChange={onChange} />);

  fireEvent.change(screen.getByRole("slider", { name: "Width" }), { target: { value: "9" } });
  expect(onChange).toHaveBeenCalledWith(9);
});
