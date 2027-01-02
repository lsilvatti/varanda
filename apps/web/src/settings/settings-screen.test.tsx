import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  type Appearance,
  defaultHeader,
  defaultIdentity,
  type ErrorCode,
  type Integration,
  maximumCodeLength,
  maximumThemeFileBytes,
  type Page,
  type Settings,
} from "@varanda/contract";
import { act } from "react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { builtInThemes } from "../theme/built-in-themes.ts";
import { SettingsScreen } from "./settings-screen.tsx";

// jsdom has no layout, so the tests say how wide the window is.
let isWide = true;
const windowSize = new EventTarget();
window.matchMedia = () =>
  ({
    get matches() {
      return isWide;
    },
    addEventListener: windowSize.addEventListener.bind(windowSize),
    removeEventListener: windowSize.removeEventListener.bind(windowSize),
  }) as unknown as MediaQueryList;
const resize = (toWide: boolean) =>
  act(() => {
    isWide = toWide;
    windowSize.dispatchEvent(new Event("change"));
  });
window.scrollTo = () => {};
// jsdom has no addresses for files.
URL.createObjectURL = () => "blob:picked";
URL.revokeObjectURL = () => {};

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
  HTMLDialogElement.prototype.requestClose = function () {
    if (this.dispatchEvent(new Event("cancel", { cancelable: true }))) this.close();
  };
});
afterEach(() => {
  cleanup();
  isWide = true;
  vi.unstubAllGlobals();
});

const savedSettings: Settings = {
  checkIntervalInSeconds: 60,
  integrationIntervalInSeconds: 30,
  searchEngine: "google",
  opensInNewTab: false,
  temperatureUnit: "celsius",
  sizeUnit: "automatic",
  statusShownAs: "text",
  hidesEditingButton: false,
  openNetworks: [],
  trustedProxies: [],
  customJavaScript: [],
};

const savedAppearance: Appearance = {
  identity: defaultIdentity,
  customCss: [
    { name: "First", content: "a {}" },
    { name: "Second", content: "b {}" },
  ],
  choice: {
    themeId: "morning",
    changesWithTime: false,
    changes: [
      { startsAt: "06:00", themeId: "morning" },
      { startsAt: "18:00", themeId: "night" },
    ],
  },
  themes: [],
};

const imageId = "0b6fd4a2-6c1e-4c39-8a53-0f4f4bb3b0aa";

const builtInIntegration: Integration = {
  id: "jellyfin",
  testedVersion: "10.10.0",
  definition: {
    integrationFormat: 1,
    origin: "builtin",
    name: "Jellyfin",
    key: { kind: "header", name: "X-Emby-Token", pattern: "{key}" },
    extraFields: [],
    routes: [{ name: "counts", path: "/Items/Counts" }],
    figures: [
      {
        id: "movies",
        description: { en: "Movies", pt: "Filmes" },
        expression: "counts.MovieCount",
        unit: "number",
      },
    ],
  },
};

const customIntegration: Integration = {
  id: "33333333-3333-4333-8333-333333333333",
  testedVersion: null,
  definition: {
    integrationFormat: 1,
    origin: "created",
    name: "My Media",
    key: { kind: "none" },
    extraFields: [],
    routes: [{ name: "status", path: "/api/status" }],
    figures: [{ id: "items", description: "Items", expression: "status.count", unit: "number" }],
  },
};

/** Keeps what is saved, as the real one does, except by the paths in `failures`. */
function createServer(
  initial = savedAppearance,
  initialIntegrations: Integration[] = [builtInIntegration],
) {
  let settings = savedSettings;
  let appearance = initial;
  let integrations = initialIntegrations;
  const failures = new Map<string, ErrorCode | "unreachable">();
  const requests: string[] = [];

  function save(path: string, method: string | undefined, body: BodyInit | null | undefined) {
    if (path === "/api/images") return { id: imageId };
    if (method === "DELETE" && path.startsWith("/api/themes/")) {
      const id = path.slice("/api/themes/".length);
      appearance = { ...appearance, themes: appearance.themes.filter((theme) => theme.id !== id) };
      return appearance;
    }
    if (method === "DELETE" && path.startsWith("/api/integrations/")) {
      const id = path.slice("/api/integrations/".length);
      integrations = integrations.filter((item) => item.id !== id);
      return {};
    }
    const values = JSON.parse(String(body));
    if (method === "POST" && path === "/api/integrations/import") {
      const taken = new Set(integrations.map(({ definition }) => definition.name.toLowerCase()));
      let name = values.name as string;
      for (let number = 2; taken.has(name.toLowerCase()); number++) {
        name = `${values.name} ${number}`;
      }
      const imported: Integration = {
        id: "55555555-5555-4555-8555-555555555555",
        testedVersion: null,
        definition: { ...values, name, origin: "imported" },
      };
      integrations = [...integrations, imported];
      return imported;
    }
    if (method === "POST" && path.startsWith("/api/integrations/") && path.endsWith("/duplicate")) {
      const sourceId = path.slice("/api/integrations/".length, -"/duplicate".length);
      const source = integrations.find((item) => item.id === sourceId) ?? builtInIntegration;
      const copy: Integration = {
        id: "44444444-4444-4444-8444-444444444444",
        testedVersion: null,
        definition: {
          ...source.definition,
          origin: "created",
          name: values.name ?? `${source.definition.name} copy`,
          key: source.definition.key.kind === "session" ? { kind: "none" } : source.definition.key,
        },
      };
      integrations = [...integrations, copy];
      return copy;
    }
    if (method === "PUT" && path.startsWith("/api/integrations/")) {
      const id = path.slice("/api/integrations/".length);
      const edited = { id, testedVersion: null, definition: values };
      integrations = integrations.map((item) => (item.id === id ? edited : item));
      return edited;
    }
    if (path === "/api/themes/import") {
      const id = "22222222-2222-4222-8222-222222222222";
      appearance = { ...appearance, themes: [...appearance.themes, { id, ...values.theme }] };
      return appearance;
    }
    if (path === "/api/settings") {
      settings = values;
      return settings;
    }
    if (path === "/api/identity") appearance = { ...appearance, identity: values };
    if (path === "/api/custom-css") appearance = { ...appearance, ...values };
    if (path === "/api/theme-choice") appearance = { ...appearance, choice: values };
    if (path === "/api/themes") {
      appearance = {
        ...appearance,
        themes: [...appearance.themes, { id: "11111111-1111-4111-8111-111111111111", ...values }],
      };
    }
    return appearance;
  }

  async function answer(path: string, body: BodyInit | null | undefined, method?: string) {
    requests.push(path);
    const failure = failures.get(path);
    if (failure === "unreachable") throw new TypeError("Failed to fetch");
    if (failure) return Response.json({ error: failure }, { status: 400 });
    return Response.json(save(path, method, body));
  }

  return {
    failures,
    requests,
    answer,
    settings: () => settings,
    appearance: () => appearance,
    integrations: () => integrations,
  };
}

type Server = ReturnType<typeof createServer>;

/** Without a server that answers, saving never ends, so the screen can be looked at meanwhile. */
async function showSettings(
  server?: Server,
  appearance = savedAppearance,
  initialEntries = ["/settings"],
  page: Page = { width: "normal", header: defaultHeader, blocks: [] },
) {
  const read = (): Record<string, unknown> => ({
    "/api/access": { state: "administrator", canLogOut: true },
    "/api/page": page,
    "/api/settings": server ? server.settings() : savedSettings,
    "/api/appearance": server ? server.appearance() : appearance,
    "/api/integrations": { integrations: server ? server.integrations() : [builtInIntegration] },
  });
  vi.stubGlobal("fetch", (path: string, { method, body }: RequestInit) => {
    const current = read();
    if (method === "GET" && path in current) return Promise.resolve(Response.json(current[path]));
    if (method !== "GET" && server) return server.answer(path, body, method);
    return new Promise<Response>(() => {});
  });
  const router = createMemoryRouter(
    [
      { path: "/", element: <p>The page</p> },
      { path: "/settings/*", element: <SettingsScreen /> },
    ],
    { initialEntries },
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  const name = await screen.findByLabelText<HTMLInputElement>("Installation name");
  const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
  const discard = () => screen.queryByRole("button", { name: "Discard" });
  const type = (value: string) => fireEvent.change(name, { target: { value } });
  const address = () => router.state.location.pathname;
  return { name, save, discard, type, router, address };
}

/** Changes a value in every section, and so in every request that saving takes. */
function changeEverySection() {
  const change = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  change("Installation name", "Home");
  change("Seconds between Checks", "30");
  change("New network", "10.0.0.0/8");
  fireEvent.click(openSection("Theme").getByRole("radio", { name: "Night" }));
  fireEvent.click(openSection("Custom code").getByRole("button", { name: "Move Second up" }));
}

const menuLink = (name: string) =>
  within(screen.getByRole("navigation", { name: "Sections" })).getByRole("link", {
    name: new RegExp(`^${name}`),
  });

/** Only the open one is found. */
const section = (name: string) => within(screen.getByRole("region", { name }));

/** The section opens by itself, wherever the Administrator is. */
const refusalIn = async (name: string) =>
  within(await screen.findByRole("region", { name })).findByRole("alert");

function openSection(name: string) {
  fireEvent.click(menuLink(name));
  return section(name);
}

test("there is nothing to save or discard until something differs from what is saved", async () => {
  const { save, discard, type } = await showSettings();
  expect(save.disabled).toBe(true);
  expect(discard()).toBeNull();

  type("Home");
  expect(save.disabled).toBe(false);
  expect(discard()).toBeTruthy();

  type("Varanda");
  expect(save.disabled).toBe(true);
  expect(discard()).toBeNull();
});

test("Discard brings the saved values back", async () => {
  const { name, save, discard, type } = await showSettings();
  const newTab = screen.getByLabelText<HTMLInputElement>("Open Services in a new tab");
  type("Home");
  fireEvent.click(newTab);

  fireEvent.click(screen.getByRole("button", { name: "Discard" }));

  expect(name.value).toBe("Varanda");
  expect(newTab.checked).toBe(false);
  expect(save.disabled).toBe(true);
  expect(discard()).toBeNull();
});

test("says that it is saving, and takes no other action meanwhile", async () => {
  const { save, discard, type } = await showSettings();
  type("Home");

  fireEvent.click(save);

  expect(await screen.findByRole("button", { name: "Saving…" })).toBe(save);
  expect(save.disabled).toBe(true);
  expect(save.getAttribute("aria-busy")).toBe("true");
  expect((discard() as HTMLButtonElement).disabled).toBe(true);
});

test("the changes count as unsaved until every part of them is saved", async () => {
  const server = createServer();
  const { save, discard, type } = await showSettings({
    ...server,
    answer: (path, body) =>
      path === "/api/settings" ? server.answer(path, body) : new Promise(() => {}),
  });
  fireEvent.change(screen.getByLabelText("Seconds between Checks"), { target: { value: "30" } });
  type("Home");

  fireEvent.click(save);
  await screen.findByRole("button", { name: "Saving…" });
  // Time for the answer about the settings to arrive.
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

  expect(screen.getByText("Unsaved changes")).toBeTruthy();
  expect(discard()).toBeTruthy();
});

test("saving sends only what changed", async () => {
  const server = createServer();
  const { save, type } = await showSettings(server);
  type("Home");

  fireEvent.click(save);
  await screen.findByText("Saved");

  expect(server.requests).toEqual(["/api/identity"]);
});

test("a failure at the first request leaves everything to be saved again", async () => {
  const server = createServer();
  server.failures.set("/api/settings", "network-not-private");
  const { name, save } = await showSettings(server);
  changeEverySection();

  fireEvent.click(save);

  const alert = await refusalIn("Access and editing");
  expect(alert.textContent).toBe(
    "Could not save: Access and editing. Only private networks can be opened, such as 192.168.1.0/24. Still to be saved: General, Page, Theme, and Custom code.",
  );
  expect(document.activeElement).toBe(alert);
  expect(screen.getAllByRole("alert")).toEqual([alert]);
  expect(name.value).toBe("Home");
  expect(server.requests).toEqual(["/api/settings"]);

  server.failures.clear();
  fireEvent.click(screen.getByRole("button", { name: "Remove 10.0.0.0/8" }));
  fireEvent.change(screen.getByLabelText("New network"), { target: { value: "192.168.1.0/24" } });
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(save);

  await screen.findByText("Saved");
  expect(server.requests.slice(1)).toEqual([
    "/api/settings",
    "/api/identity",
    "/api/custom-css",
    "/api/theme-choice",
  ]);
});

test("a failure at a middle request keeps what came before it as saved", async () => {
  const server = createServer();
  server.failures.set("/api/images", "image-not-accepted");
  const { save } = await showSettings(server);
  changeEverySection();
  const file = new File(["x"], "logo.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Logo (optional)"), { target: { files: [file] } });

  fireEvent.click(save);

  const alert = await refusalIn("General");
  expect(alert.textContent).toMatch(/^Could not save: General\. This image was not accepted\./);
  expect(alert.textContent).toMatch(/Still to be saved: Theme and Custom code\.$/);

  server.failures.clear();
  fireEvent.click(save);

  await screen.findByText("Saved");
  expect(server.requests).toEqual([
    "/api/settings",
    "/api/images",
    "/api/images",
    "/api/identity",
    "/api/custom-css",
    "/api/theme-choice",
  ]);
});

test("a failure at the last request leaves only that part, also after picking an image", async () => {
  const server = createServer();
  server.failures.set("/api/theme-choice", "unreachable");
  const { name, save, discard } = await showSettings(server);
  changeEverySection();
  const file = new File(["x"], "logo.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Logo (optional)"), { target: { files: [file] } });

  fireEvent.click(save);

  // Nothing is wrong with the section itself, so this stays at the top, always in sight.
  const alert = await within(screen.getByRole("banner")).findByRole("alert");
  expect(alert.textContent).toBe(
    "Could not save: Theme. Varanda could not reach its server. Check that it is running.",
  );
  expect(screen.getByText("Unsaved changes")).toBeTruthy();

  server.failures.clear();
  server.requests.length = 0;
  fireEvent.click(save);
  await screen.findByText("Saved");
  expect(server.requests).toEqual(["/api/theme-choice"]);
  expect(name.value).toBe("Home");
  expect(discard()).toBeNull();
});

test("Discard after a failure goes back to what is saved by now", async () => {
  const server = createServer();
  server.failures.set("/api/theme-choice", "internal-error");
  const { name, save } = await showSettings(server);
  changeEverySection();
  fireEvent.click(save);
  await screen.findByRole("alert");

  fireEvent.click(screen.getByRole("button", { name: "Discard" }));

  expect(name.value).toBe("Home");
  expect(
    openSection("Theme").getByRole<HTMLInputElement>("radio", { name: "Morning" }).checked,
  ).toBe(true);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(save.disabled).toBe(true);
});

test("typing while it saves neither hides a failure nor is lost", async () => {
  const server = createServer();
  server.failures.set("/api/identity", "internal-error");
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { name, save, type } = await showSettings({
    ...server,
    answer: (path, body) => held.then(() => server.answer(path, body)),
  });
  type("Home");

  fireEvent.click(save);
  await screen.findByRole("button", { name: "Saving…" });
  type("Beach house");
  expect(save.disabled).toBe(true);
  release();

  expect((await screen.findByRole("alert")).textContent).toMatch(/^Could not save: General\./);
  expect(name.value).toBe("Beach house");
});

test("with an invalid value, Save stays clickable and does not save", async () => {
  const { save, type } = await showSettings();
  type("   ");
  expect(save.disabled).toBe(false);

  fireEvent.click(save);

  expect(screen.queryByRole("button", { name: "Saving…" })).toBeNull();
});

test("the unsaved state stays visible and is announced in a polite live region", async () => {
  const { type } = await showSettings();
  const live = screen.getByRole("banner").querySelector('[aria-live="polite"]');
  expect(live).toBeTruthy();
  expect(live?.textContent).toBe("");

  type("Home");

  expect(live?.textContent).toBe("Unsaved changes");
  expect(live?.className).not.toContain("sr-only");
  expect(live?.closest(".varanda-bar-note")).toBeTruthy();
  const discard = screen.getByRole("button", { name: "Discard" });
  expect(discard.closest(".varanda-bar-note")).toBeTruthy();
  expect(discard.textContent).toBe("Discard");

  fireEvent.click(discard);
  expect(live?.textContent).toBe("");
});

test("says that custom Themes need no saving, and names unsaved sections before an Export", async () => {
  const { type } = await showSettings();
  expect(
    screen.getByText("Themes you create, import, edit or delete here are saved immediately."),
  ).toBeTruthy();

  type("Home");
  openSection("Export and Import");

  expect(
    screen.getByText("Save or discard your changes in General before exporting or importing."),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Go to General" }));
  expect(openRegions()).toEqual(["General"]);
});

const openRegions = () =>
  within(screen.getByRole("main"))
    .queryAllByRole("region")
    .map((region) => region.getAttribute("aria-labelledby"))
    .map((id) => id && document.getElementById(id)?.textContent);

test("shows one section at a time, each at its own address", async () => {
  const { address } = await showSettings();
  const nav = screen.getByRole("navigation", { name: "Sections" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual([
    "General",
    "Page",
    "Theme",
    "Integrations",
    "Access and editing",
    "Custom code",
    "Export and Import",
  ]);
  expect(openRegions()).toEqual(["General"]);
  expect(address()).toBe("/settings");

  openSection("Access and editing");

  expect(openRegions()).toEqual(["Access and editing"]);
  expect(address()).toBe("/settings/access");
  expect(menuLink("Access and editing").getAttribute("aria-current")).toBe("page");
  expect(menuLink("General").getAttribute("aria-current")).toBeNull();
});

test("an address opens its section, and an unknown one leads to the Settings", async () => {
  const { address } = await showSettings(undefined, undefined, ["/settings/code"]);
  expect(openRegions()).toEqual(["Custom code"]);
  expect(address()).toBe("/settings/code");
  cleanup();

  const unknown = await showSettings(undefined, undefined, ["/settings/nothing"]);
  expect(openRegions()).toEqual(["General"]);
  expect(unknown.address()).toBe("/settings");
});

test("choosing a section leads to its title, from the top, also when it is already open", async () => {
  await showSettings();
  const scrollTo = vi.spyOn(window, "scrollTo");

  for (const name of ["Theme", "Theme"]) {
    menuLink(name).focus();
    openSection(name);
    expect(document.activeElement).toBe(screen.getByRole("heading", { name }));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  }
  expect(scrollTo).toHaveBeenCalledTimes(2);
  scrollTo.mockRestore();
});

test("moving between sections never asks and loses nothing, and leaving still asks", async () => {
  const { name, type, router, address } = await showSettings(undefined, undefined, [
    "/",
    "/settings",
  ]);
  type("Home");
  openSection("Access and editing");
  fireEvent.change(screen.getByLabelText("New network"), { target: { value: "10.0" } });
  openSection("Export and Import");
  openSection("General");

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(name.value).toBe("Home");
  expect(screen.getByLabelText<HTMLInputElement>("New network").value).toBe("10.0");

  // The sections left no trace in the history, so this leaves the Settings at once.
  await act(() => router.navigate(-1));

  expect(screen.getByRole("dialog", { name: "Leave without saving the changes?" })).toBeTruthy();
  expect(address()).toBe("/settings/general");
});

/** What the top says, and where its arrow leads. */
const topTitle = () => within(screen.getByRole("banner")).getByRole("heading", { level: 2 });
const backToSections = () => screen.getByRole("link", { name: "Back to the sections" });
const sectionMenu = () => screen.queryByRole("navigation", { name: "Sections" });

test("on narrow screens, shows the list of sections or one of them", async () => {
  isWide = false;
  const { address } = await showSettings();
  expect(sectionMenu()).toBeTruthy();
  expect(openRegions()).toEqual([]);
  expect(topTitle().textContent).toBe("Settings");
  expect(screen.getByRole("link", { name: "Back to the page" })).toBeTruthy();
  expect(screen.queryByRole("link", { current: "page" })).toBeNull();

  openSection("Access and editing");

  expect(address()).toBe("/settings/access");
  expect(sectionMenu()).toBeNull();
  expect(openRegions()).toEqual(["Access and editing"]);
  expect(topTitle().textContent).toBe("Access and editing");
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { name: "Access and editing", level: 3 }),
  );
  expect(screen.queryByRole("link", { name: "Back to the page" })).toBeNull();
});

test("on narrow screens, the arrow and the back gesture lead from a section to the list", async () => {
  isWide = false;
  const { type, router, address } = await showSettings(undefined, undefined, ["/", "/settings"]);
  type("Home");

  openSection("Theme");
  await act(() => router.navigate(-1));
  expect(address()).toBe("/settings");
  expect(document.activeElement).toBe(menuLink("Theme"));

  openSection("Page");
  await act(async () => fireEvent.click(backToSections()));
  expect(address()).toBe("/settings");
  expect(document.activeElement).toBe(menuLink("Page"));
  expect(menuLink("General").textContent).toBe("General (not saved)");
  expect(screen.queryByRole("dialog")).toBeNull();

  // The arrow left nothing behind in the history, so the Page is one step away.
  await act(() => router.navigate(-1));
  expect(screen.getByRole("dialog", { name: "Leave without saving the changes?" })).toBeTruthy();
});

test("on narrow screens, the arrow leads to the list also from an address opened directly", async () => {
  isWide = false;
  const { router, address } = await showSettings(undefined, undefined, ["/", "/settings/code"]);

  await act(async () => fireEvent.click(backToSections()));
  expect(address()).toBe("/settings");
  expect(sectionMenu()).toBeTruthy();

  await act(() => router.navigate(-1));
  expect(address()).toBe("/");
});

test("on narrow screens, Save opens the section of an invalid value from the list", async () => {
  isWide = false;
  const { save, type, router, address } = await showSettings();
  type("   ");

  save.click();
  expect(openRegions()).toEqual(["General"]);
  expect(topTitle().textContent).toBe("General");

  await act(() => router.navigate(-1));
  expect(address()).toBe("/settings");
});

test("on narrow screens, a refusal opens its section from the list", async () => {
  isWide = false;
  const server = createServer();
  server.failures.set("/api/settings", "network-not-private");
  const { save, router, address } = await showSettings(server);
  fireEvent.change(screen.getByLabelText("New network"), { target: { value: "10.0.0.0/8" } });

  fireEvent.click(save);
  const alert = await refusalIn("Access and editing");
  expect(document.activeElement).toBe(alert);

  // Going back to the list is not undone, although the refusal is still there.
  await act(() => router.navigate(-1));
  expect(address()).toBe("/settings");
  expect(sectionMenu()).toBeTruthy();
});

test("resizing keeps the section, what was typed and what is unsaved", async () => {
  const { name, type, discard, router, address } = await showSettings();
  type("Home");
  name.focus();

  resize(false);
  expect(openRegions()).toEqual(["General"]);
  expect(topTitle().textContent).toBe("General");
  expect(document.activeElement).toBe(name);
  expect(name.value).toBe("Home");
  expect(discard()).toBeTruthy();

  await act(() => router.navigate(-1));
  expect(address()).toBe("/settings");
  openSection("Theme");
  resize(true);
  expect(openRegions()).toEqual(["Theme"]);
  expect(topTitle().textContent).toBe("Settings");
  expect(menuLink("Theme").getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Back to the page" })).toBeTruthy();

  // Still one step from the list, after moving on the wide screen.
  openSection("Custom code");
  resize(false);
  expect(openRegions()).toEqual(["Custom code"]);
  await act(async () => fireEvent.click(backToSections()));
  expect(address()).toBe("/settings");
  expect(router.state.historyAction).toBe("POP");
});

test("the back gesture closes an open window before it leaves the section", async () => {
  isWide = false;
  const { router, address } = await showSettings();
  fireEvent.click(openSection("Custom code").getByRole("button", { name: "Add CSS" }));

  await act(() => router.navigate(-1));
  expect(address()).toBe("/settings/code");
  expect(openRegions()).toEqual(["Custom code"]);
  expect(screen.queryByRole("dialog")).toBeNull();

  await act(() => router.navigate(-1));
  expect(address()).toBe("/settings");
});

test("the menu marks the sections with unsaved changes", async () => {
  await showSettings(createServer());
  const marked = () =>
    within(screen.getByRole("navigation", { name: "Sections" }))
      .queryAllByRole("link", { name: /\(not saved\)$/ })
      .map((link) => link.textContent);
  expect(marked()).toEqual([]);

  changeEverySection();
  expect(marked()).toEqual([
    "General (not saved)",
    "Page (not saved)",
    "Theme (not saved)",
    "Access and editing (not saved)",
    "Custom code (not saved)",
  ]);

  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByText("Saved");
  expect(marked()).toEqual([]);
});

test("the menu marks what is typed in a window and not applied yet", async () => {
  await showSettings();
  const isMarked = (name: string) => menuLink(name).textContent === `${name} (not saved)`;

  fireEvent.click(openSection("Custom code").getByRole("button", { name: "Add CSS" }));
  expect(isMarked("Custom code")).toBe(false);
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "a {}" } });
  expect(isMarked("Custom code")).toBe(true);
  expect(isMarked("Theme")).toBe(false);
  act(() => screen.getByRole<HTMLDialogElement>("dialog", { name: "CSS" }).close());
  expect(isMarked("Custom code")).toBe(false);

  fireEvent.click(openSection("Theme").getByRole("button", { name: "Create a Theme" }));
  fireEvent.change(screen.getByLabelText("Theme name"), { target: { value: "Ocean" } });
  expect(isMarked("Theme")).toBe(true);
});

test("Save opens the section of the first invalid field before the browser looks for it", async () => {
  const { save, type, address } = await showSettings();
  type("   ");
  fireEvent.change(screen.getByLabelText("New proxy"), { target: { value: "home" } });
  openSection("Export and Import");

  save.click();
  expect(openRegions()).toEqual(["General"]);

  type("Varanda");
  openSection("Export and Import");
  save.click();
  expect(openRegions()).toEqual(["Access and editing"]);
  expect(address()).toBe("/settings/access");
  expect(screen.getByText("I use a reverse proxy").closest("details")?.open).toBe(true);
});

test("a refusal waits for an open window, which would vanish with its section", async () => {
  const server = createServer();
  server.failures.set("/api/settings", "network-not-private");
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { save } = await showSettings({
    ...server,
    answer: (path, body) => held.then(() => server.answer(path, body)),
  });
  fireEvent.change(screen.getByLabelText("New network"), { target: { value: "10.0.0.0/8" } });
  fireEvent.click(save);
  fireEvent.click(openSection("Custom code").getByRole("button", { name: "Add CSS" }));
  release();
  await screen.findByRole("button", { name: "Save" });
  expect(openRegions()).toEqual(["Custom code"]);

  act(() => screen.getByRole<HTMLDialogElement>("dialog", { name: "CSS" }).close());

  const alert = section("Access and editing").getByRole("alert");
  expect(document.activeElement).toBe(alert);
});

test("opens the Theme dialog and delete confirmation outside the settings form", async () => {
  const server = createServer();
  await showSettings(server);

  fireEvent.click(openSection("Theme").getByRole("button", { name: "Create a Theme" }));
  const createDialog = screen.getByRole("dialog", { name: "Create a Theme" });
  expect(createDialog.closest("form")).toBeNull();
  fireEvent.change(within(createDialog).getByLabelText("Theme name"), {
    target: { value: "Cyberpunk" },
  });
  fireEvent.click(within(createDialog).getByRole("button", { name: "Save Theme" }));

  const radio = await section("Theme").findByRole<HTMLInputElement>("radio", { name: "Cyberpunk" });
  fireEvent.click(radio);
  expect(radio.checked).toBe(true);

  fireEvent.click(section("Theme").getByRole("button", { name: "Delete Cyberpunk" }));
  const confirmDialog = screen.getByRole<HTMLDialogElement>("dialog", {
    name: "Delete Cyberpunk?",
  });
  expect(confirmDialog.closest("form")).toBeNull();
  expect(within(confirmDialog).getByRole("button", { name: "Delete" })).toBeTruthy();
  // jsdom does not submit `<form method="dialog">`, so close with the confirm button's value.
  await act(async () => {
    confirmDialog.close("confirm");
  });

  await screen.findByRole("radio", { name: "Morning", checked: true });
  expect(section("Theme").queryByRole("radio", { name: "Cyberpunk" })).toBeNull();
});

test("code over the limit blocks Save, and each language is counted by itself", async () => {
  const server = createServer();
  const { save } = await showSettings(server);
  // jsdom validates the form despite `formNoValidate`, so it is submitted directly.
  const apply = () => {
    const form = screen.getByLabelText("Code").closest("form");
    if (form) fireEvent.submit(form);
  };
  const write = (name: string, length: number) => {
    fireEvent.click(screen.getByRole("button", { name }));
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "a".repeat(length) } });
    apply();
  };

  openSection("Custom code");
  write("Edit First", maximumCodeLength);
  fireEvent.click(screen.getByRole("button", { name: "Add JavaScript" }));
  apply();
  write("Edit JavaScript 1", maximumCodeLength);
  openSection("General");
  await act(async () => fireEvent.click(save));

  // "Second" takes CSS over the limit.
  const error = screen.getByRole("alert");
  expect(error.textContent).toMatch(/All CSS together is over the limit/);
  expect(document.activeElement).toBe(error);
  expect(server.requests).toEqual([]);
});

test("asks before leaving with code typed that was not applied", async () => {
  await showSettings();
  const isLeaveBlocked = () => !fireEvent(window, new Event("beforeunload", { cancelable: true }));

  openSection("Custom code");
  fireEvent.click(screen.getByRole("button", { name: "Add CSS" }));
  expect(isLeaveBlocked()).toBe(false);
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "a {}" } });
  expect(isLeaveBlocked()).toBe(true);
});

test("uses translated image pickers and shows the logo or Varanda symbol as the favicon preview", async () => {
  await showSettings();
  const identity = section("General");
  const logoField = identity
    .getByLabelText<HTMLInputElement>("Logo (optional)")
    .closest<HTMLElement>(".varanda-field");
  const faviconField = identity
    .getByLabelText<HTMLInputElement>("Favicon (optional)")
    .closest<HTMLElement>(".varanda-field");
  if (!logoField || !faviconField) throw new Error("Expected Logo and Favicon fields");

  // Without a logo or favicon, both show Varanda's symbol and "Choose image".
  expect(within(logoField).getByRole("button", { name: "Choose image" })).toBeTruthy();
  expect(within(faviconField).getByRole("button", { name: "Choose image" })).toBeTruthy();
  expect(logoField.querySelector("svg")).toBeTruthy();
  expect(faviconField.querySelector("svg")).toBeTruthy();
  expect(faviconField.querySelector("img")).toBeNull();

  // Picking a logo updates both previews, shows its file name, and switches only Logo to "Replace image".
  const logoFile = new File(["x"], "homelab-logo.svg", { type: "image/svg+xml" });
  fireEvent.change(identity.getByLabelText("Logo (optional)"), { target: { files: [logoFile] } });

  expect(within(logoField).getByRole("button", { name: "Replace image" })).toBeTruthy();
  expect(within(logoField).getByText("homelab-logo.svg")).toBeTruthy();
  expect(within(faviconField).getByRole("button", { name: "Choose image" })).toBeTruthy();
  expect(faviconField.querySelector("img")?.getAttribute("src")).toBe("blob:picked");
  expect(within(faviconField).queryByRole("button", { name: "Remove Favicon" })).toBeNull();

  // Picking a favicon replaces its preview and shows "Replace image" and Remove.
  const faviconFile = new File(["y"], "tab-icon.png", { type: "image/png" });
  fireEvent.change(identity.getByLabelText("Favicon (optional)"), {
    target: { files: [faviconFile] },
  });

  expect(within(faviconField).getByRole("button", { name: "Replace image" })).toBeTruthy();
  expect(within(faviconField).getByText("tab-icon.png")).toBeTruthy();
  expect(within(faviconField).getByRole("button", { name: "Remove Favicon" })).toBeTruthy();
});

test("labels optional fields and shows the check interval range", async () => {
  await showSettings();
  const interval = screen.getByLabelText<HTMLInputElement>("Seconds between Checks");
  expect(interval.className).toContain("max-w-36");
  const helpId = interval.getAttribute("aria-describedby");
  expect(helpId && document.getElementById(helpId)?.textContent).toBe(
    "Between 10 and 3600 seconds.",
  );
  expect(screen.getByLabelText("Logo (optional)")).toBeTruthy();
  expect(screen.getByLabelText("Favicon (optional)")).toBeTruthy();
  expect(screen.getByText("I use a reverse proxy").closest("details")?.open).toBe(false);
});

test("a network left in its field is unsaved, and Save adds it to the list", async () => {
  const server = createServer();
  const { save, discard } = await showSettings(server);
  openSection("Access and editing");
  const field = screen.getByLabelText<HTMLInputElement>("New network");
  fireEvent.change(field, { target: { value: "10.0.0.5" } });
  expect(discard()).toBeTruthy();

  fireEvent.click(save);
  await screen.findByText("Saved");

  expect(server.settings().openNetworks).toEqual(["10.0.0.5"]);
  expect(screen.getByRole("button", { name: "Remove 10.0.0.5" })).toBeTruthy();
  expect(field.value).toBe("");
});

test("Discard empties the field of a network too", async () => {
  await showSettings();
  openSection("Access and editing");
  const field = screen.getByLabelText<HTMLInputElement>("New network");
  fireEvent.change(field, { target: { value: "home" } });
  fireEvent.click(screen.getByRole("button", { name: "Add network" }));
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));

  expect(field.value).toBe("");
  expect(screen.queryByRole("alert")).toBeNull();
});

const newTheme = () => screen.getByRole("dialog", { name: "Create a Theme" });

/** Creates a Theme called Ocean with Save & use now. */
function createAndUse() {
  fireEvent.click(openSection("Theme").getByRole("button", { name: "Create a Theme" }));
  fireEvent.change(within(newTheme()).getByLabelText("Theme name"), { target: { value: "Ocean" } });
  fireEvent.click(within(newTheme()).getByRole("button", { name: "Save & use now" }));
}

const themeRadio = (name: string) => section("Theme").findByRole("radio", { name, checked: true });

test("Save & use now saves the new Theme and its choice, and no other change", async () => {
  const server = createServer();
  const { name, save, type } = await showSettings(server);
  type("Home");
  fireEvent.click(openSection("Theme").getByRole("radio", { name: "Night" }));

  createAndUse();

  await themeRadio("Ocean");
  expect(server.requests).toEqual(["/api/themes", "/api/theme-choice"]);
  expect(server.appearance().choice).toEqual({
    ...savedAppearance.choice,
    themeId: server.appearance().themes[0]?.id,
  });
  expect(name.value).toBe("Home");
  expect(save.disabled).toBe(false);

  fireEvent.click(save);
  await screen.findByText("Saved");
  expect(server.requests.slice(2)).toEqual(["/api/identity"]);
});

test("Save & use now leaves nothing to save when nothing else changed", async () => {
  const { save, discard } = await showSettings(createServer());

  createAndUse();

  await themeRadio("Ocean");
  expect(save.disabled).toBe(true);
  expect(discard()).toBeNull();
});

test("when the new Theme cannot be chosen, it is kept and the choice stays", async () => {
  const server = createServer();
  server.failures.set("/api/theme-choice", "internal-error");
  await showSettings(server);

  createAndUse();

  expect((await within(newTheme()).findByRole("alert")).textContent).toMatch(
    /^The Theme was saved, but could not be used\. /,
  );
  expect(section("Theme").getByRole<HTMLInputElement>("radio", { name: "Ocean" }).checked).toBe(
    false,
  );

  server.failures.clear();
  fireEvent.click(within(newTheme()).getByRole("button", { name: "Save & use now" }));

  await themeRadio("Ocean");
  expect(server.requests).toEqual(["/api/themes", "/api/theme-choice", "/api/theme-choice"]);
});

test("Save & use now is not offered while the Theme changes with the time", async () => {
  await showSettings();
  fireEvent.click(
    openSection("Theme").getByRole("checkbox", { name: "Change with the time of day" }),
  );

  fireEvent.click(openSection("Theme").getByRole("button", { name: "Create a Theme" }));

  expect(within(newTheme()).queryByRole("button", { name: "Save & use now" })).toBeNull();
});

test("Save & use now is not offered until the end of changing with the time is saved", async () => {
  const changing = {
    ...savedAppearance,
    choice: { ...savedAppearance.choice, changesWithTime: true },
  };
  await showSettings(undefined, changing);
  fireEvent.click(
    openSection("Theme").getByRole("checkbox", { name: "Change with the time of day" }),
  );

  fireEvent.click(openSection("Theme").getByRole("button", { name: "Create a Theme" }));

  expect(within(newTheme()).queryByRole("button", { name: "Save & use now" })).toBeNull();
});

test("Save & use now is not offered when editing a Theme", async () => {
  const look = builtInThemes.night.look;
  const own = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "Sea",
    ...look,
    background: { kind: "color" as const, color: "#112233" },
  };
  await showSettings(undefined, { ...savedAppearance, themes: [own] });

  fireEvent.click(openSection("Theme").getByRole("button", { name: "Edit Sea" }));

  expect(screen.getByRole("button", { name: "Save Theme" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Save & use now" })).toBeNull();
});

const themeFile = {
  themeFormat: 1,
  theme: { name: "Ocean", ...builtInThemes.night.look },
};

function importTheme(content: string) {
  const file = new File([content], "theme.json", { type: "application/json" });
  openSection("Theme");
  const input = screen
    .getByRole("region", { name: "Theme" })
    .querySelector<HTMLInputElement>('input[type="file"]');
  if (input) fireEvent.change(input, { target: { files: [file] } });
}

test("importing a Theme adds it, without choosing it or losing other changes", async () => {
  const server = createServer();
  const { name, type } = await showSettings(server);
  type("Not saved");

  importTheme(JSON.stringify(themeFile));

  expect((await section("Theme").findByRole("status")).textContent).toBe("Ocean was added.");
  expect(section("Theme").getByRole<HTMLInputElement>("radio", { name: "Ocean" }).checked).toBe(
    false,
  );
  expect(server.requests).toEqual(["/api/themes/import"]);
  expect(name.value).toBe("Not saved");

  importTheme("{ broken");
  await section("Theme").findByRole("alert");
  expect(section("Theme").queryByRole("status")).toBeNull();
});

test.each([
  ["wrong", "{ broken", /^This file is not a complete Varanda Theme/],
  ["too new", '{ "themeFormat": 2 }', /^This Theme comes from a newer version of Varanda/],
  ["too large", " ".repeat(maximumThemeFileBytes + 1), /^This file is too large/],
])("a %s Theme file is refused before it is sent", async (_problem, content, message) => {
  const server = createServer();
  await showSettings(server);

  importTheme(content);

  expect((await section("Theme").findByRole("alert")).textContent).toMatch(message);
  expect(server.requests).toEqual([]);
});

test("chooses status check presets and Integration update interval together in Page, and saves with the single Save", async () => {
  const server = createServer();
  const { address } = await showSettings(server);

  const pageSection = openSection("Page");
  expect(address()).toBe("/settings/page");

  fireEvent.click(pageSection.getByRole("button", { name: "2 min" }));
  expect(pageSection.getByLabelText<HTMLInputElement>("Seconds between Checks").value).toBe("120");

  const interval = pageSection.getByRole("group", { name: "Integration update interval" });
  const chosen = () => within(interval).getByRole<HTMLInputElement>("radio", { checked: true });
  expect(chosen().parentElement?.textContent).toBe("30 s");

  fireEvent.click(within(interval).getByRole("radio", { name: "5 min" }));
  expect(menuLink("Page").textContent).toBe("Page (not saved)");
  expect(menuLink("Integrations").textContent).toBe("Integrations");

  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));

  expect(server.settings().checkIntervalInSeconds).toBe(120);
  expect(server.settings().integrationIntervalInSeconds).toBe(300);
  expect(menuLink("Page").textContent).toBe("Page");
});

test("views and duplicates a ready-made Integration without losing unsaved Settings", async () => {
  const server = createServer(savedAppearance, [builtInIntegration]);
  const { name, type } = await showSettings(server);
  type("Not saved");

  const integrationsSection = openSection("Integrations");
  fireEvent.click(await integrationsSection.findByRole("button", { name: "View Jellyfin" }));

  const dialog = screen.getByRole("dialog", { name: "Jellyfin" });
  expect(within(dialog).getByText(/Varanda · 10\.10\.0/)).toBeTruthy();
  expect(within(dialog).getByText("/Items/Counts")).toBeTruthy();

  fireEvent.click(within(dialog).getByRole("button", { name: "Duplicate" }));

  expect((await integrationsSection.findByRole("status")).textContent).toBe(
    "Jellyfin copy was added.",
  );
  expect(server.requests).toEqual(["/api/integrations/jellyfin/duplicate"]);
  expect(name.value).toBe("Not saved");
});

test("edits a custom Integration in a form of its own, which guards what was not saved", async () => {
  const server = createServer(savedAppearance, [builtInIntegration, customIntegration]);
  const { router } = await showSettings(server, savedAppearance, ["/", "/settings/integrations"]);
  const integrationsSection = section("Integrations");
  fireEvent.click(await integrationsSection.findByRole("button", { name: "Edit My Media" }));
  const form = within(screen.getByRole("dialog", { name: "Edit My Media" }));
  expect(menuLink("Integrations").textContent).toBe("Integrations");

  fireEvent.change(form.getByLabelText("Integration name"), { target: { value: "Our Media" } });
  expect(menuLink("Integrations").textContent).toBe("Integrations (not saved)");
  await act(() => router.navigate("/"));
  expect(screen.getByRole("dialog", { name: "Leave without saving the changes?" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));

  await act(async () => fireEvent.click(form.getByRole("button", { name: "Save Integration" })));
  expect(await integrationsSection.findByText("Our Media")).toBeTruthy();
  expect(screen.queryByRole("dialog", { name: "Edit My Media" })).toBeNull();
  expect(server.requests).toEqual([`/api/integrations/${customIntegration.id}`]);
});

test("deletes an unused custom Integration after confirmation", async () => {
  const server = createServer(savedAppearance, [builtInIntegration, customIntegration]);
  await showSettings(server);

  const integrationsSection = openSection("Integrations");
  fireEvent.click(await integrationsSection.findByRole("button", { name: "Delete My Media" }));

  const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Delete My Media?" });
  expect(within(dialog).getByRole("button", { name: "Delete" })).toBeTruthy();
  // jsdom does not submit `<form method="dialog">`, so close with the confirm button's value.
  await act(async () => {
    dialog.close("confirm");
  });

  expect(server.requests).toEqual([`/api/integrations/${customIntegration.id}`]);
  expect(server.integrations().map(({ id }) => id)).toEqual(["jellyfin"]);
});

test("keeps Delete disabled and names the Services using a custom Integration", async () => {
  const server = createServer(savedAppearance, [builtInIntegration, customIntegration]);
  const pageWithUsage: Page = {
    width: "normal",
    header: defaultHeader,
    blocks: [
      {
        kind: "group",
        id: "00000000-0000-4000-8000-000000000001",
        name: "Media",
        columns: 6,
        isCollapsible: false,
        background: null,
        hasNameBackground: true,
        serviceSurface: {},
        services: [
          {
            id: "00000000-0000-4000-8000-000000000002",
            name: "Cinema",
            url: "https://cinema.local",
            icon: null,
            hasIconBackground: false,
            isShortcut: false,
            shownAs: "banner",
            size: null,
            surface: {},
            isChecked: false,
            checkAddress: null,
            acceptsInvalidCertificate: false,
            integration: {
              integrationId: customIntegration.id,
              key: { kind: "none" },
              credentials: {},
              extraFields: {},
              hiddenFigures: [],
              hidesList: false,
            },
          },
        ],
      },
    ],
  };
  await showSettings(server, savedAppearance, ["/settings/integrations"], pageWithUsage);

  const integrationsSection = section("Integrations");
  const deleteButton = await integrationsSection.findByRole<HTMLButtonElement>("button", {
    name: "Delete My Media",
  });
  expect(deleteButton.disabled).toBe(true);
  const explanationId = deleteButton.getAttribute("aria-describedby");
  expect(explanationId).toBeTruthy();
  expect(document.getElementById(explanationId ?? "")?.textContent).toBe(
    "Cannot be deleted while used by Cinema.",
  );
});

test("imports an Integration File only after accepting the security review dialog", async () => {
  const server = createServer(savedAppearance, [builtInIntegration]);
  await showSettings(server, savedAppearance, ["/settings/integrations"]);

  const integrationsSection = section("Integrations");
  const importButton = await integrationsSection.findByRole("button", {
    name: "Import Integration File",
  });
  const input = importButton.nextElementSibling as HTMLInputElement;

  const validFile = {
    integrationFormat: 1,
    name: "Jellyfin",
    key: { kind: "header", name: "X-Emby-Token", pattern: "Bearer {key}" },
    extraFields: [],
    routes: [{ name: "counts", path: "/Items/Counts" }],
    figures: [
      { id: "movies", description: "Movies", expression: "counts.MovieCount", unit: "number" },
    ],
  };

  fireEvent.change(input, {
    target: {
      files: [new File([JSON.stringify(validFile)], "jellyfin.json", { type: "application/json" })],
    },
  });

  const dialog = await screen.findByRole("dialog", { name: "Review Integration File" });
  expect(within(dialog).getByText(/It will be saved as Jellyfin 2/)).toBeTruthy();
  expect(within(dialog).getByText("/Items/Counts")).toBeTruthy();
  expect(within(dialog).getByText(/cannot tell whether a GET route/)).toBeTruthy();
  expect(server.requests).toEqual([]);

  // Canceling discards with zero writes or network calls.
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog", { name: "Review Integration File" })).toBeNull();
  expect(server.requests).toEqual([]);

  // Re-importing and accepting saves as Imported.
  fireEvent.change(input, {
    target: {
      files: [new File([JSON.stringify(validFile)], "jellyfin.json", { type: "application/json" })],
    },
  });
  const reviewAgain = await screen.findByRole("dialog", { name: "Review Integration File" });
  await act(async () => {
    fireEvent.click(within(reviewAgain).getByRole("button", { name: "Import Integration" }));
  });

  expect(server.requests).toEqual(["/api/integrations/import"]);
  expect((await integrationsSection.findByRole("status")).textContent).toBe(
    "Jellyfin 2 was imported.",
  );
  expect(integrationsSection.getByText("Imported")).toBeTruthy();
});

test("refuses invalid Integration Files before opening the review dialog", async () => {
  const server = createServer(savedAppearance, [builtInIntegration]);
  await showSettings(server, savedAppearance, ["/settings/integrations"]);

  const integrationsSection = section("Integrations");
  const importButton = await integrationsSection.findByRole("button", {
    name: "Import Integration File",
  });
  const input = importButton.nextElementSibling as HTMLInputElement;

  fireEvent.change(input, {
    target: {
      files: [
        new File([JSON.stringify({ integrationFormat: 99, name: "Future" })], "future.json", {
          type: "application/json",
        }),
      ],
    },
  });

  expect((await integrationsSection.findByRole("alert")).textContent).toContain(
    "comes from a newer version of Varanda",
  );
  expect(screen.queryByRole("dialog", { name: "Review Integration File" })).toBeNull();
  expect(server.requests).toEqual([]);
});
