import "../i18n.ts";
import { defaultIdentity, type Identity } from "@varanda/contract";
import { afterEach, expect, test } from "vitest";
import { applyIdentity } from "./apply-identity.ts";

const identity: Identity = { ...defaultIdentity, name: "Home lab" };

afterEach(() => {
  document.title = "";
});

test("the Settings tab names the screen and the installation", () => {
  applyIdentity(identity, { pathname: "/settings" });

  expect(document.title).toBe("Settings — Home lab");
});

test("the Settings tab speaks the chosen language", () => {
  applyIdentity({ ...identity, language: "pt" }, { pathname: "/settings" });

  expect(document.title).toBe("Configurações — Home lab");
});

test("the Settings tab falls back to Varanda without a name", () => {
  applyIdentity({ ...identity, name: "" }, { pathname: "/settings" });

  expect(document.title).toBe("Settings — Varanda");
});

test("other screens show only the installation name", () => {
  applyIdentity(identity, { pathname: "/" });

  expect(document.title).toBe("Home lab");
});

test("leaving the Settings restores the installation name", () => {
  applyIdentity(identity, { pathname: "/settings" });
  applyIdentity(identity, { pathname: "/" });

  expect(document.title).toBe("Home lab");
});

test("the editor tab says that the Page is being edited", () => {
  applyIdentity(identity, { pathname: "/", isEditing: true });

  expect(document.title).toBe("Editing the page — Home lab");
});

test("the editor tab speaks the chosen language", () => {
  applyIdentity({ ...identity, language: "pt" }, { pathname: "/", isEditing: true });

  expect(document.title).toBe("Editando a página — Home lab");
});

test("the tab of an address below the Settings names the Settings", () => {
  applyIdentity(identity, { pathname: "/settings/code" });

  expect(document.title).toBe("Settings — Home lab");
});

test("an address that only starts like the Settings is not named after them", () => {
  applyIdentity(identity, { pathname: "/settingsx" });

  expect(document.title).toBe("Home lab");
});
