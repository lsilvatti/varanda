import "../i18n.ts";
import { defaultIdentity, type Identity } from "@varanda/contract";
import { afterEach, expect, test } from "vitest";
import { applyIdentity } from "./apply-identity.ts";

const identity: Identity = { ...defaultIdentity, name: "Home lab" };

afterEach(() => {
  document.title = "";
});

test("the Settings tab names the screen and the installation", () => {
  applyIdentity(identity, { pathname: "/settings" }, "flower");

  expect(document.title).toBe("Settings — Home lab");
});

test("the Settings tab speaks the chosen language", () => {
  applyIdentity({ ...identity, language: "pt" }, { pathname: "/settings" }, "flower");

  expect(document.title).toBe("Configurações — Home lab");
});

test("the Settings tab falls back to Varanda without a name", () => {
  applyIdentity({ ...identity, name: "" }, { pathname: "/settings" }, "flower");

  expect(document.title).toBe("Settings — Varanda");
});

test("other screens show only the installation name", () => {
  applyIdentity(identity, { pathname: "/" }, "flower");

  expect(document.title).toBe("Home lab");
});

test("leaving the Settings restores the installation name", () => {
  applyIdentity(identity, { pathname: "/settings" }, "flower");
  applyIdentity(identity, { pathname: "/" }, "flower");

  expect(document.title).toBe("Home lab");
});

test("the editor tab says that the Page is being edited", () => {
  applyIdentity(identity, { pathname: "/", isEditing: true }, "flower");

  expect(document.title).toBe("Editing the page — Home lab");
});

test("the editor tab speaks the chosen language", () => {
  applyIdentity({ ...identity, language: "pt" }, { pathname: "/", isEditing: true }, "flower");

  expect(document.title).toBe("Editando a página — Home lab");
});

test("the tab of an address below the Settings names the Settings", () => {
  applyIdentity(identity, { pathname: "/settings/code" }, "flower");

  expect(document.title).toBe("Settings — Home lab");
});

test("an address that only starts like the Settings is not named after them", () => {
  applyIdentity(identity, { pathname: "/settingsx" }, "flower");

  expect(document.title).toBe("Home lab");
});

test("the tab shows the symbol in the pattern of the wall, unless there is an image for it", () => {
  const link = document.createElement("link");
  link.rel = "icon";
  document.head.append(link);
  const place = { pathname: "/" };

  applyIdentity(identity, place, "flower");
  expect(link.getAttribute("href")).toBe("/icon.svg");
  applyIdentity(identity, place, "arabela");
  expect(link.getAttribute("href")).toMatch(/^data:image\/svg/);
  applyIdentity({ ...identity, logoId: "logo" }, place, "arabela");
  expect(link.getAttribute("href")).toBe("/api/images/logo");
  link.remove();
});
