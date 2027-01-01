import { usualFigureChoices } from "@varanda/contract";
import { expect, test } from "vitest";
import { newServer } from "../page/page-changes.ts";
import {
  hasFigureChoices,
  withAddress,
  withDetail,
  withFigureChoice,
  withPart,
} from "./server-changes.ts";

const server = {
  ...newServer(),
  address: "http://nas:61208",
  password: { kind: "stored" as const },
};

test("a stored password is given up for another address, and one just typed is not", () => {
  expect(withAddress(server, "http://nas:61208/glances").password).toEqual({ kind: "stored" });
  expect(withAddress(server, "http://nas:6120").password).toEqual({ kind: "none" });
  expect(withAddress(server, "").password).toEqual({ kind: "none" });
  const typed = { kind: "typed" as const, text: "secret" };
  expect(withAddress({ ...server, password: typed }, "http://other").password).toEqual(typed);
});

test("remembers a disk only while something is chosen for it", () => {
  const named = withPart([], "/films", { name: "Films" });
  expect(named).toEqual([{ id: "/films", name: "Films", isShown: true }]);
  const hidden = withPart(named, "/films", { isShown: false, name: "" });
  expect(hidden).toEqual([{ id: "/films", name: "", isShown: false }]);
  expect(withPart(hidden, "/films", { isShown: true })).toEqual([]);
});

test("changes the choices for one figure without affecting the others", () => {
  const changed = withFigureChoice(usualFigureChoices, "gpu", { label: "Graphics" });

  expect(changed.find(({ kind }) => kind === "gpu")?.label).toBe("Graphics");
  expect(changed.filter(({ kind }) => kind !== "gpu")).toEqual(
    usualFigureChoices.filter(({ kind }) => kind !== "gpu"),
  );
});

test("keeps hidden details in one order, so that hiding and showing leaves no change", () => {
  const gpu = { kind: "gpu", hiddenDetails: ["temperature", "memory"] } as const;

  expect(withDetail({ ...gpu, hiddenDetails: ["memory"] }, "temperature", false)).toEqual(
    gpu.hiddenDetails,
  );
  expect(withDetail({ ...gpu, hiddenDetails: ["temperature"] }, "memory", false)).toEqual(
    gpu.hiddenDetails,
  );
  expect(withDetail({ ...gpu, hiddenDetails: ["memory"] }, "memory", true)).toEqual([]);
});

test("tells whether anything was chosen for the figures", () => {
  expect(hasFigureChoices(usualFigureChoices)).toBe(false);
  expect(hasFigureChoices(usualFigureChoices.toReversed())).toBe(true);
  for (const values of [
    { isShown: false },
    { label: "Chip" },
    { shownAs: "ring" as const },
    { hiddenDetails: ["model" as const] },
  ]) {
    expect(hasFigureChoices(withFigureChoice(usualFigureChoices, "processor", values))).toBe(true);
  }
});
