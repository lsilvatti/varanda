import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  type Appearance,
  defaultHeader,
  defaultIdentity,
  type ErrorCode,
  maximumCodeLength,
  maximumThemeFileBytes,
  type Settings,
} from "@varanda/contract";
import { act } from "react";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { builtInThemes } from "../theme/built-in-themes.ts";
import { SettingsScreen } from "./settings-screen.tsx";

window.matchMedia ??= () => ({ matches: false }) as MediaQueryList;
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
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const savedSettings: Settings = {
  checkIntervalInSeconds: 60,
  searchEngine: "google",
  opensInNewTab: false,
  temperatureUnit: "celsius",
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

/** Keeps what is saved, as the real one does, except by the paths in `failures`. */
function createServer(initial = savedAppearance) {
  let settings = savedSettings;
  let appearance = initial;
  const failures = new Map<string, ErrorCode | "unreachable">();
  const requests: string[] = [];

  function save(path: string, method: string | undefined, body: BodyInit | null | undefined) {
    if (path === "/api/images") return { id: imageId };
    if (method === "DELETE" && path.startsWith("/api/themes/")) {
      const id = path.slice("/api/themes/".length);
      appearance = { ...appearance, themes: appearance.themes.filter((theme) => theme.id !== id) };
      return appearance;
    }
    const values = JSON.parse(String(body));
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

  return { failures, requests, answer, settings: () => settings, appearance: () => appearance };
}

type Server = ReturnType<typeof createServer>;

/** Without a server that answers, saving never ends, so the screen can be looked at meanwhile. */
async function showSettings(server?: Server, appearance = savedAppearance) {
  const read: Record<string, unknown> = {
    "/api/access": { state: "administrator" },
    "/api/page": { width: "normal", header: defaultHeader, blocks: [] },
    "/api/settings": savedSettings,
    "/api/appearance": appearance,
  };
  vi.stubGlobal("fetch", (path: string, { method, body }: RequestInit) => {
    if (method === "GET" && path in read) return Promise.resolve(Response.json(read[path]));
    if (method !== "GET" && server) return server.answer(path, body, method);
    return new Promise<Response>(() => {});
  });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={createMemoryRouter([{ path: "*", element: <SettingsScreen /> }])} />
    </QueryClientProvider>,
  );
  const name = await screen.findByLabelText<HTMLInputElement>("Installation name");
  const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
  const discard = () => screen.queryByRole("button", { name: "Discard" });
  const type = (value: string) => fireEvent.change(name, { target: { value } });
  return { name, save, discard, type };
}

/** Changes a value in every section, and so in every request that saving takes. */
function changeEverySection() {
  const change = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  change("Installation name", "Home");
  change("Seconds between Checks", "30");
  change("New network", "10.0.0.0/8");
  fireEvent.click(screen.getByRole("radio", { name: "Night" }));
  fireEvent.click(screen.getByRole("button", { name: "Move Second up" }));
}

const section = (name: string) => within(screen.getByRole("region", { name }));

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

  const alert = await section("Access without login").findByRole("alert");
  expect(alert.textContent).toBe(
    "Could not save: Access without login. Only private networks can be opened, such as 192.168.1.0/24. Still to be saved: Name and logo, General, Theme, and Custom code.",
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

  const alert = await section("Name and logo").findByRole("alert");
  expect(alert.textContent).toMatch(
    /^Could not save: Name and logo\. This image was not accepted\./,
  );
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
  expect(screen.getByRole<HTMLInputElement>("radio", { name: "Morning" }).checked).toBe(true);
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

  expect((await screen.findByRole("alert")).textContent).toMatch(
    /^Could not save: Name and logo\./,
  );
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

test("says that custom Themes need no saving, and what to do before an Export", async () => {
  const { type } = await showSettings();
  expect(
    screen.getByText("Themes you create, import, edit or delete here are saved immediately."),
  ).toBeTruthy();

  type("Home");

  expect(screen.getByText("Save or discard your changes first.")).toBeTruthy();
});

test("lists jump links to all six sections, moves focus, and does not trigger the leave warning", async () => {
  const { type } = await showSettings();
  type("Home");

  const nav = screen.getByRole("navigation", { name: "Sections" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual([
    "Name and logo",
    "General",
    "Access without login",
    "Theme",
    "Custom code",
    "Export and Import",
  ]);

  const exportSection = screen.getByRole("region", { name: "Export and Import" });
  fireEvent.click(within(nav).getByRole("link", { name: "Export and Import" }));

  expect(document.activeElement).toBe(exportSection);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("opens the Theme dialog and delete confirmation outside the settings form", async () => {
  const server = createServer();
  await showSettings(server);

  fireEvent.click(section("Theme").getByRole("button", { name: "Create a Theme" }));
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

  write("Edit First", maximumCodeLength);
  fireEvent.click(screen.getByRole("button", { name: "Add JavaScript" }));
  apply();
  write("Edit JavaScript 1", maximumCodeLength);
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

  fireEvent.click(screen.getByRole("button", { name: "Add CSS" }));
  expect(isLeaveBlocked()).toBe(false);
  fireEvent.change(screen.getByLabelText("Code"), { target: { value: "a {}" } });
  expect(isLeaveBlocked()).toBe(true);
});

test("uses translated image pickers and shows the logo or Varanda symbol as the favicon preview", async () => {
  await showSettings();
  const identity = section("Name and logo");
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
  expect(screen.getByRole("heading", { name: "Trusted proxies (optional)" })).toBeTruthy();
});

test("a network left in its field is unsaved, and Save adds it to the list", async () => {
  const server = createServer();
  const { save, discard } = await showSettings(server);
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
  fireEvent.click(section("Theme").getByRole("button", { name: "Create a Theme" }));
  fireEvent.change(within(newTheme()).getByLabelText("Theme name"), { target: { value: "Ocean" } });
  fireEvent.click(within(newTheme()).getByRole("button", { name: "Save & use now" }));
}

const themeRadio = (name: string) => section("Theme").findByRole("radio", { name, checked: true });

test("Save & use now saves the new Theme and its choice, and no other change", async () => {
  const server = createServer();
  const { name, save, type } = await showSettings(server);
  type("Home");
  fireEvent.click(screen.getByRole("radio", { name: "Night" }));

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
  fireEvent.click(screen.getByRole("checkbox", { name: "Change with the time of day" }));

  fireEvent.click(section("Theme").getByRole("button", { name: "Create a Theme" }));

  expect(within(newTheme()).queryByRole("button", { name: "Save & use now" })).toBeNull();
});

test("Save & use now is not offered until the end of changing with the time is saved", async () => {
  const changing = {
    ...savedAppearance,
    choice: { ...savedAppearance.choice, changesWithTime: true },
  };
  await showSettings(undefined, changing);
  fireEvent.click(screen.getByRole("checkbox", { name: "Change with the time of day" }));

  fireEvent.click(section("Theme").getByRole("button", { name: "Create a Theme" }));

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

  fireEvent.click(screen.getByRole("button", { name: "Edit Sea" }));

  expect(screen.getByRole("button", { name: "Save Theme" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Save & use now" })).toBeNull();
});

const themeFile = {
  themeFormat: 1,
  theme: { name: "Ocean", ...builtInThemes.night.look },
};

function importTheme(content: string) {
  const file = new File([content], "theme.json", { type: "application/json" });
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
