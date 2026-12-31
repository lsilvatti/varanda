import { expect, test } from "vitest";
import type { Answers, ReadAnswers } from "./ports.ts";
import { readyMadeIntegrations } from "./ready-made.ts";
import { IntegrationError } from "./results.ts";
import {
  type ReadyMadeValidationInput,
  validateReadyMadeEntry,
  validateReadyMadeIntegrations,
} from "./validate-ready-made.ts";

const passingReadAnswers: ReadAnswers = async (_answers, { figures, list }) => ({
  isSuccessful: true,
  figures: figures.map(({ id, description, unit }) =>
    unit === "text" ? { id, description, unit, value: "ok" } : { id, description, unit, value: 1 },
  ),
  list: list
    ? { rows: [{ title: "Item", detail: null, progressPercent: null }], remainingCount: 0 }
    : null,
});

function validEntry(overrides: Partial<ReadyMadeValidationInput> = {}): ReadyMadeValidationInput {
  return {
    id: "example",
    testedVersion: "1.2.3",
    rawJson: JSON.stringify({
      integrationFormat: 1,
      origin: "builtin",
      name: "Example",
      key: { kind: "header", name: "X-Api-Key", pattern: "{key}" },
      extraFields: [],
      routes: [{ name: "stats", path: "/api/stats" }],
      figures: [
        {
          id: "total",
          description: { en: "Total", pt: "Total" },
          expression: "stats.total",
          unit: "number",
        },
      ],
    }),
    fixtures: { stats: JSON.stringify({ total: 42 }) },
    ...overrides,
  };
}

test("validates a well-formed ready-made Integration and its fixtures", async () => {
  const result = await validateReadyMadeEntry(validEntry(), { readAnswers: passingReadAnswers });
  expect(result).toEqual({ id: "example", ok: true, errors: [] });
});

test("allows built-in session login only when explicitly marked builtin", async () => {
  const builtInSession = validEntry({
    id: "pi-hole",
    rawJson: JSON.stringify({
      integrationFormat: 1,
      origin: "builtin",
      name: "Pi-hole",
      key: { kind: "session", login: "pi-hole" },
      extraFields: [],
      routes: [{ name: "stats", path: "/api/stats" }],
      figures: [
        {
          id: "total",
          description: { en: "Total", pt: "Total" },
          expression: "stats.total",
          unit: "number",
        },
      ],
    }),
  });
  expect(await validateReadyMadeEntry(builtInSession, { readAnswers: passingReadAnswers })).toEqual(
    { id: "pi-hole", ok: true, errors: [] },
  );

  const nonBuiltInSession = validEntry({
    rawJson: JSON.stringify({
      integrationFormat: 1,
      origin: "imported",
      name: "Pi-hole",
      key: { kind: "session", login: "pi-hole" },
      extraFields: [],
      routes: [{ name: "stats", path: "/api/stats" }],
      figures: [
        {
          id: "total",
          description: { en: "Total", pt: "Total" },
          expression: "stats.total",
          unit: "number",
        },
      ],
    }),
  });
  const refused = await validateReadyMadeEntry(nonBuiltInSession, {
    readAnswers: passingReadAnswers,
  });
  expect(refused.ok).toBe(false);
  expect(refused.errors.join("\n")).toMatch(/origin.*"builtin"/i);
});

test("fails on an invalid definition using Integration File import rules", async () => {
  const withUnknownProperty = validEntry({
    rawJson: JSON.stringify({
      integrationFormat: 1,
      origin: "builtin",
      name: "Example",
      key: { kind: "none" },
      extraFields: [],
      routes: [{ name: "stats", path: "/api/stats" }],
      figures: [
        {
          id: "total",
          description: { en: "Total", pt: "Total" },
          expression: "stats.total",
          unit: "number",
        },
      ],
      unexpected: true,
    }),
  });
  const result = await validateReadyMadeEntry(withUnknownProperty, {
    readAnswers: passingReadAnswers,
  });
  expect(result.ok).toBe(false);
  expect(result.errors.join("\n")).toMatch(/integration-file-not-accepted/i);
});

test("fails when testedVersion is missing or invalid", async () => {
  for (const testedVersion of ["", "   ", "latest"]) {
    const result = await validateReadyMadeEntry(validEntry({ testedVersion }), {
      readAnswers: passingReadAnswers,
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/testedVersion/i);
  }
});

test("fails when a fixture is missing or expression evaluation fails", async () => {
  const missingFixture = await validateReadyMadeEntry(validEntry({ fixtures: {} }), {
    readAnswers: passingReadAnswers,
  });
  expect(missingFixture.ok).toBe(false);
  expect(missingFixture.errors.join("\n")).toMatch(/fixture.*stats/i);

  const failingReadAnswers: ReadAnswers = async (_answers: Answers) => {
    throw new IntegrationError("answer-changed");
  };
  const mismatchedOutput = await validateReadyMadeEntry(validEntry(), {
    readAnswers: failingReadAnswers,
  });
  expect(mismatchedOutput.ok).toBe(false);
  expect(mismatchedOutput.errors.join("\n")).toMatch(/answer-changed/i);
});

test("validates all 12 checked-in ready-made Integrations", async () => {
  const report = await validateReadyMadeIntegrations({ readAnswers: passingReadAnswers });
  expect(report.ok).toBe(true);
  expect(report.results).toHaveLength(readyMadeIntegrations.length);
  expect(report.results.every((entry) => entry.ok)).toBe(true);
});
