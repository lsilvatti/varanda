import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { applyTheme } from "./apply-theme.ts";
import { changeTheme } from "./change-theme.ts";
import { resolveTheme } from "./current-theme.ts";

const [morning, night] = [resolveTheme("morning", []), resolveTheme("night", [])];
const shown = () => document.documentElement.dataset.theme;
const crossfade = vi.fn((update: () => void) => {
  update();
  return { ready: Promise.reject(new Error("Skipped")) };
});

beforeEach(() => {
  crossfade.mockClear();
  Object.assign(document, { startViewTransition: crossfade });
  document.documentElement.style.setProperty("--varanda-motion-normal", "200ms");
  applyTheme(morning);
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, "startViewTransition");
  document.documentElement.style.removeProperty("--varanda-motion-normal");
});

test("goes from one Theme to another with a crossfade", () => {
  changeTheme(night);
  expect(crossfade).toHaveBeenCalledOnce();
  expect(shown()).toBe("night");
});

test("the Theme already shown needs none", () => {
  changeTheme(morning);
  expect(crossfade).not.toHaveBeenCalled();
});

test("changes at once for whoever wants less motion", () => {
  document.documentElement.style.setProperty("--varanda-motion-normal", "0s");
  changeTheme(night);
  expect(crossfade).not.toHaveBeenCalled();
  expect(shown()).toBe("night");
});

test("changes at once while nobody is looking", () => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  changeTheme(night);
  expect(crossfade).not.toHaveBeenCalled();
  expect(shown()).toBe("night");
});

test("changes at once in a browser that cannot do it", () => {
  Reflect.deleteProperty(document, "startViewTransition");
  changeTheme(night);
  expect(shown()).toBe("night");
});
