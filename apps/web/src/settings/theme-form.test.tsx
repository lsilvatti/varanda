import "../i18n.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Appearance } from "@varanda/contract";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { resolveTheme } from "../theme/current-theme.ts";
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
        startingPoint={resolveTheme("morning", [])}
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
