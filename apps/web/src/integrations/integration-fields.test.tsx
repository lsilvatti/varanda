import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  defaultHeader,
  type IntegrationReport,
  type Integrations,
  type IntegrationTest,
  type Page,
  type Service,
} from "@varanda/contract";
import i18next from "i18next";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, expect, test, vi } from "vitest";
import { EditorScreen } from "../page/editor-screen.tsx";
import { newGroup, newService } from "../page/page-changes.ts";
import { createQueryClient } from "../query-client.ts";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
// Not in the simulated browser, which has no layout.
Element.prototype.scrollIntoView ??= () => {};
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event("close"));
};

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  if (i18next.language !== "en") await i18next.changeLanguage("en");
});

const figure = (id: string, en: string, pt: string) => ({
  id,
  description: { en, pt },
  expression: id,
  unit: "number" as const,
});

const integrations: Integrations["integrations"] = [
  {
    id: "portainer",
    testedVersion: "2",
    category: "network",
    definition: {
      integrationFormat: 1,
      origin: "builtin",
      name: "Portainer",
      key: { kind: "header", name: "X-API-Key", pattern: "{key}" },
      extraFields: [
        {
          name: "environment",
          label: { en: "Environment", pt: "Ambiente" },
          help: { en: "Usually 1.", pt: "Geralmente 1." },
          default: "1",
        },
      ],
      routes: [{ name: "containers", path: "/api/{environment}" }],
      figures: [figure("running", "Running", "Em execução"), figure("total", "Total", "Total")],
      list: { rows: "containers", title: "name" },
    },
  },
  ...(["pi-hole", "nginx-proxy-manager"] as const).map((login) => ({
    id: login,
    testedVersion: "1",
    category: "network" as const,
    definition: {
      integrationFormat: 1 as const,
      origin: "builtin" as const,
      name: login === "pi-hole" ? "Pi-hole" : "Nginx Proxy Manager",
      key: { kind: "session" as const, login },
      extraFields: [],
      routes: [{ name: "info", path: "/info" }],
      figures: [figure("count", "Count", "Total")],
    },
  })),
  {
    id: "open",
    testedVersion: "1",
    category: "network",
    definition: {
      integrationFormat: 1,
      origin: "builtin",
      name: "Open",
      key: { kind: "none" },
      extraFields: [],
      routes: [{ name: "info", path: "/info" }],
      figures: [figure("count", "Count", "Total")],
    },
  },
];

const portainer: NonNullable<Service["integration"]> = {
  integrationId: "portainer",
  key: { kind: "stored" },
  credentials: {},
  extraFields: {},
  hiddenFigures: [],
  hidesList: false,
};

const proxy: NonNullable<Service["integration"]> = {
  ...portainer,
  integrationId: "nginx-proxy-manager",
  key: { kind: "none" },
  credentials: { email: { kind: "stored" }, password: { kind: "stored" } },
};

const success: IntegrationTest = {
  isSuccessful: true,
  figures: [
    { id: "running", description: "Running", unit: "number", value: 7 },
    { id: "total", description: "Total", unit: "number", value: 9 },
  ],
  list: {
    rows: [{ title: "nginx", detail: "Up 2 days", progressPercent: null }],
    remainingCount: 0,
  },
};

const refusedReport: IntegrationReport = {
  figures: [
    { id: "running", description: "Running", unit: "number", value: null },
    { id: "total", description: "Total", unit: "number", value: null },
  ],
  list: null,
  failure: "wrong-key",
};

async function edit(
  overrides: Partial<Service> = {},
  options: {
    testResult?: IntegrationTest | Promise<IntegrationTest>;
    report?: IntegrationReport;
  } = {},
) {
  const { testResult = success, report } = options;
  const service: Service = {
    ...newService(),
    name: "Containers",
    url: "http://nas:9000",
    ...overrides,
  };
  const page: Page = {
    width: "normal",
    header: defaultHeader,
    blocks: [{ ...newGroup(), name: "Apps", services: [service] }],
  };
  const requests: { path: string; body: unknown }[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    requests.push({ path, body: init?.body && JSON.parse(String(init.body)) });
    if (path === "/api/integrations") return Promise.resolve(Response.json({ integrations }));
    if (path === "/api/integration-tests")
      return Promise.resolve(testResult).then((result) => Response.json(result));
    if (report && path.endsWith("/figures")) return Promise.resolve(Response.json(report));
    return new Promise<Response>(() => {});
  });
  const element = <EditorScreen page={page} />;
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element }])} />
    </QueryClientProvider>,
  );
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Edit Containers" }));
  });
  if (overrides.integration) {
    await screen.findByRole("button", { name: "Test connection" });
  }
  const figurePolls = () => requests.filter(({ path }) => path.endsWith("/figures")).length;
  return { requests, figurePolls, service };
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
async function choose(name: string) {
  const trigger =
    screen.queryByRole("button", { name: "Change" }) ??
    screen.getByRole("button", { name: "Add Integration" });
  fireEvent.click(trigger);
  const dialog = within(screen.getByRole("dialog", { name: "Choose Integration" }));
  const option = await dialog.findByRole("button", { name: new RegExp(name) });
  fireEvent.click(option);
}
const openShown = () => fireEvent.click(screen.getByText(/^What to show \(/));
const undo = () => fireEvent.keyDown(window, { key: "z", ctrlKey: true });
const redo = () => fireEvent.keyDown(window, { key: "z", ctrlKey: true, shiftKey: true });
const fieldValue = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;
const box = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });
const movedKey = /is not sent to another address or Integration/;

test("attaches an Integration, says where it asks, and Undo and Redo follow", async () => {
  await edit();
  expect(screen.queryByLabelText("Key")).toBeNull();

  await choose("Portainer");

  expect(screen.getByText("Asks http://nas:9000")).toBeTruthy();
  expect(screen.getByLabelText("Key")).toBeTruthy();
  expect(screen.getByLabelText("Environment").getAttribute("placeholder")).toBe("1");
  expect(screen.getByText("Usually 1.")).toBeTruthy();

  type("Check Address", "http://10.0.0.2:9000");
  expect(screen.getByText("Asks http://10.0.0.2:9000")).toBeTruthy();

  undo();
  undo();
  expect(screen.queryByLabelText("Key")).toBeNull();
  redo();
  expect(screen.getByLabelText("Key")).toBeTruthy();
});

test("keeps the Check Address and the certificate choice while Checks are off", async () => {
  await edit({ isChecked: false });
  expect(screen.queryByLabelText("Check Address")).toBeNull();

  await choose("Open");

  expect(screen.getByLabelText("Check Address")).toBeTruthy();
  expect(box("Accept an invalid certificate, such as a self-signed one")).toBeTruthy();
  expect(screen.queryByLabelText("Key")).toBeNull();
});

test("explains that a stored key does not follow to another address, until it is taken back", async () => {
  await edit({ integration: portainer });
  expect(screen.getByText("One is stored. Type to replace it.")).toBeTruthy();

  type("Link", "http://other:9000");
  expect(screen.getByText(movedKey)).toBeTruthy();

  undo();
  expect(screen.queryByText(movedKey)).toBeNull();

  await choose("Open");
  await choose("Portainer");
  expect(screen.getByText("One is stored. Type to replace it.")).toBeTruthy();
});

test("removes a stored key, and explains one that is missing", async () => {
  await edit({ integration: portainer });
  click("Remove key");
  expect(screen.queryByText("One is stored. Type to replace it.")).toBeNull();
  cleanup();

  await edit({ integration: { ...portainer, key: { kind: "missing" } } });
  expect(screen.getByText(/has to be typed again/)).toBeTruthy();
  click("Continue without a key");
  expect(screen.queryByText(/has to be typed again/)).toBeNull();
});

test("tests what is typed, opens What to show with values beside each option, and tracks changes", async () => {
  const { requests, service } = await edit({ integration: portainer });
  type("Key", "secret");
  type("Environment", "2");

  click("Test connection");
  expect(await screen.findByText("7")).toBeTruthy();

  expect(requests.find(({ path }) => path === "/api/integration-tests")?.body).toMatchObject({
    id: service.id,
    url: "http://nas:9000",
    integration: {
      integrationId: "portainer",
      key: { kind: "typed", text: "secret" },
      credentials: {},
      extraFields: { environment: "2" },
    },
  });
  expect(screen.getByText("nginx")).toBeTruthy();

  fireEvent.click(box("Total"));
  fireEvent.click(box("List"));
  expect(box("Total").checked).toBe(false);
  expect(box("List").checked).toBe(false);
  // Hiding changes nothing about what was tested.
  expect(screen.getByText("9")).toBeTruthy();
  undo();
  expect(box("List").checked).toBe(true);

  type("Environment", "3");
  expect(screen.queryByText("7")).toBeNull();
});

test("says why a test failed and what to do", async () => {
  await edit(
    { integration: portainer },
    { testResult: { isSuccessful: false, reason: "wrong-key" } },
  );

  click("Test connection");

  expect(await screen.findByText(/The key was refused/)).toBeTruthy();
});

test("explains why saved figures failed before Test connection is pressed, and clears while edited", async () => {
  const { figurePolls } = await edit({ integration: portainer }, { report: refusedReport });

  expect(await screen.findByText(/The key was refused/)).toBeTruthy();
  expect(figurePolls()).toBe(1);

  // Hiding a figure does not change the saved connection, so the reason stays.
  openShown();
  fireEvent.click(box("Total"));
  expect(screen.getByText(/The key was refused/)).toBeTruthy();
  undo();

  // Changing the key, the address, or switching to a Tile hides the saved failure until undone.
  type("Key", "new-secret");
  expect(screen.queryByText(/The key was refused/)).toBeNull();
  undo();
  expect(screen.getByText(/The key was refused/)).toBeTruthy();

  fireEvent.click(screen.getByRole("radio", { name: "Tile" }));
  expect(screen.queryByText(/The key was refused/)).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Banner" }));
  expect(screen.getByText(/The key was refused/)).toBeTruthy();
});

test("replaces a saved failure and updates the Banner when Test connection succeeds on the saved connection", async () => {
  await edit({ integration: portainer }, { report: refusedReport, testResult: success });

  expect(await screen.findByText(/The key was refused/)).toBeTruthy();
  expect(screen.getAllByText("–")).toHaveLength(2);

  click("Test connection");
  expect(await screen.findByText(/It answered/)).toBeTruthy();
  expect(screen.queryByText(/The key was refused/)).toBeNull();
  // Both the Banner and the checkbox beside it now show the value, with no dashes left.
  expect(screen.queryByText("–")).toBeNull();
  expect(screen.getAllByText("7")).toHaveLength(2);

  // Closing and reopening the panel keeps the cleared failure instead of reviving the old one.
  click("Close");
  click("Edit Containers");
  await screen.findByRole("button", { name: "Test connection" });
  expect(screen.queryByText(/The key was refused/)).toBeNull();
});

test("updates the cached failure when Test connection fails differently on the saved connection", async () => {
  await edit(
    { integration: portainer },
    { report: refusedReport, testResult: { isSuccessful: false, reason: "unreachable" } },
  );

  expect(await screen.findByText(/The key was refused/)).toBeTruthy();

  click("Test connection");
  expect(await screen.findByText(/The Service did not answer/)).toBeTruthy();
  expect(screen.queryByText(/The key was refused/)).toBeNull();

  click("Close");
  click("Edit Containers");
  await screen.findByRole("button", { name: "Test connection" });
  expect(screen.getByText(/The Service did not answer/)).toBeTruthy();
});

test("points at the values and the address when the Service answers without the route", async () => {
  await edit(
    { integration: portainer },
    { testResult: { isSuccessful: false, reason: "route-refused" } },
  );

  click("Test connection");
  expect(await screen.findByText(/The Service answered.*Check the values above/)).toBeTruthy();
  expect(screen.queryByText(/did not answer/)).toBeNull();
});

test("asks to wait, and to correct nothing, when the Service cannot answer right now", async () => {
  await edit({ integration: portainer }, { testResult: { isSuccessful: false, reason: "busy" } });

  click("Test connection");
  expect(await screen.findByText(/cannot answer right now/)).toBeTruthy();
  expect(screen.queryByText(/Check (that|the values)/)).toBeNull();
});

test("keeps everything on a Tile, explains that figures appear on a Banner, and offers Switch to Banner", async () => {
  await edit({ integration: { ...portainer, extraFields: { environment: "4" } } });

  fireEvent.click(screen.getByRole("radio", { name: "Tile" }));
  expect(screen.getByText("Figures appear only on a Banner.")).toBeTruthy();
  click("Switch to Banner");

  expect(screen.getByRole<HTMLInputElement>("radio", { name: "Banner" }).checked).toBe(true);
  expect(screen.queryByText("Figures appear only on a Banner.")).toBeNull();
  expect(fieldValue("Environment")).toBe("4");
});

test("stops asking for figures while what reaches the Service is not saved", async () => {
  const { figurePolls } = await edit({ integration: portainer });
  expect(figurePolls()).toBe(1);

  type("Key", "secret");
  expect(screen.getByText("Figures are asked again once saved.")).toBeTruthy();

  undo();
  expect(screen.queryByText("Figures are asked again once saved.")).toBeNull();
});

test("keeps the Test connection button focusable and ignores extra clicks while the test is running", async () => {
  let resolveTest!: (result: IntegrationTest) => void;
  const pending = new Promise<IntegrationTest>((resolve) => {
    resolveTest = resolve;
  });
  const { requests } = await edit({ integration: portainer }, { testResult: pending });

  const button = screen.getByRole<HTMLButtonElement>("button", { name: "Test connection" });
  button.focus();
  fireEvent.click(button);

  await screen.findByRole("button", { name: "Testing…" });
  expect(button.disabled).toBe(false);
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(document.activeElement).toBe(button);

  fireEvent.click(button);
  expect(requests.filter(({ path }) => path === "/api/integration-tests")).toHaveLength(1);

  resolveTest(success);
  expect(await screen.findByText(/It answered/)).toBeTruthy();
  expect(button.getAttribute("aria-disabled")).toBeNull();
  expect(document.activeElement).toBe(button);
});

test("asks for what each login needs, in place of a key", async () => {
  await edit();

  await choose("Pi-hole");
  expect(screen.getByLabelText("Password").getAttribute("type")).toBe("password");
  expect(screen.queryByLabelText("Email")).toBeNull();
  expect(screen.queryByLabelText("Key")).toBeNull();

  await choose("Nginx Proxy Manager");
  expect(screen.getByLabelText("Email").getAttribute("type")).toBe("text");
  expect(screen.getByLabelText("Password")).toBeTruthy();

  await choose("Portainer");
  expect(screen.getByLabelText("Key")).toBeTruthy();
  expect(screen.queryByLabelText("Password")).toBeNull();
});

test("tests a login that is typed, and says what to do when it is refused", async () => {
  const { requests } = await edit({}, { testResult: { isSuccessful: false, reason: "wrong-key" } });
  await choose("Nginx Proxy Manager");
  type("Email", "me@example.test");
  type("Password", "secret");

  click("Test connection");

  expect(await screen.findByText(/The login was refused/)).toBeTruthy();
  expect(screen.queryByText(/The key was refused/)).toBeNull();
  expect(requests.find(({ path }) => path === "/api/integration-tests")?.body).toMatchObject({
    integration: {
      integrationId: "nginx-proxy-manager",
      key: { kind: "none" },
      credentials: {
        email: { kind: "typed", text: "me@example.test" },
        password: { kind: "typed", text: "secret" },
      },
    },
  });
});

test("one stored credential can be replaced without the other, until the login is removed", async () => {
  const { requests } = await edit({ integration: proxy });
  expect(screen.getAllByText("One is stored. Type to replace it.")).toHaveLength(2);
  expect(fieldValue("Email")).toBe("");

  type("Password", "secret");
  expect(screen.getAllByText("One is stored. Type to replace it.")).toHaveLength(1);
  click("Test connection");
  await screen.findByText(/It answered/);
  expect(requests.find(({ path }) => path === "/api/integration-tests")?.body).toMatchObject({
    integration: {
      credentials: { email: { kind: "stored" }, password: { kind: "typed", text: "secret" } },
    },
  });

  undo();
  click("Remove login");
  expect(screen.queryByText("One is stored. Type to replace it.")).toBeNull();
  expect(screen.queryByRole("button", { name: "Remove login" })).toBeNull();
  undo();
  expect(screen.getAllByText("One is stored. Type to replace it.")).toHaveLength(2);
});

test("a login that is missing says so, and can be given up", async () => {
  await edit({
    integration: {
      ...proxy,
      credentials: { email: { kind: "missing" }, password: { kind: "missing" } },
    },
  });
  expect(screen.getAllByText(/has to be typed again/)).toHaveLength(2);
  click("Continue without a login");
  expect(screen.queryByText(/has to be typed again/)).toBeNull();
});

test("a stored login does not follow to another address or Integration, until it is taken back", async () => {
  const { requests } = await edit({ integration: proxy });
  type("Link", "http://other:9000");
  expect(screen.getAllByText(movedKey)).toHaveLength(2);

  click("Test connection");
  await screen.findByText(/It answered/);
  expect(requests.find(({ path }) => path === "/api/integration-tests")?.body).toMatchObject({
    integration: { credentials: { email: { kind: "missing" }, password: { kind: "missing" } } },
  });
  undo();
  expect(screen.queryByText(movedKey)).toBeNull();

  await choose("Pi-hole");
  expect(screen.getAllByText(movedKey)).toHaveLength(1);
  await choose("Nginx Proxy Manager");
  expect(screen.getAllByText("One is stored. Type to replace it.")).toHaveLength(2);
});

test.each([
  { name: "Remove key", integration: portainer, field: "Key" },
  {
    name: "Continue without a key",
    integration: { ...portainer, key: { kind: "missing" as const } },
    field: "Key",
  },
  { name: "Remove login", integration: proxy, field: "Email" },
  {
    name: "Remove login",
    integration: {
      ...proxy,
      integrationId: "pi-hole",
      credentials: { password: { kind: "stored" as const } },
    },
    field: "Password",
  },
])("$name leads the focus to $field, as the button goes away", async (example) => {
  await edit({ integration: example.integration });
  const button = screen.getByRole("button", { name: example.name });
  button.focus();

  fireEvent.click(button);

  expect(button.isConnected).toBe(false);
  expect(document.activeElement).toBe(screen.getByLabelText(example.field));
});

test("the login is in Portuguese too", async () => {
  await edit({ integration: proxy }, { testResult: { isSuccessful: false, reason: "wrong-key" } });
  await act(async () => {
    await i18next.changeLanguage("pt");
  });
  expect(screen.getByLabelText("E-mail")).toBeTruthy();
  expect(screen.getByLabelText("Senha")).toBeTruthy();
  click("Testar conexão");
  expect(await screen.findByText(/O login foi recusado/)).toBeTruthy();
});
