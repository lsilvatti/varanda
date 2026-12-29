import "../i18n.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, expect, test } from "vitest";
import { resolveTheme } from "../theme/current-theme.ts";
import { ThemeForm } from "./theme-form.tsx";

// jsdom has no dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
afterEach(cleanup);

test("a name of only spaces is flagged and cannot be saved", () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeForm
        title="Create a Theme"
        startingPoint={resolveTheme("morning", [])}
        request={() => new Promise(() => {})}
        onClose={() => {}}
      />
    </QueryClientProvider>,
  );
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
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeForm
        title="Create a Theme"
        startingPoint={resolveTheme("morning", [])}
        request={() => new Promise(() => {})}
        onClose={() => {}}
      />
    </QueryClientProvider>,
  );
  expect(screen.getByLabelText("Background blur: 0 px")).toBeTruthy();
});
