import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { defaultHeader, type Page } from "@varanda/contract";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { EditorScreen } from "./editor-screen.tsx";
import { newGroup, newServer, newService } from "./page-changes.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
Element.prototype.scrollIntoView ??= () => {};
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const samplePage: Page = {
  width: "normal",
  header: defaultHeader,
  blocks: [
    {
      ...newGroup(),
      name: "Media",
      services: [{ ...newService(), name: "Plex", url: "http://plex" }],
    },
    { ...newGroup(), name: "Network" },
    { ...newServer(), name: "NAS", address: "http://nas:61208" },
  ],
};

/** The request to save stays unanswered. */
function showEditor() {
  vi.stubGlobal("fetch", (path: string) =>
    path === "/api/access"
      ? Promise.resolve(Response.json({ state: "administrator", canLogOut: true }))
      : new Promise<Response>(() => {}),
  );
  const element = <EditorScreen page={samplePage} />;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
}

const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const press = (name: string) => fireEvent.click(button(name));
const remove = (name: string, label: string) => {
  press(`Edit ${name}`);
  press(label);
};
const status = () => {
  const found = document.querySelector<HTMLElement>(".varanda-deleted");
  if (!found) throw new Error("There is no place for the status.");
  return found;
};
const undoDeletion = () => within(status()).queryByRole("button", { name: "Undo" });
const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));

test("deleting a Service is announced without asking, and can be taken back from there", () => {
  showEditor();
  // There from the start, or what appears in it would not be read aloud.
  const live = within(status()).getByRole("status");
  expect(live.textContent).toBe("");

  remove("Plex", "Delete Service");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(live.textContent).toBe("Deleted Plex");
  expect(document.activeElement).toBe(undoDeletion());

  fireEvent.click(undoDeletion() as HTMLElement);
  expect(live.textContent).toBe("");
  expect(undoDeletion()).toBeNull();
  expect(button("Edit Plex")).toBeTruthy();
  expect(document.activeElement).toBe(button("Move Plex"));
});

test("names the deleted Group or server, also one that has no name yet", () => {
  showEditor();
  remove("Network", "Delete Group");
  expect(status().textContent).toContain("Deleted Network");

  press("Edit NAS");
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "" } });
  press("Delete server");
  expect(status().textContent).toContain("Deleted New server");
});

test("connects Delete Group help text with aria-describedby when the Group has Services", () => {
  showEditor();
  press("Edit Media");

  const deleteButton = button("Delete Group");
  expect(deleteButton.disabled).toBe(true);
  const helpId = deleteButton.getAttribute("aria-describedby") ?? "";
  expect(document.getElementById(helpId)?.textContent).toBe("Only an empty Group can be deleted.");
});

test("the status goes away by itself, but not while it is focused or hovered", () => {
  vi.useFakeTimers();
  showEditor();
  remove("Plex", "Delete Service");

  wait(60);
  expect(undoDeletion()).not.toBeNull();

  fireEvent.pointerEnter(status());
  act(() => undoDeletion()?.blur());
  wait(60);
  expect(undoDeletion()).not.toBeNull();

  fireEvent.pointerLeave(status());
  wait(9);
  expect(undoDeletion()).not.toBeNull();
  wait(2);
  expect(undoDeletion()).toBeNull();
  expect(within(status()).getByRole("status").textContent).toBe("");
});

test("the status goes away with the next change, which its Undo would take back instead", () => {
  showEditor();
  remove("Plex", "Delete Service");
  press("Move Network");
  expect(undoDeletion()).not.toBeNull();

  fireEvent.keyDown(button("Move Network"), { key: "ArrowUp" });
  expect(undoDeletion()).toBeNull();
});

test("the buttons that delete look like it", () => {
  showEditor();
  for (const [name, label] of [
    ["Plex", "Delete Service"],
    ["Network", "Delete Group"],
    ["NAS", "Delete server"],
  ] as const) {
    press(`Edit ${name}`);
    expect(button(label).dataset.variant).toBe("subtle-danger");
  }
});

test("Save is available only while something would be saved differently", () => {
  showEditor();
  expect(button("Save").disabled).toBe(true);
  expect(screen.getByRole("link", { name: "Cancel" })).toBeTruthy();

  press("Edit Plex");
  const name = screen.getByLabelText("Name");
  fireEvent.change(name, { target: { value: "Jellyfin" } });
  expect(button("Save").disabled).toBe(false);
  fireEvent.change(name, { target: { value: "Plex " } });
  expect(button("Save").disabled).toBe(true);
});

test("shows that it is saving until the server answers", async () => {
  showEditor();
  remove("Plex", "Delete Service");
  press("Save");

  const saving = await screen.findByRole<HTMLButtonElement>("button", { name: "Saving…" });
  expect(saving.getAttribute("aria-busy")).toBe("true");
  expect(saving.disabled).toBe(true);
});

test("a press on the status does not count as a click on empty space", () => {
  showEditor();
  remove("Plex", "Delete Service");
  press("Edit Media");

  const text = within(status()).getByText("Deleted Plex");
  fireEvent.pointerDown(text, { button: 0 });
  fireEvent.click(text);
  expect(screen.getByRole("form", { name: "Edit Media" })).toBeTruthy();
});
