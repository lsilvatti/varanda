import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { defaultHeader, type Page, type Service } from "@varanda/contract";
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
  vi.unstubAllGlobals();
});

const samplePage: Page = { width: "normal", header: defaultHeader, blocks: [] };

function showEditor(page: Page) {
  vi.stubGlobal("fetch", (path: string) =>
    path === "/api/access"
      ? Promise.resolve(Response.json({ state: "administrator", canLogOut: true }))
      : new Promise<Response>(() => {}),
  );
  const element = <EditorScreen page={page} />;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
}

const mediaWith = (service: Partial<Service>): Page => ({
  ...samplePage,
  blocks: [{ ...newGroup(), name: "Media", services: [{ ...newService(), ...service }] }],
});

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const panel = () => within(screen.getByRole("form"));
const errors = () => panel().queryAllByRole("alert");
const errorOf = (label: string) => {
  const field = panel().getByLabelText(label);
  if (field.getAttribute("aria-invalid") !== "true") return undefined;
  const ids = field.getAttribute("aria-describedby")?.split(" ") ?? [];
  return errors().find(({ id }) => ids.includes(id))?.textContent;
};
const toggle = (label: string) => fireEvent.click(panel().getByLabelText(label));
const type = (label: string, value: string) =>
  fireEvent.change(panel().getByLabelText(label), { target: { value } });
const leave = (label: string) =>
  act(() => {
    panel().getByLabelText(label).focus();
    panel().getByLabelText(label).blur();
  });

const nameError = "Enter a name.";
const addressError =
  "Enter an address that starts with http:// or https://, such as http://192.168.1.20:8096.";

const openPlainServiceDialog = () => {
  press("Add Service to Media");
  fireEvent.click(screen.getByRole("button", { name: /Plain Service/ }));
};
const dialog = () => within(screen.getByRole("dialog"));
const dialogErrors = () => dialog().queryAllByRole("alert");
const dialogErrorOf = (label: string) => {
  const field = dialog().getByLabelText(label);
  if (field.getAttribute("aria-invalid") !== "true") return undefined;
  const ids = field.getAttribute("aria-describedby")?.split(" ") ?? [];
  return dialogErrors().find(({ id }) => ids.includes(id))?.textContent;
};

test("a new Service shows what is missing only in a field that was left", () => {
  showEditor(mediaWith({ name: "Plex", url: "http://plex" }));
  openPlainServiceDialog();
  expect(dialogErrors()).toEqual([]);

  act(() => {
    dialog().getByLabelText("Name").focus();
    dialog().getByLabelText("Name").blur();
  });
  expect(dialogErrorOf("Name")).toBe(nameError);
  expect(dialogErrorOf("Link")).toBeUndefined();

  fireEvent.change(dialog().getByLabelText("Name"), { target: { value: "Jellyfin" } });
  expect(dialogErrors()).toEqual([]);
});

test("switching to another window does not count as leaving the field", () => {
  showEditor(mediaWith({ name: "Plex", url: "http://plex" }));
  openPlainServiceDialog();

  // The field keeps the focus inside its document.
  fireEvent.blur(dialog().getByLabelText("Name"));
  expect(dialogErrors()).toEqual([]);
});

test("the error of an address stays until it is corrected", () => {
  showEditor(mediaWith({ name: "Plex", url: "http://plex" }));
  press("Edit Plex");

  type("Link", "plex");
  expect(errors()).toEqual([]);
  leave("Link");
  expect(errorOf("Link")).toBe(addressError);
  type("Link", "plex:32400");
  expect(errorOf("Link")).toBe(addressError);
  type("Link", "https://plex:32400");
  expect(errorOf("Link")).toBeUndefined();

  leave("Check Address");
  expect(errors()).toEqual([]);
  type("Check Address", "plex");
  expect(errorOf("Check Address")).toBe(
    "Enter an address that starts with http:// or https://, such as http://192.168.1.20:8096, or leave it empty.",
  );
});

test("Save opens the first incomplete item, with its errors, and focuses the first invalid field", () => {
  showEditor(mediaWith({ name: "Plex", url: "" }));
  press("Edit Media");
  type("Group name", "Movies");
  press("Done");
  press("Save");

  expect(screen.getByRole("form", { name: "Plex" })).toBeTruthy();
  expect(errorOf("Name")).toBeUndefined();
  expect(errorOf("Link")).toBe(addressError);
  expect(document.activeElement).toBe(panel().getByLabelText("Link"));
});

test("Enter in an incomplete panel shows its errors instead of closing it", () => {
  showEditor(mediaWith({ name: "", url: "" }));
  press("Edit New Service");

  const form = screen.getByRole<HTMLFormElement>("form");
  // Or the browser would show its own message.
  expect(form.noValidate).toBe(true);
  fireEvent.submit(form);
  expect(errorOf("Name")).toBe(nameError);
  expect(errorOf("Link")).toBe(addressError);
  expect(document.activeElement).toBe(panel().getByLabelText("Name"));

  type("Name", "Jellyfin");
  type("Link", "http://jellyfin");
  fireEvent.submit(form);
  expect(screen.queryByRole("form")).toBeNull();
});

test("a Group without a name says so", () => {
  showEditor(mediaWith({ name: "Plex", url: "http://plex" }));
  press("Edit Media");
  type("Group name", "  ");
  press("Save");
  expect(errorOf("Group name")).toBe(nameError);
});

test("the connection test says why it is not available until there is an address", () => {
  showEditor({ ...samplePage, blocks: [{ ...newServer(), name: "NAS" }] });
  press("Edit NAS");
  const hint = "Fill in the address of Glances to test the connection.";
  const button = panel().getByRole<HTMLButtonElement>("button", { name: "Test connection" });

  expect(button.disabled).toBe(true);
  expect(button.getAttribute("aria-describedby")).toBe(panel().getByText(hint).id);

  type("Glances address", "http://192.168.1.10:61208");
  expect(button.disabled).toBe(false);
  expect(button.getAttribute("aria-describedby")).toBeNull();
  expect(panel().queryByText(hint)).toBeNull();
});

test("hides the check fields of a Service that is not checked, and brings them back", () => {
  showEditor(mediaWith({ name: "Plex", url: "http://plex", checkAddress: "http://plex.internal" }));
  press("Edit Plex");
  expect(panel().getByLabelText("Check Address")).toBeTruthy();
  expect(
    panel().getByLabelText("Accept an invalid certificate, such as a self-signed one"),
  ).toBeTruthy();

  toggle("Show whether it is online");
  expect(panel().queryByLabelText("Check Address")).toBeNull();
  expect(
    panel().queryByLabelText("Accept an invalid certificate, such as a self-signed one"),
  ).toBeNull();

  toggle("Show whether it is online");
  expect(panel().getByLabelText<HTMLInputElement>("Check Address").value).toBe(
    "http://plex.internal",
  );
});

test("an invalid Check Address hidden by an unchecked Service does not block Save", () => {
  showEditor(
    mediaWith({ name: "Plex", url: "http://plex", isChecked: true, checkAddress: "plex" }),
  );
  press("Edit Plex");
  type("Name", "Jellyfin");
  toggle("Show whether it is online");
  expect(panel().queryByLabelText("Check Address")).toBeNull();

  press("Save");
  expect(errors()).toEqual([]);
  expect(screen.queryByRole("form", { name: "Jellyfin" })).toBeTruthy();
});
