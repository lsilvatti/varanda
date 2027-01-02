import "../i18n.ts";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Theme } from "@varanda/contract";
import { afterEach, expect, test, vi } from "vitest";
import { ApiError } from "../api.ts";
import type { Draft } from "./draft.ts";
import { ThemeFields } from "./theme-fields.tsx";

afterEach(cleanup);

const customTheme: Theme = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Cyberpunk",
  scheme: "dark",
  primaryColor: "#ff00aa",
  accentColor: "#ffee00",
  background: { kind: "color", color: "#120b1f" },
  blurInPixels: 0,
  headerSurface: {},
  groupSurface: {},
  serviceSurface: {},
  serverSurface: {},
};

const baseDraft: Draft = {
  name: "Varanda",
  language: null,
  logo: { id: null },
  favicon: { id: null },
  searchEngine: "google",
  integrationInterval: 30,
  checkInterval: "60",
  opensInNewTab: false,
  temperatureUnit: "celsius",
  sizeUnit: "automatic",
  statusShownAs: "text",
  hidesEditingButton: false,
  openNetworks: { listed: [], typed: "" },
  trustedProxies: { listed: [], typed: "" },
  customCss: [],
  customJavaScript: [],
  themeId: "morning",
  changesWithTime: false,
  changes: [
    { key: 0, startsAt: "06:00", themeId: "morning" },
    { key: 1, startsAt: "18:00", themeId: "night" },
  ],
};

function renderFields(overrides: Partial<Parameters<typeof ThemeFields>[0]> = {}) {
  const onChange = vi.fn();
  const onCreateTheme = vi.fn();
  const onEditTheme = vi.fn();
  const onDeleteTheme = vi.fn();
  const onDuplicateTheme = vi.fn();
  const onExportTheme = vi.fn();
  const onImportTheme = vi.fn();
  render(
    <ThemeFields
      draft={baseDraft}
      themes={[customTheme]}
      onChange={onChange}
      onCreateTheme={onCreateTheme}
      onEditTheme={onEditTheme}
      onDeleteTheme={onDeleteTheme}
      onDuplicateTheme={onDuplicateTheme}
      onExportTheme={onExportTheme}
      onImportTheme={onImportTheme}
      {...overrides}
    />,
  );
  return {
    onChange,
    onCreateTheme,
    onEditTheme,
    onDeleteTheme,
    onDuplicateTheme,
    onExportTheme,
    onImportTheme,
  };
}

test("shows built-in and custom Themes with a Create a Theme card, without Start from", () => {
  const { onCreateTheme } = renderFields();

  const group = screen.getByRole("group", { name: "Choose a theme" });
  expect(within(group).getByRole("radio", { name: "Morning" })).toBeTruthy();
  expect(within(group).getByRole("radio", { name: "Cyberpunk" })).toBeTruthy();
  expect(screen.queryByLabelText("Start from")).toBeNull();
  expect(screen.queryByText("Your Themes")).toBeNull();
  expect(
    screen.getByText("Themes you create, import, edit or delete here are saved immediately."),
  ).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Create a Theme" }));
  expect(onCreateTheme).toHaveBeenCalledTimes(1);
});

test("shows the Create a Theme card even when there are no custom Themes yet", () => {
  renderFields({ themes: [] });
  expect(screen.getByRole("button", { name: "Create a Theme" })).toBeTruthy();
});

test("edit and delete buttons on a custom Theme card do not select its radio", () => {
  const { onChange, onEditTheme, onDeleteTheme } = renderFields();

  fireEvent.click(screen.getByRole("button", { name: "Edit Cyberpunk" }));
  expect(onEditTheme).toHaveBeenCalledWith(customTheme.id);
  expect(onChange).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Delete Cyberpunk" }));
  expect(onDeleteTheme).toHaveBeenCalledWith(customTheme);
  expect(onChange).not.toHaveBeenCalled();
});

test("when time-of-day transitions are on, custom Themes stay manageable without radios", () => {
  const { onCreateTheme, onEditTheme, onDeleteTheme } = renderFields({
    draft: { ...baseDraft, changesWithTime: true },
  });

  expect(screen.queryByRole("radio")).toBeNull();
  expect(screen.getAllByLabelText("Starts at")).toHaveLength(2);
  expect(screen.getByText("Cyberpunk", { selector: "span" })).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Edit Cyberpunk" }));
  expect(onEditTheme).toHaveBeenCalledWith(customTheme.id);

  fireEvent.click(screen.getByRole("button", { name: "Delete Cyberpunk" }));
  expect(onDeleteTheme).toHaveBeenCalledWith(customTheme);

  fireEvent.click(screen.getByRole("button", { name: "Create a Theme" }));
  expect(onCreateTheme).toHaveBeenCalledTimes(1);
});

test("shows an error next to the custom Themes", () => {
  renderFields({ error: new ApiError("theme-in-use") });
  expect(screen.getByRole("alert").textContent).toMatch(/Theme is in use/);
});

test.each([false, true])(
  "built-in and own Themes can be duplicated (changes with time: %s)",
  (changesWithTime) => {
    const { onChange, onDuplicateTheme } = renderFields({
      draft: { ...baseDraft, changesWithTime },
    });

    fireEvent.click(screen.getByRole("button", { name: "Duplicate Night" }));
    expect(onDuplicateTheme).toHaveBeenLastCalledWith("night");
    fireEvent.click(screen.getByRole("button", { name: "Duplicate Cyberpunk" }));
    expect(onDuplicateTheme).toHaveBeenLastCalledWith(customTheme.id);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Edit Night" })).toBeNull();
  },
);

test.each([false, true])(
  "own Themes can be exported, and built-in ones cannot (changes with time: %s)",
  (changesWithTime) => {
    const { onChange, onExportTheme } = renderFields({ draft: { ...baseDraft, changesWithTime } });

    fireEvent.click(screen.getByRole("button", { name: "Export Cyberpunk" }));

    expect(onExportTheme).toHaveBeenCalledWith(customTheme);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Export Night" })).toBeNull();
  },
);
