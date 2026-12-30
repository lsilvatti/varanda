import "../i18n.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { builtInThemes } from "../theme/built-in-themes.ts";
import { ThemePreview } from "./theme-preview.tsx";

afterEach(cleanup);

const { look, palette } = builtInThemes.morning;

const drawing = (container: HTMLElement) =>
  container.querySelector<HTMLElement>('span[aria-hidden="true"]') as HTMLElement;
const all = (container: HTMLElement, selector: string) => [
  ...drawing(container).querySelectorAll<HTMLElement>(selector),
];
const showTiles = () => fireEvent.click(screen.getByRole("radio", { name: "Tiles" }));

test("draws each Header part on a Surface of its own", () => {
  const onSelect = vi.fn();
  const headerLook = { ...look, headerSurface: { opacityInPercent: 60 } };
  const { container } = render(
    <ThemePreview look={headerLook} palette={palette} detailed onSelect={onSelect} />,
  );

  const parts = all(container, '[data-surface="header"]');
  expect(parts.length).toBeGreaterThan(1);
  for (const part of parts) {
    expect(part.classList.contains("varanda-surface")).toBe(true);
    expect(part.style.getPropertyValue("--surface-color")).toContain("60%");
    // None stands inside another, so there is no bar behind them.
    expect(part.parentElement?.closest(".varanda-surface")).toBeNull();
  }
});

test("offers a second view with Tiles, an offline Service and a Group with a background", () => {
  const { container } = render(<ThemePreview look={look} palette={palette} detailed />);
  expect(screen.getByRole("group", { name: "Preview view" })).toBeTruthy();
  expect(screen.getByRole<HTMLInputElement>("radio", { name: "Banners" }).checked).toBe(true);
  expect(all(container, "[data-shown-as]")).toHaveLength(0);

  showTiles();

  expect(all(container, '[data-shown-as="tile"]').length).toBeGreaterThan(1);
  expect(all(container, '[data-status="offline"]')).toHaveLength(1);
  expect(drawing(container).textContent).toContain("Offline");
  expect(all(container, ".varanda-group-background.varanda-surface")).toHaveLength(1);
});

test("keeps every part selectable in the Tiles view", () => {
  const onSelect = vi.fn();
  const { container } = render(
    <ThemePreview look={look} palette={palette} detailed onSelect={onSelect} />,
  );
  showTiles();

  for (const surface of ["header", "group", "service", "server"]) {
    onSelect.mockClear();
    fireEvent.click(all(container, `[data-surface="${surface}"]`)[0] as HTMLElement);
    expect(onSelect.mock.calls).toEqual([[surface]]);
  }
});

test("leaves the small preview of a Theme card as it was, without views", () => {
  render(<ThemePreview look={look} palette={palette} />);
  expect(screen.queryByRole("radio")).toBeNull();
});
