import "../i18n.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { inkOn, resolveSurface } from "../surface/surface.ts";
import { builtInThemes } from "../theme/built-in-themes.ts";
import { contrast, mix } from "../theme/color.ts";
import { createPalette } from "../theme/palette.ts";
import { CalculatedPalette, ThemePreview } from "./theme-preview.tsx";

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

test("gives the Server bar a meter color and track matching the Page, with 3:1 fill-to-track contrast", () => {
  const cases = [
    {
      ...look,
      primaryColor: "#0b6e66",
      accentColor: "#c0562b",
      serverSurface: { color: "primary" as const },
    },
    {
      ...builtInThemes.night.look,
      primaryColor: "#5fd0c2",
      accentColor: "#c0562b",
      serverSurface: { color: "primary" as const },
    },
  ];

  for (const primaryServer of cases) {
    cleanup();
    const current = createPalette(primaryServer);
    const { container } = render(<ThemePreview look={primaryServer} palette={current} detailed />);

    const card = screen.getByText("42%").closest<HTMLElement>(".varanda-surface") as HTMLElement;
    const meter = card.style.getPropertyValue("--surface-meter");
    expect(meter).not.toBe("");

    const { behind, ink } = inkOn(resolveSurface(primaryServer.serverSurface), current);
    const barTrack = mix(behind, ink, 0.24);
    expect(contrast(meter, behind)).toBeGreaterThanOrEqual(3);
    expect(contrast(meter, barTrack)).toBeGreaterThanOrEqual(3);

    const bar = all(container, ".h-full.w-2\\/5")[0] as HTMLElement;
    expect(bar.className).toContain("bg-[var(--surface-meter,var(--varanda-primary))]");
    expect(bar.parentElement?.classList.contains("varanda-meter")).toBe(true);
  }
});

test("leaves the small preview of a Theme card as it was, without views", () => {
  render(<ThemePreview look={look} palette={palette} />);
  expect(screen.queryByRole("radio")).toBeNull();
});

test("shows read-only chips for Panel, Field, Ink, Muted, Line and Control with their hex values", () => {
  render(<CalculatedPalette palette={palette} />);
  const region = screen.getByRole("region", { name: "Calculated palette" });

  for (const [label, hex] of [
    ["Panel", palette.panel],
    ["Field", palette.field],
    ["Ink", palette.ink],
    ["Muted", palette.muted],
    ["Line", palette.line],
    ["Control", palette.control],
  ] as const) {
    expect(region.textContent).toContain(label);
    expect(region.textContent).toContain(hex);
  }
  expect(region.querySelectorAll("input, button, select")).toHaveLength(0);
});

test("shows contrast ratios for the text pairs, labeled AA or Below AA", () => {
  const lowContrast = { ...palette, muted: palette.panel };
  render(<CalculatedPalette palette={lowContrast} />);
  const region = screen.getByRole("region", { name: "Calculated palette" });

  const inkRatio = `${contrast(lowContrast.ink, lowContrast.panel).toFixed(1)}:1`;
  expect(region.textContent).toContain("Ink on panel");
  expect(region.textContent).toContain(inkRatio);
  expect(region.textContent).toContain("AA");

  expect(region.textContent).toContain("Muted on panel");
  expect(region.textContent).toContain("1.0:1");
  expect(region.textContent).toContain("Below AA");
});
