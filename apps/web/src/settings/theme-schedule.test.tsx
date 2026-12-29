import "../i18n.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import i18next from "i18next";
import { act, useState } from "react";
import { afterEach, expect, test } from "vitest";
import type { ChangeRow } from "./theme-changes.ts";
import { ThemeSchedule } from "./theme-schedule.tsx";

const options = [
  { id: "morning" as const, name: "Morning" },
  { id: "afternoon-light" as const, name: "Afternoon, light" },
  { id: "night" as const, name: "Night" },
];

const day: ChangeRow[] = [
  { key: 0, startsAt: "06:00", themeId: "morning" },
  { key: 1, startsAt: "12:00", themeId: "afternoon-light" },
  { key: 2, startsAt: "18:00", themeId: "night" },
];

function Schedule() {
  const [rows, setRows] = useState(day);
  return <ThemeSchedule rows={rows} options={options} themes={[]} onChange={setRows} />;
}

afterEach(cleanup);

// The space before AM and PM differs between versions of the language data.
const button = (name: RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const times = () =>
  screen.getAllByLabelText<HTMLInputElement>("Starts at").map(({ value }) => value);
const themes = () => screen.getAllByLabelText<HTMLSelectElement>("Theme").map(({ value }) => value);
const announcement = () => document.querySelector('[aria-live="polite"]')?.textContent;

test("a button moves a change to the time of the next place", () => {
  render(<Schedule />);
  expect(announcement()).toBe("");

  fireEvent.click(button(/^Move Morning \(6:00\sAM\) later$/));

  expect(themes()).toEqual(["afternoon-light", "morning", "night"]);
  expect(times()).toEqual(["06:00", "12:00", "18:00"]);
  expect(announcement()).toMatch(/^Morning \(12:00\sPM\) is now change 2\.$/);
  expect(document.activeElement).toBe(button(/^Move Morning \(12:00\sPM\) later$/));
});

test("uses left and right arrows for the horizontal schedule cards", () => {
  render(<Schedule />);

  const earlier = button(/^Move Afternoon, light .* earlier$/);
  const later = button(/^Move Afternoon, light .* later$/);
  expect(earlier.querySelector("path")?.getAttribute("d")).toBe("m14 6-6 6 6 6");
  expect(later.querySelector("path")?.getAttribute("d")).toBe("m10 6 6 6-6 6");
});

test("the first change cannot move earlier, nor the last one later", () => {
  render(<Schedule />);
  const isDisabled = (direction: string) =>
    screen
      .getAllByRole<HTMLButtonElement>("button", { name: new RegExp(`^Move .* ${direction}$`) })
      .map(({ disabled }) => disabled);

  expect(isDisabled("earlier")).toEqual([true, false, false]);
  expect(isDisabled("later")).toEqual([false, false, true]);
});

test("the focus stays on the change when its button has nowhere left to go", () => {
  render(<Schedule />);

  fireEvent.click(button(/^Move Afternoon, light .* earlier$/));
  expect(document.activeElement).toBe(button(/^Move Afternoon, light .* later$/));

  fireEvent.click(button(/^Move Morning .* later$/));
  expect(document.activeElement).toBe(button(/^Move Morning .* earlier$/));
});

test("the arrow keys move a change and announce it, but not past the end", () => {
  render(<Schedule />);

  fireEvent.keyDown(button(/^Move Night \(6:00\sPM\)$/), { key: "ArrowRight" });
  expect(themes()).toEqual(["morning", "afternoon-light", "night"]);
  expect(announcement()).toBe("");

  fireEvent.keyDown(button(/^Move Night \(6:00\sPM\)$/), { key: "ArrowLeft" });
  expect(themes()).toEqual(["morning", "night", "afternoon-light"]);
  expect(announcement()).toMatch(/^Night \(12:00\sPM\) is now change 2\.$/);
  expect(document.activeElement).toBe(button(/^Move Night \(12:00\sPM\)$/));
});

test("each change is a group with a name, and its handle has the help", () => {
  render(<Schedule />);

  const groups = screen.getAllByRole("group", { name: /^Change \d$/ });
  expect(groups).toHaveLength(3);
  const help = button(/^Move Night \(6:00\sPM\)$/).getAttribute("aria-describedby") ?? "";
  expect(document.getElementById(help)?.textContent).toMatch(/buttons/);
});

test("removes a change, down to the fewest a day can have", () => {
  render(<Schedule />);

  fireEvent.click(button(/^Remove Afternoon, light \(12:00\sPM\)$/));

  expect(themes()).toEqual(["morning", "night"]);
  expect(screen.queryByRole("button", { name: /^Remove/ })).toBeNull();
});

test("a change without a time yet goes by its Theme alone", () => {
  render(<Schedule />);

  const [first] = screen.getAllByLabelText("Starts at");
  if (first) fireEvent.change(first, { target: { value: "" } });

  expect(button(/^Move Morning$/)).toBeTruthy();
});

test("writes the time as the chosen language does", async () => {
  const { language } = i18next;
  await act(() => i18next.changeLanguage("pt"));
  try {
    render(<Schedule />);
    expect(button(/^Remover Night \(18:00\)$/)).toBeTruthy();
  } finally {
    await act(() => i18next.changeLanguage(language));
  }
});

test("both changes at the same time are invalid and described by the error", () => {
  render(<Schedule />);
  const [first, second, third] = screen.getAllByLabelText("Starts at");
  if (second) fireEvent.change(second, { target: { value: "06:00" } });

  const error = screen.getByRole("alert");
  expect(error.textContent).toMatch(/same time/);
  for (const input of [first, second]) {
    expect(input?.getAttribute("aria-invalid")).toBe("true");
    expect(input?.getAttribute("aria-describedby")).toBe(error.id);
  }
  expect(third?.getAttribute("aria-invalid")).toBeNull();
  expect(third?.getAttribute("aria-describedby")).toBeNull();
});

test("changes at the same time are invalid to the form", () => {
  render(<Schedule />);
  const [first, second] = screen.getAllByLabelText<HTMLInputElement>("Starts at");
  expect(first?.validity.valid).toBe(true);

  fireEvent.change(second as HTMLInputElement, { target: { value: "06:00" } });
  expect(first?.validationMessage).toMatch(/^Two changes start at the same time/);
  expect(second?.validity.valid).toBe(false);

  fireEvent.change(second as HTMLInputElement, { target: { value: "12:00" } });
  expect(first?.validity.valid).toBe(true);
});
