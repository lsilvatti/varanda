import "../i18n.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { imageTypes, type Service } from "@varanda/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { uploadImage } from "../api.ts";
import { IconField } from "./icon-field.tsx";

vi.mock("../api.ts", () => ({
  searchIcons: vi.fn(),
  storeIcon: vi.fn(),
  uploadImage: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

// A Service with no name, so the collection is not searched.
const service = { name: "", icon: null, hasIconBackground: false } as Service;

function renderField() {
  const onChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <IconField service={service} onChange={onChange} />
    </QueryClientProvider>,
  );
  // The Icon section is closed until opened.
  const section = screen.getByText("Icon").closest("details");
  if (section) section.open = true;
  return onChange;
}

const logo = new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });

test("offers a translated image picker with the help text and accepted types", () => {
  renderField();
  const input = screen.getByLabelText<HTMLInputElement>("Or your own image");
  const button = screen.getByRole("button", { name: "Choose image" });

  expect(input.type).toBe("file");
  expect(input.accept).toBe(imageTypes.join(","));
  expect(screen.getByText("PNG, JPEG, WebP or SVG, up to 10 MB.")).toBeTruthy();
  expect(button.getAttribute("aria-describedby")).toBe(input.getAttribute("aria-describedby"));
  expect(screen.queryByText(/Choose File|No file chosen/)).toBeNull();
});

test("uploads the chosen image and clears the input so the same file can be chosen again", async () => {
  vi.mocked(uploadImage).mockResolvedValue("image-1");
  const onChange = renderField();
  const input = screen.getByLabelText<HTMLInputElement>("Or your own image");

  fireEvent.change(input, { target: { files: [logo] } });
  await waitFor(() =>
    expect(onChange).toHaveBeenCalledWith(
      { icon: { imageId: "image-1", onDarkImageId: null } },
      "icon",
    ),
  );
  expect(input.value).toBe("");

  fireEvent.change(input, { target: { files: [logo] } });
  await waitFor(() => expect(uploadImage).toHaveBeenCalledTimes(2));
});

test("disables the picker while an image is uploading", async () => {
  vi.mocked(uploadImage).mockReturnValue(new Promise(() => {}));
  renderField();
  const input = screen.getByLabelText<HTMLInputElement>("Or your own image");

  fireEvent.change(input, { target: { files: [logo] } });
  await waitFor(() => expect(input.disabled).toBe(true));
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Choose image" }).disabled).toBe(
    true,
  );
});
