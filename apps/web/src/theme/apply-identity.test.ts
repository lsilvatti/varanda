import "../i18n.ts";
import { defaultIdentity, type Identity } from "@varanda/contract";
import { afterEach, expect, test } from "vitest";
import { applyIdentity } from "./apply-identity.ts";

const identity: Identity = { ...defaultIdentity, name: "Home lab" };

afterEach(() => {
  document.title = "";
});

test("the Settings tab names the screen and the installation", () => {
  applyIdentity(identity, "/settings");

  expect(document.title).toBe("Settings — Home lab");
});

test("the Settings tab speaks the chosen language", () => {
  applyIdentity({ ...identity, language: "pt" }, "/settings");

  expect(document.title).toBe("Configurações — Home lab");
});

test("the Settings tab falls back to Varanda without a name", () => {
  applyIdentity({ ...identity, name: "" }, "/settings");

  expect(document.title).toBe("Settings — Varanda");
});

test("other screens show only the installation name", () => {
  applyIdentity(identity, "/");

  expect(document.title).toBe("Home lab");
});

test("leaving the Settings restores the installation name", () => {
  applyIdentity(identity, "/settings");
  applyIdentity(identity, "/");

  expect(document.title).toBe("Home lab");
});
