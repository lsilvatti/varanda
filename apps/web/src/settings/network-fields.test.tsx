import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { type FormEvent, useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { NetworkFields } from "./network-fields.tsx";
import type { NetworkList } from "./networks.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const listOf = (...listed: string[]): NetworkList => ({ listed, typed: "" });

const onSubmit = vi.fn((event: FormEvent) => event.preventDefault());

function Form({
  initial,
  saved = initial,
}: {
  initial: { openNetworks: NetworkList; trustedProxies: NetworkList };
  saved?: { openNetworks: NetworkList; trustedProxies: NetworkList };
}) {
  const [draft, setDraft] = useState(initial);
  return (
    <form aria-label="Settings" onSubmit={onSubmit}>
      <NetworkFields
        draft={draft}
        saved={saved}
        onChange={(values) => setDraft((current) => ({ ...current, ...values }))}
      />
      <button type="submit">Save</button>
    </form>
  );
}

type Lists = {
  open?: NetworkList;
  proxies?: NetworkList;
  savedOpen?: NetworkList;
  savedProxies?: NetworkList;
  visit?: object;
};

function show({ open = listOf(), proxies = listOf(), savedOpen, savedProxies, visit }: Lists = {}) {
  onSubmit.mockClear();
  vi.stubGlobal("fetch", () =>
    visit ? Promise.resolve(Response.json(visit)) : new Promise(() => {}),
  );
  const initial = { openNetworks: open, trustedProxies: proxies };
  const saved = { openNetworks: savedOpen ?? open, trustedProxies: savedProxies ?? proxies };
  render(
    <QueryClientProvider client={createQueryClient()}>
      <Form initial={initial} saved={saved} />
    </QueryClientProvider>,
  );
  return screen.getByLabelText<HTMLInputElement>("New network");
}

const rowsOf = (name: string) => {
  const list = screen.queryByRole("list", { name });
  return list ? within(list).getAllByRole("listitem") : [];
};
const addressOf = (row: HTMLElement) =>
  row
    .querySelector("button")
    ?.getAttribute("aria-label")
    ?.replace(/^Remove /, "") ?? "";
const networks = () => rowsOf("Networks without login").map(addressOf);
const proxies = () => rowsOf("Trusted proxies").map(addressOf);
const proxiesDisclosure = () => screen.getByText("I use a reverse proxy").closest("details");

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const paste = (field: HTMLElement, text: string) =>
  fireEvent.paste(field, { clipboardData: { getData: () => text } });

test("the button adds what was typed, and the field is ready for the next one", () => {
  const field = show();
  type(field, "192.168.1.0/24");
  press("Add network");

  expect(networks()).toEqual(["192.168.1.0/24"]);
  expect(field.value).toBe("");
  expect(document.activeElement).toBe(field);
});

test("Enter adds, and never saves the Settings", () => {
  const field = show();
  type(field, "10.0.0.5");
  // False when the browser is kept from submitting the form.
  expect(fireEvent.keyDown(field, { key: "Enter" })).toBe(false);
  expect(networks()).toEqual(["10.0.0.5"]);

  expect(fireEvent.keyDown(field, { key: "Enter" })).toBe(false);
  expect(networks()).toEqual(["10.0.0.5"]);
});

test("each list has its own field", () => {
  show();
  const details = proxiesDisclosure();
  if (details) details.open = true;
  type(screen.getByLabelText("New proxy"), "10.0.0.2");
  press("Add proxy");

  expect(proxies()).toEqual(["10.0.0.2"]);
  expect(networks()).toEqual([]);
});

test.each([
  ["home", "Not a network: home. Write an address or a range, such as 192.168.1.0/24."],
  ["8.8.8.0/24", "Not private: 8.8.8.0/24. Only private networks can be on the list."],
  ["10.0.0.5", "Already on the list: 10.0.0.5."],
])("%s stays in the field with the reason, until it is edited", (network, reason) => {
  const field = show({ open: listOf("10.0.0.5") });
  type(field, network);
  expect(screen.queryByRole("alert")).toBeNull();

  press("Add network");
  expect(networks()).toEqual(["10.0.0.5"]);
  expect(field.value).toBe(network);
  expect(screen.getByRole("alert").textContent).toBe(reason);
  expect(field.getAttribute("aria-invalid")).toBe("true");

  type(field, `${network}x`);
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a list takes no more than 50 networks", () => {
  const field = show({
    open: listOf(...Array.from({ length: 50 }, (_, index) => `10.0.0.${index}`)),
  });
  type(field, "10.0.1.1");
  press("Add network");

  expect(networks()).toHaveLength(50);
  expect(screen.getByRole("alert").textContent).toBe(
    "At most 50 networks, so there is no room for: 10.0.1.1.",
  );
});

test("pasting several adds the valid ones and leaves the others with their reasons", () => {
  const field = show();
  paste(field, "10.0.0.5\n192.168.1.0/24; home, 8.8.8.8");

  expect(networks()).toEqual(["10.0.0.5", "192.168.1.0/24"]);
  expect(field.value).toBe("home 8.8.8.8");
  expect(screen.getByRole("alert").textContent).toBe(
    "Not a network: home. Write an address or a range, such as 192.168.1.0/24. Not private: 8.8.8.8. Only private networks can be on the list.",
  );
});

test("pasting several goes where the cursor is, over what is selected", () => {
  const field = show();
  type(field, "10.0.xx");
  field.setSelectionRange(5, 7);
  paste(field, "0.5\n10.0.0.6");

  expect(networks()).toEqual(["10.0.0.5", "10.0.0.6"]);
});

test("pasting only one leaves it to the browser, to be corrected before it is added", () => {
  const field = show();
  expect(paste(field, "10.0.0.5\n")).toBe(true);
  expect(networks()).toEqual([]);
});

test("removing leads to the next row, and from the last one to the field", () => {
  const field = show({ open: listOf("10.0.0.5", "10.0.0.6") });

  press("Remove 10.0.0.5");
  expect(networks()).toEqual(["10.0.0.6"]);
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove 10.0.0.6" }));

  press("Remove 10.0.0.6");
  expect(networks()).toEqual([]);
  expect(document.activeElement).toBe(field);
});

test("text that cannot be added keeps the form from being sent, and only then is explained", () => {
  const field = show();
  type(field, "home");
  press("Save");

  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toMatch(/^Not a network: home\./);

  type(field, "homes");
  expect(field.validity.valid).toBe(false);
  type(field, "10.0.0.5");
  press("Save");
  expect(onSubmit).toHaveBeenCalledOnce();
});

const visit = { address: "192.168.1.20", verdict: "not-listed", suggestion: "192.168.1.0/24" };

test("the suggestion goes to the list, and what is being typed stays", async () => {
  const field = show({ visit });
  type(field, "10.0.");
  fireEvent.click(await screen.findByRole("button", { name: "Allow 192.168.1.0/24" }));

  expect(networks()).toEqual(["192.168.1.0/24"]);
  expect(field.value).toBe("10.0.");
  expect(screen.queryByRole("button", { name: "Allow 192.168.1.0/24" })).toBeNull();
});

test("the suggestion of a proxy goes to the list of proxies", async () => {
  show({ visit: { address: "10.0.0.2", verdict: "unknown-proxy", suggestion: "10.0.0.2" } });
  fireEvent.click(await screen.findByRole("button", { name: "Trust the proxy 10.0.0.2" }));

  expect(proxiesDisclosure()?.open).toBe(true);
  expect(proxies()).toEqual(["10.0.0.2"]);
});

test("explains each network and marks those not yet saved", () => {
  const field = show({ open: listOf("192.168.1.0/24", "10.0.0.5", "fd00::/8") });
  type(field, "100.64.0.0/10");
  press("Add network");

  const rows = rowsOf("Networks without login");
  expect(rows[0]?.textContent).toContain("192.168.1.0 to 192.168.1.255");
  expect(rows[0]?.textContent).not.toContain("Applies once saved");
  expect(rows[1]?.textContent).toContain("Only this address");
  expect(rows[1]?.textContent).not.toContain("Applies once saved");
  expect(rows[2]?.textContent).toBe("fd00::/8");
  expect(rows[3]?.textContent).toContain("100.64.0.0 to 100.127.255.255");
  expect(rows[3]?.textContent).toContain("Applies once saved");
});

test("an empty list says that everybody has to log in", () => {
  const field = show();
  expect(screen.getByText("Everyone has to log in.")).toBeTruthy();

  type(field, "10.0.0.5");
  press("Add network");
  expect(screen.queryByText("Everyone has to log in.")).toBeNull();
});

test("proxies start closed, with the warning inside, and open when needed", async () => {
  show();
  expect(proxiesDisclosure()?.open).toBe(false);
  expect(
    screen.getByText(/A proxy inside an allowed network must say on whose behalf it asks/),
  ).toBeTruthy();

  cleanup();
  show({ proxies: listOf("10.0.0.2") });
  expect(proxiesDisclosure()?.open).toBe(true);

  cleanup();
  show({ visit: { address: "10.0.0.2", verdict: "unknown-proxy", suggestion: "10.0.0.2" } });
  await screen.findByRole("button", { name: "Trust the proxy 10.0.0.2" });
  expect(proxiesDisclosure()?.open).toBe(true);
});

test("proxies open on Save when a closed proxy field has an error", () => {
  show();
  const details = proxiesDisclosure();
  if (details) details.open = true;
  type(screen.getByLabelText("New proxy"), "home");
  if (details) details.open = false;

  press("Save");
  expect(onSubmit).not.toHaveBeenCalled();
  expect(proxiesDisclosure()?.open).toBe(true);
  expect(screen.getByRole("alert").textContent).toMatch(/^Not a network: home\./);
});
