import "../i18n.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type Appearance, defaultIdentity, maximumImageBytes } from "@varanda/contract";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ApiError } from "../api.ts";
import { builtInThemes } from "../theme/built-in-themes.ts";
import { createPalette } from "../theme/palette.ts";
import { ThemeForm } from "./theme-form.tsx";

// jsdom has no dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (value = "") {
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent(new Event("close"));
  };
  // Nor the forms that close them.
  document.addEventListener("submit", ({ target, submitter }) => {
    const form = target as HTMLFormElement;
    if (form.getAttribute("method") === "dialog") {
      form.closest("dialog")?.close((submitter as HTMLButtonElement).value);
    }
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderForm(props: Partial<Parameters<typeof ThemeForm>[0]> = {}) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeForm
        title="Create a Theme"
        request={() => new Promise(() => {})}
        onClose={() => {}}
        {...props}
      />
    </QueryClientProvider>,
  );
}

/** The written one of the two controls of a color. */
const colorText = (name: string, from: Pick<typeof screen, "getByRole"> = screen) =>
  from.getByRole<HTMLInputElement>("textbox", { name });
const openTab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
const choose = (group: string, name: string) =>
  fireEvent.click(within(screen.getByRole("group", { name: group })).getByRole("radio", { name }));

const targets = () => within(screen.getByRole("group", { name: "Part to style" }));
const target = (name: string) =>
  fireEvent.click(targets().getByRole("radio", { name: new RegExp(`^${name}`) }));
const fieldsOf = (name: string) => within(screen.getByRole("group", { name: `${name} look` }));

test("sorts its fields into the Palette, Background and Surfaces tabs", () => {
  renderForm();
  const panel = (name: string) => within(screen.getByRole("tabpanel", { name }));
  expect(screen.getAllByRole("tab").map(({ textContent }) => textContent)).toEqual([
    "Palette",
    "Background",
    "Surfaces",
  ]);
  expect(document.activeElement).toBe(screen.getByLabelText("Theme name"));
  expect(panel("Palette").getByLabelText("Theme name")).toBeTruthy();
  for (const label of ["Primary color", "Accent color"]) {
    expect(colorText(label, panel("Palette"))).toBeTruthy();
  }
  expect(panel("Palette").getByRole("group", { name: "Color mode" })).toBeTruthy();

  openTab("Background");
  expect(panel("Background").getByRole("group", { name: "Background" })).toBeTruthy();
  expect(colorText("Wall color", panel("Background"))).toBeTruthy();
  expect(panel("Background").getByLabelText(/^Background blur/)).toBeTruthy();

  openTab("Surfaces");
  expect(panel("Surfaces").getByRole("group", { name: "Part to style" })).toBeTruthy();
});

test("Save opens the tab of the field that keeps it from saving", () => {
  const request = vi.fn(() => new Promise<Appearance>(() => {}));
  renderForm({ request });
  const palette = () => screen.getByRole("tab", { name: "Palette" });
  const save = () => fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));

  for (const name of ["", "   "]) {
    fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: name } });
    openTab("Surfaces");
    save();
    expect(palette().getAttribute("aria-selected")).toBe("true");
  }

  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Sea" } });
  openTab("Background");
  choose("Background", "Image");
  openTab("Palette");
  save();
  expect(screen.getByRole("tab", { name: "Background" }).getAttribute("aria-selected")).toBe(
    "true",
  );
  expect(request).not.toHaveBeenCalled();
});

test("a name of only spaces is flagged and cannot be saved", async () => {
  const request = vi.fn(() => new Promise<Appearance>(() => {}));
  renderForm({ request });
  const name = screen.getByLabelText("Theme name");
  const save = screen.getByRole("button", { name: "Save Theme" });
  expect(name.getAttribute("aria-invalid")).toBeNull();

  fireEvent.change(name, { target: { value: "   " } });
  expect(name.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByRole("alert").textContent).toBe("Write more than spaces.");
  fireEvent.click(save);
  expect(request).not.toHaveBeenCalled();

  fireEvent.change(name, { target: { value: " Ocean " } });
  expect(name.getAttribute("aria-invalid")).toBeNull();
  fireEvent.click(save);
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
});

test("the blur slider shows its value in pixels", () => {
  renderForm();
  expect(screen.getByLabelText("Background blur: 0 px")).toBeTruthy();
});

test("keeps Cancel and Save Theme in the dialog footer and submits from there", async () => {
  const appearance = {
    themes: [],
    themeId: "morning",
    changesWithTime: false,
    changes: [],
  } as unknown as Appearance;
  const request = vi.fn().mockResolvedValue(appearance);
  const onClose = vi.fn();

  renderForm({ request, onClose });

  const dialog = screen.getByRole("dialog", { name: "Create a Theme" });
  const footer = dialog.querySelector<HTMLElement>(".varanda-dialog-footer");
  if (!footer) throw new Error("Expected dialog footer");
  expect(within(footer).getByRole("button", { name: "Cancel" })).toBeTruthy();
  const save = within(footer).getByRole("button", { name: "Save Theme" });

  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Ocean" } });
  fireEvent.click(save);

  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  expect(request.mock.calls[0]?.[0]).toMatchObject({ name: "Ocean" });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("shows a decorative desktop preview with heading, muted text and sample buttons", () => {
  renderForm();

  const dialog = screen.getByRole("dialog", { name: "Create a Theme" });
  const preview = dialog.querySelector<HTMLElement>('span[aria-hidden="true"]');
  expect(preview).not.toBeNull();
  expect(preview?.textContent).toContain("Media");
  expect(preview?.textContent).toContain("Online, 12 ms");
  expect(preview?.textContent).toContain("Edit");
  expect(preview?.textContent).toContain("Open");
  // Decorative sample buttons must never enter the keyboard tab order.
  expect(preview?.querySelectorAll("button, a, input")).toHaveLength(0);
});

test("customizes cobogó wall and opening colors and can reset openings to Theme defaults", async () => {
  const request = vi.fn().mockResolvedValue({ themes: [] } as unknown as Appearance);
  renderForm({ request });

  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Beach" } });
  openTab("Background");
  fireEvent.change(colorText("Wall color"), { target: { value: "#223344" } });
  fireEvent.change(colorText("Top"), { target: { value: "#11aaee" } });
  fireEvent.change(colorText("Middle"), { target: { value: "#22ccbb" } });
  fireEvent.change(colorText("Bottom"), { target: { value: "#ddbb88" } });

  const reset = screen.getByRole("button", { name: "Match the Theme colors" });
  expect(reset).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  expect(request.mock.calls[0]?.[0]).toMatchObject({
    name: "Beach",
    background: {
      kind: "cobogo",
      color: "#223344",
      openingColors: ["#11aaee", "#22ccbb", "#ddbb88"],
    },
  });

  fireEvent.click(reset);
  expect(screen.queryByRole("button", { name: "Match the Theme colors" })).toBeNull();
});

test("builds the wall of the chosen cobogó pattern, and shows it on the symbol", async () => {
  const request = vi.fn().mockResolvedValue({ themes: [] } as unknown as Appearance);
  renderForm({ request });
  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Porch" } });
  openTab("Background");
  expect(screen.getByLabelText<HTMLInputElement>("Flower").checked).toBe(true);

  choose("Pattern", "Arabela");
  // The pattern stays when the colors of the openings go back to those of the Theme.
  fireEvent.change(colorText("Top"), { target: { value: "#11aaee" } });
  fireEvent.click(screen.getByRole("button", { name: "Match the Theme colors" }));

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  expect(request.mock.calls[0]?.[0].background).toMatchObject({
    kind: "cobogo",
    pattern: "arabela",
  });
});

test("a chosen pattern leaves an unchanged wall following the color mode", () => {
  renderForm();
  openTab("Background");
  choose("Pattern", "Woven");
  openTab("Palette");
  choose("Color mode", "Dark");
  openTab("Background");

  expect(colorText("Wall color").value).toBe("#111c33");
  expect(screen.getByLabelText<HTMLInputElement>("Woven").checked).toBe(true);
});

test("configures linear and radial gradients with two to four colors", async () => {
  const request = vi.fn().mockResolvedValue({ themes: [] } as unknown as Appearance);
  renderForm({ request });

  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Sunset" } });
  openTab("Background");
  choose("Background", "Gradient");

  expect(screen.getByLabelText("Angle: 135°")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Angle: 135°"), { target: { value: "90" } });
  fireEvent.change(colorText("Color 1"), { target: { value: "#ff6600" } });
  fireEvent.change(colorText("Color 2"), { target: { value: "#6600ff" } });

  fireEvent.click(screen.getByRole("button", { name: "Add color" }));
  fireEvent.change(colorText("Color 3"), { target: { value: "#00ccff" } });
  fireEvent.click(screen.getByRole("button", { name: "Add color" }));
  expect(screen.queryByRole("button", { name: "Add color" })).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Remove color 4" }));
  expect(screen.getByRole("button", { name: "Add color" })).toBeTruthy();

  fireEvent.click(screen.getByRole("radio", { name: "Radial" }));
  expect(screen.queryByLabelText(/^Angle:/)).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  expect(request.mock.calls[0]?.[0]).toMatchObject({
    name: "Sunset",
    background: {
      kind: "gradient",
      style: "radial",
      angleInDegrees: 90,
      colors: ["#ff6600", "#6600ff", "#00ccff"],
    },
  });
});

test("lets image backgrounds choose fill mode and backdrop color when contained or centered", async () => {
  const request = vi.fn().mockResolvedValue({ themes: [] } as unknown as Appearance);
  renderForm({
    request,
    initialLook: {
      scheme: "dark",
      primaryColor: "#00aaff",
      accentColor: "#ffee00",
      background: {
        kind: "image",
        url: "/api/images/3f2b8c1e-5d4a-4f6b-8a7c-000000000014",
        fill: "cover",
      },
      blurInPixels: 0,
      headerSurface: {},
      groupSurface: {},
      serviceSurface: {},
      serverSurface: {},
    },
  });

  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Poster" } });
  openTab("Background");
  expect(screen.queryByLabelText("Background color")).toBeNull();

  fireEvent.change(screen.getByLabelText("Image fill"), { target: { value: "contain" } });
  fireEvent.change(colorText("Background color"), { target: { value: "#101010" } });

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  expect(request.mock.calls[0]?.[0]).toMatchObject({
    name: "Poster",
    background: {
      kind: "image",
      imageId: "3f2b8c1e-5d4a-4f6b-8a7c-000000000014",
      fill: "contain",
      color: "#101010",
    },
  });
});

test("dims an image background with a color and an opacity, only once asked to", async () => {
  const request = vi.fn().mockResolvedValue({ themes: [] } as unknown as Appearance);
  const { container } = renderForm({
    request,
    name: "Poster",
    initialLook: {
      ...builtInThemes.morning.look,
      background: { kind: "image", url: "/api/images/a", fill: "cover" },
    },
  });
  const wallpaper = () =>
    container
      .querySelector<HTMLElement>('span[aria-hidden="true"][style]')
      ?.style.getPropertyValue("--varanda-wallpaper");
  const save = async (times: number) => {
    fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(times));
    return request.mock.calls[times - 1]?.[0].background;
  };
  const image = { kind: "image", imageId: "a", fill: "cover" };
  openTab("Background");
  const dims = screen.getByRole<HTMLInputElement>("checkbox", { name: "Dim the image" });
  expect(dims.checked).toBe(false);
  expect(screen.queryByLabelText(/^Overlay opacity/)).toBeNull();
  expect(await save(1)).toEqual(image);

  fireEvent.click(dims);
  expect(wallpaper()).toContain("rgb(0 0 0 / 40%)");
  const opacity = screen.getByLabelText<HTMLInputElement>("Overlay opacity: 40%");
  expect([opacity.min, opacity.max]).toEqual(["0", "80"]);
  fireEvent.change(opacity, { target: { value: "65" } });
  fireEvent.change(colorText("Overlay color"), { target: { value: "#102030" } });
  expect(wallpaper()).toContain("rgb(16 32 48 / 65%)");
  expect(await save(2)).toEqual({
    ...image,
    overlay: { color: "#102030", opacityInPercent: 65 },
  });

  fireEvent.click(dims);
  expect(wallpaper()).not.toContain("linear-gradient");
  expect(await save(3)).toEqual(image);
});

test("uses a translated image picker and keeps a new image background required", () => {
  const createObjectURL = vi.fn(() => "blob:wallpaper");
  const revokeObjectURL = vi.fn();
  const previousCreate = URL.createObjectURL;
  const previousRevoke = URL.revokeObjectURL;
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;

  try {
    const request = vi.fn().mockResolvedValue({ themes: [] } as unknown as Appearance);
    renderForm({ request });

    fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Sea" } });
    openTab("Background");
    choose("Background", "Image");

    const input = screen.getByLabelText<HTMLInputElement>("Image file");
    expect(screen.getByRole("button", { name: "Choose image" })).toBeTruthy();
    expect(input.required).toBe(true);
    expect(input.validity.valueMissing).toBe(true);

    const file = new File(["x"], "ocean-wallpaper.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [file] } });

    expect(screen.getByRole("button", { name: "Replace image" })).toBeTruthy();
    expect(screen.getByText("ocean-wallpaper.png")).toBeTruthy();
    expect(input.required).toBe(false);
  } finally {
    URL.createObjectURL = previousCreate;
    URL.revokeObjectURL = previousRevoke;
  }
});

test("Save asks for an image when the background has none, and focuses the button that picks one", () => {
  const request = vi.fn(() => new Promise<Appearance>(() => {}));
  renderForm({ request });
  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Sea" } });
  openTab("Background");
  choose("Background", "Image");
  openTab("Palette");

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));

  expect(request).not.toHaveBeenCalled();
  expect(screen.getByRole("tab", { name: "Background" }).getAttribute("aria-selected")).toBe(
    "true",
  );
  expect(screen.getByText("Choose an image for this background.")).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Choose image" }));
});

test("Remove image clears the stored image, shows a placeholder, and saving asks for one again", () => {
  const request = vi.fn(() => new Promise<Appearance>(() => {}));
  renderForm({
    request,
    initialLook: {
      ...builtInThemes.morning.look,
      background: { kind: "image", url: "/api/images/a", fill: "cover" },
    },
  });
  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Sea" } });
  openTab("Background");

  fireEvent.click(screen.getByRole("button", { name: "Remove image" }));

  expect(screen.getByRole("button", { name: "Choose image" })).toBeTruthy();
  expect(screen.getByText("Choose an image to see it here.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));
  expect(request).not.toHaveBeenCalled();
  expect(screen.getByText("Choose an image for this background.")).toBeTruthy();
});

test("explains the selected image fill mode in a short help line", () => {
  renderForm({
    initialLook: {
      ...builtInThemes.morning.look,
      background: { kind: "image", url: "/api/images/a", fill: "cover" },
    },
  });
  openTab("Background");
  expect(screen.getByText("Fills the whole area and crops what does not fit.")).toBeTruthy();

  fireEvent.change(screen.getByLabelText("Image fill"), { target: { value: "contain" } });

  expect(
    screen.getByText("Shows the whole image. Empty space takes the backdrop color."),
  ).toBeTruthy();
  expect(screen.queryByText("Fills the whole area and crops what does not fit.")).toBeNull();
});

test("rejects an image over 10 MB on selection without loading it", () => {
  const createObjectURL = vi.fn(() => "blob:picked");
  const revokeObjectURL = vi.fn();
  const previousCreate = URL.createObjectURL;
  const previousRevoke = URL.revokeObjectURL;
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;

  try {
    renderForm();
    openTab("Background");
    choose("Background", "Image");
    const input = screen.getByLabelText<HTMLInputElement>("Image file");

    const huge = new File(["x"], "huge.png", { type: "image/png" });
    Object.defineProperty(huge, "size", { value: maximumImageBytes + 1 });
    fireEvent.change(input, { target: { files: [huge] } });

    expect(createObjectURL).not.toHaveBeenCalled();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toMatch(/10 MB/);

    const text = new File(["hi"], "notes.txt", { type: "text/plain" });
    fireEvent.change(input, { target: { files: [text] } });
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(input.getAttribute("aria-invalid")).toBe("true");

    const valid = new File(["x"], "small.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [valid] } });

    expect(createObjectURL).toHaveBeenCalledWith(valid);
    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  } finally {
    URL.createObjectURL = previousCreate;
    URL.revokeObjectURL = previousRevoke;
  }
});

test("customizes Header, Groups, Services and Servers independently, including glow and border style", async () => {
  const request = vi.fn().mockResolvedValue({ themes: [] } as unknown as Appearance);
  renderForm({ request });

  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Neon" } });
  openTab("Surfaces");

  target("Header");
  fireEvent.change(fieldsOf("Header").getByLabelText("Shadow"), { target: { value: "medium" } });
  target("Groups");
  fireEvent.change(fieldsOf("Groups").getByLabelText(/^Opacity:/), { target: { value: "65" } });
  target("Services");
  const services = fieldsOf("Services");
  fireEvent.change(services.getByLabelText(/^Border:/), { target: { value: "2" } });
  fireEvent.click(services.getByRole("radio", { name: "Dashed" }));
  fireEvent.change(services.getByLabelText(/^Border opacity:/), { target: { value: "80" } });
  fireEvent.change(services.getByLabelText("Shadow"), { target: { value: "glow" } });
  const shadowColor = services.getByRole("group", { name: "Shadow color" });
  expect(
    within(shadowColor).getByRole<HTMLInputElement>("radio", { name: "Primary" }).checked,
  ).toBe(true);
  target("Servers");
  fireEvent.change(fieldsOf("Servers").getByLabelText("Shadow"), { target: { value: "soft" } });

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  expect(request.mock.calls[0]?.[0]).toMatchObject({
    name: "Neon",
    headerSurface: { shadow: "medium" },
    groupSurface: { opacityInPercent: 65 },
    serviceSurface: {
      borderInPixels: 2,
      borderStyle: "dashed",
      borderOpacityInPercent: 80,
      shadow: "glow",
      shadowColor: "primary",
    },
    serverSurface: { shadow: "soft" },
  });
});

test("shows the fields of one Surface at a time", () => {
  renderForm();
  openTab("Surfaces");
  const shown = () =>
    screen.getAllByRole("group", { name: / look$/ }).map((group) => group.ariaLabel);
  expect(shown()).toEqual(["Header look"]);

  for (const name of ["Groups", "Services", "Servers", "Header"]) {
    target(name);
    expect(shown()).toEqual([`${name} look`]);
  }
});

test("names the changed Surfaces, and one going back to the default leaves the others", async () => {
  const request = vi.fn(() => new Promise<Appearance>(() => {}));
  const { look } = builtInThemes.morning;
  renderForm({
    request,
    name: "Ocean",
    initialLook: { ...look, serviceSurface: { shadow: "soft" } },
  });
  openTab("Surfaces");
  const names = () =>
    targets()
      .getAllByRole("radio")
      .map((radio) => radio.closest("label")?.textContent);
  expect(names()).toEqual(["Header", "Groups", "Services (changed)", "Servers"]);

  target("Groups");
  fireEvent.change(fieldsOf("Groups").getByLabelText(/^Opacity:/), { target: { value: "65" } });
  expect(targets().getByRole("radio", { name: "Groups (changed)" })).toBeTruthy();

  target("Services");
  fireEvent.click(fieldsOf("Services").getByRole("button", { name: "Back to the default" }));
  expect(names()).toEqual(["Header", "Groups (changed)", "Services", "Servers"]);

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  expect(request).toHaveBeenCalledWith(
    expect.objectContaining({
      headerSurface: {},
      groupSurface: { opacityInPercent: 65 },
      serviceSurface: {},
      serverSurface: {},
    }),
  );
});

test("a click on a part of the preview opens the Surfaces tab on it and marks the part", () => {
  const { container } = renderForm();
  const marked = () =>
    [...container.querySelectorAll<HTMLElement>("[data-surface][data-selected]")].map(
      ({ dataset }) => dataset.surface,
    );
  // The heading stands for the Group, and the big drawing of a Service has the button Open.
  for (const [text, name, surface] of [
    ["Server", "Servers", "server"],
    ["Varanda", "Header", "header"],
    ["Media", "Groups", "group"],
    ["Open", "Services", "service"],
  ] as const) {
    openTab("Palette");
    expect(marked()).toEqual([]);

    const preview = container.querySelector<HTMLElement>('span[aria-hidden="true"]');
    fireEvent.click(within(preview as HTMLElement).getByText(text));
    expect(screen.getByRole("tabpanel", { name: "Surfaces" })).toBeTruthy();
    expect(fieldsOf(name)).toBeTruthy();
    expect(new Set(marked())).toEqual(new Set([surface]));
    // Where the keyboard goes on from, and what scrolls into sight.
    expect(document.activeElement).toBe(targets().getByRole("radio", { name }));
  }

  target("Servers");
  expect(marked()).toEqual(["server"]);
});

test("lets phones open the full preview and close it by button, Escape, or choosing a part", () => {
  const onClose = vi.fn();
  const { container } = renderForm({ onClose });
  const bar = () => container.querySelector<HTMLElement>(".varanda-preview-bar");
  const toggle = () => screen.getByRole("button", { name: /preview/i });

  expect(toggle().getAttribute("aria-expanded")).toBe("false");
  expect(bar()?.hasAttribute("data-expanded")).toBe(false);

  // Open the full preview.
  fireEvent.click(toggle());
  expect(toggle().textContent).toBe("Hide preview");
  expect(toggle().getAttribute("aria-expanded")).toBe("true");
  expect(bar()?.hasAttribute("data-expanded")).toBe(true);

  // Close it with the button.
  fireEvent.click(toggle());
  expect(toggle().textContent).toBe("Preview");
  expect(toggle().getAttribute("aria-expanded")).toBe("false");
  expect(bar()?.hasAttribute("data-expanded")).toBe(false);

  // Escape closes the expanded preview instead of closing the dialog.
  fireEvent.click(toggle());
  expect(bar()?.hasAttribute("data-expanded")).toBe(true);
  fireEvent.keyDown(toggle(), { key: "Escape" });
  expect(bar()?.hasAttribute("data-expanded")).toBe(false);
  expect(onClose).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(toggle());

  // Choosing a part in the expanded preview closes it so the Surface fields are in sight.
  fireEvent.click(toggle());
  const preview = container.querySelector<HTMLElement>('span[aria-hidden="true"]');
  fireEvent.click(within(preview as HTMLElement).getByText("Server"));
  expect(bar()?.hasAttribute("data-expanded")).toBe(false);
  expect(fieldsOf("Servers")).toBeTruthy();
});

const question = () => screen.queryByRole("dialog", { name: "Discard the changes to this Theme?" });
const pressCancel = () => fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
const pressEscape = () => fireEvent.keyDown(screen.getByLabelText("Theme name"), { key: "Escape" });

test("closes at once when nothing was changed", () => {
  for (const leave of [pressCancel, pressEscape]) {
    const onClose = vi.fn();
    renderForm({ onClose });
    leave();
    expect(question()).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
    cleanup();
  }
});

test.each([
  ["Cancel", pressCancel],
  ["Escape", pressEscape],
])("asks before %s discards a changed name, and keeps it when told to", (_, leave) => {
  const onClose = vi.fn();
  renderForm({ onClose });
  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Ocean" } });

  leave();
  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));

  expect(question()).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByLabelText<HTMLInputElement>("Theme name").value).toBe("Ocean");

  leave();
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("Escape on the question keeps editing", () => {
  renderForm();
  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Ocean" } });
  pressCancel();

  fireEvent.keyDown(screen.getByRole("button", { name: "Keep editing" }), { key: "Escape" });

  expect(question()).toBeNull();
  expect(screen.getByRole("dialog", { name: "Create a Theme" })).toBeTruthy();
});

test("asks about a changed look, but not once it is changed back", () => {
  renderForm();
  choose("Color mode", "Dark");
  pressEscape();
  expect(question()).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));

  choose("Color mode", "Light");
  pressEscape();
  expect(question()).toBeNull();
});

test("asks about a chosen image file", () => {
  URL.createObjectURL = () => "blob:picked";
  URL.revokeObjectURL = () => {};
  renderForm({
    initialLook: {
      ...builtInThemes.morning.look,
      background: { kind: "image", url: "/api/images/a", fill: "cover" },
    },
  });

  fireEvent.change(screen.getByLabelText("Image file"), {
    target: { files: [new File(["x"], "sea.png", { type: "image/png" })] },
  });
  pressCancel();

  expect(question()).toBeTruthy();
});

test("leaves the Theme open when only the file picker is cancelled", () => {
  const onClose = vi.fn();
  renderForm({ onClose });
  openTab("Background");
  choose("Background", "Image");

  fireEvent(screen.getByLabelText("Image file"), new Event("cancel", { bubbles: true }));

  expect(question()).toBeNull();
  expect(onClose).not.toHaveBeenCalled();
});

test("tells whether there are changes that leaving the screen would lose", () => {
  const onChangedChange = vi.fn();
  const { unmount } = renderForm({ onChangedChange });
  expect(onChangedChange).toHaveBeenLastCalledWith(false);

  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Ocean" } });
  expect(onChangedChange).toHaveBeenLastCalledWith(true);

  unmount();
  expect(onChangedChange).toHaveBeenLastCalledWith(false);
});

const radius = (name: string) =>
  fieldsOf(name).getByLabelText<HTMLInputElement>(/^Rounded corners:/).value;
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const copyFrom = (name: string) => {
  press("Copy from…");
  fireEvent.click(
    within(screen.getByRole("group", { name: "Copy from" })).getByRole("button", { name }),
  );
};
const surfacesPanel = () => within(screen.getByRole("tabpanel", { name: "Surfaces" }));
/** The one offered where a Surface was replaced, not the one at the top of the dialog. */
const undoButton = () => surfacesPanel().queryByRole("button", { name: "Undo" });
const savedLook = async (request: ReturnType<typeof vi.fn>) => {
  press("Save Theme");
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  return request.mock.calls[0]?.[0];
};

function renderSurfaces(surfaces: Partial<(typeof builtInThemes)["morning"]["look"]>) {
  const request = vi.fn(() => new Promise<Appearance>(() => {}));
  renderForm({
    request,
    name: "Ocean",
    initialLook: { ...builtInThemes.morning.look, ...surfaces },
  });
  openTab("Surfaces");
  return request;
}

test("applies the shown Surface to all, leaving each its usual corners", async () => {
  const request = renderSurfaces({});
  target("Groups");
  fireEvent.change(fieldsOf("Groups").getByLabelText(/^Opacity:/), { target: { value: "65" } });
  press("Apply to all Surfaces");
  // Nothing that had a choice of its own was replaced.
  expect(undoButton()).toBeNull();

  target("Header");
  expect(radius("Header")).toBe("16");
  target("Services");
  expect(radius("Services")).toBe("20");

  const changed = { opacityInPercent: 65 };
  expect(await savedLook(request)).toMatchObject({
    headerSurface: changed,
    groupSurface: changed,
    serviceSurface: changed,
    serverSurface: changed,
  });
});

test("carries chosen corners over to the Header", () => {
  renderSurfaces({ groupSurface: { radiusInPixels: 4 } });
  copyFrom("Groups");
  expect(radius("Header")).toBe("4");
});

test("copies one of the other three Surfaces onto the shown one", async () => {
  const request = renderSurfaces({ serverSurface: { shadow: "soft" } });
  target("Services");
  press("Copy from…");
  const sources = within(screen.getByRole("group", { name: "Copy from" })).getAllByRole("button");
  expect(sources.map(({ textContent }) => textContent)).toEqual(["Header", "Groups", "Servers"]);
  fireEvent.click(sources[2] as HTMLElement);

  expect(screen.queryByRole("group", { name: "Copy from" })).toBeNull();
  expect(undoButton()).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Copy from…" }));
  expect(await savedLook(request)).toMatchObject({
    serviceSurface: { shadow: "soft" },
    serverSurface: { shadow: "soft" },
  });
});

test.each([
  ["copying", () => copyFrom("Servers")],
  ["applying to all", () => press("Apply to all Surfaces")],
  ["going back to the default", () => press("Back to the default")],
])("takes back %s over a changed Surface with one Undo", async (_, overwrite) => {
  const surfaces = {
    headerSurface: { shadow: "medium" as const },
    groupSurface: { opacityInPercent: 65 },
    serviceSurface: {},
    serverSurface: { shadow: "soft" as const },
  };
  const request = renderSurfaces(surfaces);
  overwrite();
  expect(document.activeElement).toBe(undoButton());

  fireEvent.click(undoButton() as HTMLElement);
  expect(undoButton()).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Copy from…" }));
  expect(await savedLook(request)).toMatchObject(surfaces);
});

test("offers Undo only until the next change", () => {
  renderSurfaces({ headerSurface: { shadow: "medium" } });
  press("Back to the default");
  expect(undoButton()).toBeTruthy();
  fireEvent.change(fieldsOf("Header").getByLabelText("Shadow"), { target: { value: "soft" } });
  expect(undoButton()).toBeNull();
});

test("groups the fields of a Surface and shows blur only below full opacity", () => {
  renderSurfaces({});
  const header = fieldsOf("Header");
  const group = (name: string) => within(header.getByRole("group", { name }));
  expect(group("Fill").getByLabelText(/^Opacity:/)).toBeTruthy();
  expect(group("Border").getByLabelText(/^Border:/)).toBeTruthy();
  expect(group("Corners and shadow").getByLabelText(/^Rounded corners:/)).toBeTruthy();
  expect(group("Corners and shadow").getByLabelText("Shadow")).toBeTruthy();

  expect(header.queryByLabelText(/^Blur behind:/)).toBeNull();
  fireEvent.change(header.getByLabelText(/^Opacity:/), { target: { value: "95" } });
  expect(group("Fill").getByLabelText(/^Blur behind:/)).toBeTruthy();
});

test("offers the colors of the Theme to every color, the Surfaces included", async () => {
  const request = vi.fn(() => new Promise<Appearance>(() => {}));
  const { look, palette } = builtInThemes.morning;
  renderForm({ request, name: "Ocean" });
  const swatch = (field: string, name: string) =>
    within(screen.getByRole("group", { name: `${field}: Theme colors` })).getByRole("button", {
      name,
    });

  const offered = within(
    screen.getByRole("group", { name: "Primary color: Theme colors" }),
  ).getAllByRole("button");
  expect(offered.map((button) => button.ariaLabel)).toEqual([
    "Primary",
    "Accent",
    "Background",
    "Panel",
  ]);
  fireEvent.click(swatch("Primary color", "Accent"));
  expect(colorText("Primary color").value).toBe(look.accentColor);

  openTab("Surfaces");
  fireEvent.click(fieldsOf("Header").getByRole("radio", { name: "Other" }));
  fireEvent.click(swatch("Chosen color", "Background"));
  fireEvent.change(fieldsOf("Header").getByLabelText(/^Border:/), { target: { value: "2" } });
  const borderColor = fieldsOf("Header").getByRole("group", { name: "Border color" });
  fireEvent.click(within(borderColor).getByRole("radio", { name: "Other" }));
  fireEvent.change(colorText("Chosen border color"), { target: { value: "abcdef" } });
  fireEvent.change(fieldsOf("Header").getByLabelText("Shadow"), { target: { value: "soft" } });
  const shadowColor = fieldsOf("Header").getByRole("group", { name: "Shadow color" });
  fireEvent.click(within(shadowColor).getByRole("radio", { name: "Other" }));
  fireEvent.change(colorText("Chosen shadow color"), { target: { value: "#FEDCBA" } });

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  expect(request).toHaveBeenCalledWith(
    expect.objectContaining({
      primaryColor: look.accentColor,
      headerSurface: expect.objectContaining({
        color: palette.background,
        borderColor: "#abcdef",
        shadowColor: "#fedcba",
      }),
    }),
  );
});

const sources = [
  { id: "morning", name: "Morning", look: builtInThemes.morning.look },
  { id: "night", name: "Night", look: builtInThemes.night.look },
];
const startFrom = (id: string) =>
  fireEvent.change(screen.getByLabelText("Start from"), { target: { value: id } });
const wallColor = () => {
  openTab("Background");
  const { value } = colorText("Wall color");
  openTab("Palette");
  return value;
};

test("a new Theme can start from another one, keeping the name", () => {
  renderForm({ sources, initialSourceId: "morning" });
  const name = screen.getByLabelText<HTMLInputElement>("Theme name");
  fireEvent.change(name, { target: { value: "Mine" } });

  startFrom("night");

  expect(screen.queryByRole("dialog", { name: /Discard/ })).toBeNull();
  expect(name.value).toBe("Mine");
  expect(colorText("Primary color").value).toBe(builtInThemes.night.look.primaryColor);
  expect(wallColor()).toBe("#111c33");
});

test("choosing another source after changes asks first", () => {
  renderForm({ sources, initialSourceId: "morning" });
  const source = screen.getByLabelText<HTMLSelectElement>("Start from");
  fireEvent.change(colorText("Primary color"), { target: { value: "#123456" } });

  startFrom("night");
  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(source.value).toBe("morning");
  expect(colorText("Primary color").value).toBe("#123456");

  startFrom("night");
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(source.value).toBe("night");
  expect(colorText("Primary color").value).toBe(builtInThemes.night.look.primaryColor);
});

test("a Theme being edited has no Start from", () => {
  renderForm({ name: "Sea" });
  expect(screen.queryByLabelText("Start from")).toBeNull();
});

test("the untouched default background follows Light and Dark", () => {
  renderForm();
  choose("Color mode", "Dark");
  expect(wallColor()).toBe("#111c33");
  choose("Color mode", "Light");
  expect(wallColor()).toBe("#efdfbf");
});

test("a changed background stays when switching Light and Dark", () => {
  renderForm();
  openTab("Background");
  fireEvent.change(colorText("Wall color"), { target: { value: "#223344" } });
  openTab("Palette");
  choose("Color mode", "Dark");
  expect(wallColor()).toBe("#223344");
});

test("going back to the cobogó wall gives the default of the chosen mode", () => {
  renderForm();
  openTab("Background");
  choose("Background", "Plain color");
  openTab("Palette");
  choose("Color mode", "Dark");
  openTab("Background");
  choose("Background", "Cobogó wall");
  expect(colorText("Wall color").value).toBe("#111c33");
});

const tool = (name: "Undo" | "Redo") =>
  within(
    screen
      .getByRole("dialog", { name: "Create a Theme" })
      .querySelector(".varanda-dialog-heading") as HTMLElement,
  ).getByRole<HTMLButtonElement>("button", { name });
const undo = () => fireEvent.click(tool("Undo"));
const redo = () => fireEvent.click(tool("Redo"));
const themeName = () => screen.getByLabelText<HTMLInputElement>("Theme name");
const type = (field: HTMLElement, ...values: string[]) => {
  for (const value of values) fireEvent.change(field, { target: { value } });
};

test("undoes and redoes one field at a time, back to a Theme without changes", () => {
  const onClose = vi.fn();
  const onChangedChange = vi.fn();
  renderForm({ onClose, onChangedChange });
  expect(tool("Undo").disabled).toBe(true);
  expect(tool("Redo").disabled).toBe(true);

  type(themeName(), "S", "Se", "Sea");
  fireEvent.blur(themeName());
  type(colorText("Primary color"), "#123456");

  undo();
  expect(colorText("Primary color").value).toBe(builtInThemes.morning.look.primaryColor);
  expect(themeName().value).toBe("Sea");
  undo();
  expect(themeName().value).toBe("");
  expect(tool("Undo").disabled).toBe(true);
  expect(onChangedChange).toHaveBeenLastCalledWith(false);

  redo();
  redo();
  expect(themeName().value).toBe("Sea");
  expect(colorText("Primary color").value).toBe("#123456");
  expect(tool("Redo").disabled).toBe(true);

  undo();
  undo();
  pressCancel();
  expect(question()).toBeNull();
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("one pull at a slider is one step, and the next pull another", () => {
  renderForm();
  openTab("Background");
  const blur = () => screen.getByLabelText<HTMLInputElement>(/^Background blur/);
  type(blur(), "3", "7", "10");
  fireEvent.pointerUp(blur());
  type(blur(), "15", "20");
  fireEvent.pointerUp(blur());

  undo();
  expect(blur().value).toBe("10");
  undo();
  expect(blur().value).toBe("0");

  // Browsers change the slider first, and only then take the focus from the field before it.
  type(blur(), "3");
  fireEvent.blur(themeName(), { relatedTarget: blur() });
  type(blur(), "10");
  undo();
  expect(blur().value).toBe("0");
});

test("the shortcuts undo and redo, and say so, but not behind a question", () => {
  renderForm();
  const announced = () =>
    screen
      .getAllByRole("status")
      .map(({ textContent }) => textContent)
      .join("");
  type(themeName(), "Sea");

  fireEvent.keyDown(themeName(), { key: "z", ctrlKey: true });
  expect(themeName().value).toBe("");
  expect(announced()).toBe("Change undone");
  fireEvent.keyDown(themeName(), { key: "y", ctrlKey: true });
  expect(themeName().value).toBe("Sea");
  expect(announced()).toBe("Change redone");
  // Where the focus goes when what had it is gone.
  fireEvent.keyDown(document.body, { key: "z", metaKey: true });
  expect(themeName().value).toBe("");
  fireEvent.keyDown(document.body, { key: "Z", metaKey: true, shiftKey: true });
  expect(themeName().value).toBe("Sea");

  pressCancel();
  fireEvent.keyDown(screen.getByRole("button", { name: "Keep editing" }), {
    key: "z",
    ctrlKey: true,
  });
  expect(themeName().value).toBe("Sea");
});

test("a half-typed color keeps the browser's own undo", () => {
  renderForm();
  type(themeName(), "Sea");
  type(colorText("Primary color"), "#12");
  // Not prevented, so the browser goes on to undo the text.
  expect(fireEvent.keyDown(colorText("Primary color"), { key: "z", ctrlKey: true })).toBe(true);
  expect(themeName().value).toBe("Sea");

  type(colorText("Primary color"), "#123456");
  expect(fireEvent.keyDown(colorText("Primary color"), { key: "z", ctrlKey: true })).toBe(false);
  expect(colorText("Primary color").value).toBe(builtInThemes.morning.look.primaryColor);
});

test("choosing the color that is already there is not a step", () => {
  renderForm();
  const swatches = screen.getByRole("group", { name: "Primary color: Theme colors" });
  fireEvent.click(within(swatches).getByRole("button", { name: "Primary" }));
  expect(tool("Undo").disabled).toBe(true);
});

test("a chosen image survives undo and redo until the editor closes", async () => {
  let count = 0;
  URL.createObjectURL = () => `blob:${++count}`;
  const revoked = vi.fn();
  URL.revokeObjectURL = revoked;
  const { unmount } = renderForm();
  openTab("Background");
  choose("Background", "Image");
  const pick = (name: string) =>
    fireEvent.change(screen.getByLabelText("Image file"), {
      target: { files: [new File(["x"], name, { type: "image/png" })] },
    });
  pick("sea.png");
  pick("sky.png");

  undo();
  expect(screen.getByText("sea.png")).toBeTruthy();
  undo();
  expect(screen.getByRole("button", { name: "Choose image" })).toBeTruthy();
  redo();
  expect(screen.getByText("sea.png")).toBeTruthy();
  redo();
  expect(screen.getByText("sky.png")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Remove image" }));
  undo();
  expect(screen.getByText("sky.png")).toBeTruthy();
  choose("Background", "Plain color");
  undo();
  expect(screen.getByText("sky.png")).toBeTruthy();

  expect(revoked).not.toHaveBeenCalled();
  unmount();
  expect(revoked.mock.calls.flat()).toEqual(["blob:1", "blob:2"]);
});

test("undoing the removal of an image also takes back its error", () => {
  renderForm({
    initialLook: {
      ...builtInThemes.morning.look,
      background: { kind: "image", url: "/api/images/a", fill: "cover" },
    },
  });
  openTab("Background");
  press("Remove image");
  press("Save Theme");
  expect(screen.getByText("Choose an image for this background.")).toBeTruthy();

  undo();
  expect(screen.queryByText("Choose an image for this background.")).toBeNull();
  expect(screen.getByLabelText<HTMLInputElement>("Image file").validity.valid).toBe(true);
});

test("undoes the choice of another source", () => {
  const onChangedChange = vi.fn();
  renderForm({ sources, initialSourceId: "morning", onChangedChange });
  startFrom("night");
  undo();
  expect(screen.getByLabelText<HTMLSelectElement>("Start from").value).toBe("morning");
  expect(colorText("Primary color").value).toBe(builtInThemes.morning.look.primaryColor);
  expect(onChangedChange).toHaveBeenLastCalledWith(false);
});

test("after undoing its color, the default background follows Light and Dark again", () => {
  renderForm();
  openTab("Background");
  type(colorText("Wall color"), "#223344");
  undo();
  openTab("Palette");
  choose("Color mode", "Dark");
  expect(wallColor()).toBe("#111c33");
});

test("redoing a replaced Surface does not offer its own Undo again", () => {
  renderSurfaces({ headerSurface: { shadow: "medium" } });
  press("Back to the default");
  fireEvent.keyDown(undoButton() as HTMLElement, { key: "z", ctrlKey: true });
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Copy from…" }));
  redo();
  expect(fieldsOf("Header").getByLabelText<HTMLSelectElement>("Shadow").value).not.toBe("medium");
  expect(undoButton()).toBeNull();
});

const gradientColors = () => [1, 2, 3].map((number) => colorText(`Color ${number}`).value);

function renderGradient() {
  renderForm({
    initialLook: {
      ...builtInThemes.morning.look,
      background: {
        kind: "gradient",
        style: "linear",
        angleInDegrees: 135,
        colors: ["#110000", "#002200", "#000033"],
      },
    },
  });
  openTab("Background");
}

const strip = () => screen.getByRole("img", { name: "Gradient preview" });
const pressWithFocus = (name: string) => {
  const button = screen.getByRole("button", { name });
  button.focus();
  fireEvent.click(button);
};

test("shows the gradient as set in a strip", () => {
  renderGradient();
  expect(strip().style.background).toBe(
    "linear-gradient(135deg, rgb(17, 0, 0), rgb(0, 34, 0), rgb(0, 0, 51))",
  );
  choose("Gradient style", "Radial");
  expect(strip().style.background).toMatch(/^radial-gradient\(circle, /);
});

test("sets the angle with a button, which tells that it is the one in use", () => {
  renderGradient();
  for (const angle of [0, 45, 90, 180, 135]) {
    pressWithFocus(`${angle}°`);
    expect(screen.getByLabelText(`Angle: ${angle}°`)).toBeTruthy();
    expect(screen.getByRole("button", { name: `${angle}°` }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  }
  expect(screen.getByRole("button", { name: "0°" }).getAttribute("aria-pressed")).toBe("false");
});

test("moves a gradient color up and down, says so and keeps the focus", () => {
  renderGradient();
  const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
  expect(button("Move color 1 up").disabled).toBe(true);
  expect(button("Move color 3 down").disabled).toBe(true);

  pressWithFocus("Move color 1 down");
  expect(gradientColors()).toEqual(["#002200", "#110000", "#000033"]);
  expect(screen.getByText("#110000 is now color 2.")).toBeTruthy();
  expect(document.activeElement).toBe(button("Move color 2 down"));

  pressWithFocus("Move color 2 up");
  expect(gradientColors()).toEqual(["#110000", "#002200", "#000033"]);
  expect(screen.getByText("#110000 is now color 1.")).toBeTruthy();
  expect(document.activeElement).toBe(button("Move color 1 down"));
});

test("reverses the order of the gradient colors, which Undo takes back", () => {
  renderGradient();
  pressWithFocus("Reverse order");
  expect(gradientColors()).toEqual(["#000033", "#002200", "#110000"]);
  expect(screen.getByText("The order of the colors was reversed.")).toBeTruthy();
  pressWithFocus("Undo");
  expect(gradientColors()).toEqual(["#110000", "#002200", "#000033"]);
});

const newThemeId = "11111111-1111-4111-8111-111111111111";

/** What adding a Theme answers, with the new one last. */
const added = { themes: [{ id: newThemeId }] } as Appearance;

const saveAndUse = () => fireEvent.click(screen.getByRole("button", { name: "Save & use now" }));
const nameIt = (value: string) =>
  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value } });

test("offers Save & use now only where a new Theme can be chosen", () => {
  renderForm();
  expect(screen.queryByRole("button", { name: "Save & use now" })).toBeNull();
  cleanup();

  renderForm({ choose: () => Promise.resolve() });
  expect(screen.getByRole("button", { name: "Save & use now" })).toBeTruthy();
});

test("Save & use now saves the Theme, chooses it and closes", async () => {
  const request = vi.fn(() => Promise.resolve(added));
  const choose = vi.fn(() => Promise.resolve());
  const onClose = vi.fn();
  renderForm({ request, choose, onClose });
  nameIt("Ocean");

  saveAndUse();

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(request).toHaveBeenCalledTimes(1);
  expect(choose).toHaveBeenCalledWith(newThemeId);
});

test("Save & use now does not save a Theme with an invalid value", () => {
  const request = vi.fn(() => Promise.resolve(added));
  renderForm({ request, choose: () => Promise.resolve() });
  openTab("Surfaces");

  saveAndUse();

  expect(screen.getByRole("tab", { name: "Palette" }).getAttribute("aria-selected")).toBe("true");
  expect(request).not.toHaveBeenCalled();
});

test("Save & use now asks for the image that the background lacks", () => {
  const request = vi.fn(() => Promise.resolve(added));
  renderForm({ name: "Sea", request, choose: () => Promise.resolve() });
  openTab("Background");
  choose("Background", "Image");
  openTab("Palette");

  saveAndUse();

  expect(screen.getByText("Choose an image for this background.")).toBeTruthy();
  expect(request).not.toHaveBeenCalled();
});

test("when choosing fails, says that the Theme was saved and only chooses on a retry", async () => {
  const request = vi.fn(() => Promise.resolve(added));
  const choose = vi
    .fn<(id: string) => Promise<unknown>>()
    .mockRejectedValueOnce(new ApiError("internal-error"))
    .mockResolvedValue(undefined);
  const onClose = vi.fn();
  renderForm({ request, choose, onClose });
  nameIt("Ocean");

  saveAndUse();

  expect((await screen.findByRole("alert")).textContent).toMatch(
    /^The Theme was saved, but could not be used\. /,
  );
  expect(onClose).not.toHaveBeenCalled();

  saveAndUse();

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(request).toHaveBeenCalledTimes(1);
  expect(choose.mock.calls).toEqual([[newThemeId], [newThemeId]]);
});

/** A form whose new Theme was saved, but could not be chosen. */
async function renderSavedButNotUsed(props: Partial<Parameters<typeof ThemeForm>[0]> = {}) {
  const request = vi.fn(() => Promise.resolve(added));
  renderForm({ request, choose: () => Promise.reject(new ApiError("internal-error")), ...props });
  nameIt("Ocean");
  saveAndUse();
  await screen.findByRole("alert");
  return { request };
}

test("Save after a failed choice does not create the Theme again", async () => {
  const onClose = vi.fn();
  const { request } = await renderSavedButNotUsed({ onClose });

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));

  expect(onClose).toHaveBeenCalled();
  expect(request).toHaveBeenCalledTimes(1);
});

test("changes made after a failed choice go to the Theme already saved", async () => {
  const fetch = vi.fn((_path: string, _request: RequestInit) =>
    Promise.resolve(
      Response.json({
        identity: defaultIdentity,
        customCss: [],
        choice: {
          themeId: "morning",
          changesWithTime: false,
          changes: [
            { startsAt: "06:00", themeId: "morning" },
            { startsAt: "18:00", themeId: "night" },
          ],
        },
        themes: [],
      }),
    ),
  );
  vi.stubGlobal("fetch", fetch);
  const onClose = vi.fn();
  const { request } = await renderSavedButNotUsed({ onClose });
  nameIt("Deep Ocean");

  fireEvent.click(screen.getByRole("button", { name: "Save Theme" }));

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(request).toHaveBeenCalledTimes(1);
  const [path, { method, body }] = fetch.mock.calls[0] ?? ["", {}];
  expect([method, path]).toEqual(["PUT", `/api/themes/${newThemeId}`]);
  expect(JSON.parse(String(body)).name).toBe("Deep Ocean");
});

test("the Theme saved without being chosen is not asked to be discarded", async () => {
  const onClose = vi.fn();
  await renderSavedButNotUsed({ onClose });

  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

  expect(screen.queryByRole("dialog", { name: "Discard the changes to this Theme?" })).toBeNull();
  expect(onClose).toHaveBeenCalled();
});

test("shows the calculated palette only in the Palette tab, updating with colors", () => {
  renderForm();
  const palette = screen.getByRole("region", { name: "Calculated palette" });
  expect(palette.closest(".varanda-preview-bar")).toBeNull();

  const initialPanel = createPalette(builtInThemes.morning.look).panel;
  expect(palette.textContent).toContain(initialPanel);

  choose("Color mode", "Dark");
  const darkPanel = createPalette({ ...builtInThemes.morning.look, scheme: "dark" }).panel;
  expect(darkPanel).not.toBe(initialPanel);
  expect(palette.textContent).toContain(darkPanel);
});
