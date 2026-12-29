import "../i18n.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type Appearance, maximumImageBytes } from "@varanda/contract";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { ThemeForm } from "./theme-form.tsx";

// jsdom has no dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
afterEach(cleanup);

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

test("a name of only spaces is flagged and cannot be saved", () => {
  renderForm();
  const name = screen.getByLabelText("Theme name");
  const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save Theme" });
  expect(name.getAttribute("aria-invalid")).toBeNull();

  fireEvent.change(name, { target: { value: "   " } });
  expect(name.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByRole("alert").textContent).toBe("Write more than spaces.");
  expect(save.disabled).toBe(true);

  fireEvent.change(name, { target: { value: " Ocean " } });
  expect(name.getAttribute("aria-invalid")).toBeNull();
  expect(save.disabled).toBe(false);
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
  fireEvent.change(screen.getByLabelText("Wall color"), { target: { value: "#223344" } });
  fireEvent.change(screen.getByLabelText("Top"), { target: { value: "#11aaee" } });
  fireEvent.change(screen.getByLabelText("Middle"), { target: { value: "#22ccbb" } });
  fireEvent.change(screen.getByLabelText("Bottom"), { target: { value: "#ddbb88" } });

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

test("configures linear and radial gradients with two to four colors", async () => {
  const request = vi.fn().mockResolvedValue({ themes: [] } as unknown as Appearance);
  renderForm({ request });

  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Sunset" } });
  fireEvent.change(screen.getByLabelText("Background"), { target: { value: "gradient" } });

  expect(screen.getByLabelText("Angle: 135°")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Angle: 135°"), { target: { value: "90" } });
  fireEvent.change(screen.getByLabelText("Color 1"), { target: { value: "#ff6600" } });
  fireEvent.change(screen.getByLabelText("Color 2"), { target: { value: "#6600ff" } });

  fireEvent.click(screen.getByRole("button", { name: "Add color" }));
  fireEvent.change(screen.getByLabelText("Color 3"), { target: { value: "#00ccff" } });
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
  expect(screen.queryByLabelText("Background color")).toBeNull();

  fireEvent.change(screen.getByLabelText("Image fill"), { target: { value: "contain" } });
  fireEvent.change(screen.getByLabelText("Background color"), { target: { value: "#101010" } });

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
    fireEvent.change(screen.getByLabelText("Background"), { target: { value: "image" } });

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

test("rejects an image over 10 MB on selection without loading it", () => {
  const createObjectURL = vi.fn(() => "blob:picked");
  const revokeObjectURL = vi.fn();
  const previousCreate = URL.createObjectURL;
  const previousRevoke = URL.revokeObjectURL;
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;

  try {
    renderForm();
    fireEvent.change(screen.getByLabelText("Background"), { target: { value: "image" } });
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

  const headerDisclosure = screen.getByText("Header look").closest("details");
  const groupsDisclosure = screen.getByText("Groups look").closest("details");
  const servicesDisclosure = screen.getByText("Services look").closest("details");
  const serversDisclosure = screen.getByText("Servers look").closest("details");
  if (!headerDisclosure || !groupsDisclosure || !servicesDisclosure || !serversDisclosure) {
    throw new Error("Expected surface disclosures");
  }

  fireEvent.change(within(headerDisclosure).getByLabelText("Shadow"), {
    target: { value: "medium" },
  });
  fireEvent.change(within(groupsDisclosure).getByLabelText(/^Opacity:/), {
    target: { value: "65" },
  });
  fireEvent.change(within(servicesDisclosure).getByLabelText(/^Border:/), {
    target: { value: "2" },
  });
  fireEvent.click(within(servicesDisclosure).getByRole("radio", { name: "Dashed" }));
  fireEvent.change(within(servicesDisclosure).getByLabelText(/^Border opacity:/), {
    target: { value: "80" },
  });
  fireEvent.change(within(servicesDisclosure).getByLabelText("Shadow"), {
    target: { value: "glow" },
  });
  const shadowColor = within(servicesDisclosure).getByRole("group", { name: "Shadow color" });
  expect(
    within(shadowColor).getByRole<HTMLInputElement>("radio", { name: "Primary" }).checked,
  ).toBe(true);
  fireEvent.change(within(serversDisclosure).getByLabelText("Shadow"), {
    target: { value: "soft" },
  });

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
