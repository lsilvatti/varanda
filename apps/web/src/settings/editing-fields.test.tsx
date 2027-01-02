import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { editingToken, keepEditingToken } from "../editing.ts";
import { createQueryClient } from "../query-client.ts";
import { EditingFields } from "./editing-fields.tsx";

// Missing from the test environment.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

afterEach(() => {
  cleanup();
  keepEditingToken(undefined);
  vi.unstubAllGlobals();
});

const sent = vi.fn();
/** By the form of the Settings, which these fields are in. */
const saved = vi.fn();

function show({ hasOwnPassword = false, canLogOut = true, hasUnsavedChanges = false } = {}) {
  sent.mockClear();
  vi.stubGlobal("fetch", async (path: string, { method, body }: RequestInit = {}) => {
    if (method === "GET") return Response.json({ hasOwnPassword });
    sent(path, JSON.parse(String(body)));
    return Response.json({ token: "new" });
  });
  const client = createQueryClient();
  client.setQueryData(["access"], { state: "administrator", canLogOut });
  render(
    <QueryClientProvider client={client}>
      <form onSubmit={saved}>
        <EditingFields
          hidesButton={false}
          onHidesButtonChange={() => {}}
          hasUnsavedChanges={hasUnsavedChanges}
        />
      </form>
    </QueryClientProvider>,
  );
}

async function openDialog() {
  const button = await screen.findByRole("button", { name: "Change editing password" });
  await vi.waitFor(() => expect(button.hasAttribute("disabled")).toBe(false));
  fireEvent.click(button);
  const dialog = within(screen.getByRole("dialog"));
  const type = (label: string, value: string) =>
    fireEvent.change(dialog.getByLabelText(label), { target: { value } });
  return { dialog, type };
}

test("a new Editing Password asks for the current one and has to be repeated", async () => {
  show();
  const { dialog, type } = await openDialog();
  type("Current editing password", "password of the login");
  type("New editing password", "only for editing");
  type("Repeat the new password", "only for edition");
  const repeated = dialog.getByLabelText<HTMLInputElement>("Repeat the new password");
  expect(repeated.validity.customError).toBe(true);

  type("Repeat the new password", "only for editing");
  expect(repeated.validity.valid).toBe(true);
  fireEvent.submit(repeated);

  expect(await screen.findByText("Editing password changed.")).toBeTruthy();
  expect(sent).toHaveBeenCalledWith("/api/editing/password", {
    currentPassword: "password of the login",
    newPassword: "only for editing",
  });
  expect(editingToken()).toBe("new");
  expect(saved).not.toHaveBeenCalled();
});

test("one of its own can give way to that of the login", async () => {
  show({ hasOwnPassword: true });
  const { dialog, type } = await openDialog();
  type("Current editing password", "only for editing");
  fireEvent.click(dialog.getByLabelText("Use the password of the login again"));
  expect(dialog.queryByLabelText("New editing password")).toBeNull();
  fireEvent.submit(dialog.getByLabelText("Current editing password"));

  await vi.waitFor(() =>
    expect(sent).toHaveBeenCalledWith("/api/editing/password", {
      currentPassword: "only for editing",
      newPassword: null,
    }),
  );
});

test.each([
  ["with a login to end", { canLogOut: true }, false],
  ["which waits for unsaved changes", { canLogOut: true, hasUnsavedChanges: true }, true],
  ["and not where nobody logs in", { canLogOut: false }, undefined],
])("offers to end the login %s", (_, values, isDisabled) => {
  show(values);
  const button = screen.queryByRole("button", { name: "End the login in this browser" });
  expect(button?.hasAttribute("disabled")).toBe(isDisabled);
});
