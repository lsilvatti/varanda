import { existsSync, readdirSync, readFileSync } from "node:fs";
import {
  integrationDefinitionSchema,
  integrationTestSchema,
  maximumIntegrationFileBytes,
  parseIntegrationFile,
} from "@varanda/contract";
import type { Answers, ReadAnswers } from "./ports.ts";
import { readyMadeIntegrations } from "./ready-made.ts";

export type ReadyMadeValidationInput = {
  id: string;
  testedVersion: string;
  rawJson: string;
  fixtures: Partial<Record<string, string>>;
};

export type ReadyMadeValidationResult = {
  id: string;
  ok: boolean;
  errors: string[];
};

export type ReadyMadeValidationReport = {
  ok: boolean;
  registryErrors: string[];
  results: ReadyMadeValidationResult[];
};

const readyMadeDirectory = new URL("./ready-made/", import.meta.url);
const versionPattern = /^\d+\.\d+(?:\.\d+)?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validates one ready-made Integration using the exact same rules as Integration File import
 * (`parseIntegrationFile`), allowing `key.kind === "session"` only when `origin === "builtin"`.
 */
export async function validateReadyMadeEntry(
  input: ReadyMadeValidationInput,
  { readAnswers }: { readAnswers: ReadAnswers },
): Promise<ReadyMadeValidationResult> {
  const errors: string[] = [];

  if (!input.testedVersion.trim() || !versionPattern.test(input.testedVersion.trim())) {
    errors.push(`Missing or invalid testedVersion "${input.testedVersion}"`);
  }

  const byteLength = Buffer.byteLength(input.rawJson, "utf8");
  if (byteLength > maximumIntegrationFileBytes) {
    errors.push(
      `Definition size (${byteLength} bytes) exceeds integration-file-too-large limit (${maximumIntegrationFileBytes} bytes)`,
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(input.rawJson);
  } catch (error) {
    errors.push(`Invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
    return { id: input.id, ok: false, errors };
  }

  if (!isRecord(parsedJson)) {
    errors.push("Definition must be a JSON object");
    return { id: input.id, ok: false, errors };
  }

  if (parsedJson.origin !== "builtin") {
    errors.push(`Ready-made Integration must have origin "builtin"`);
  }

  const { origin: _origin, ...fileCandidate } = parsedJson;
  const usesBuiltInSession =
    parsedJson.origin === "builtin" &&
    isRecord(parsedJson.key) &&
    parsedJson.key.kind === "session";

  // Apply the exact same validation rules as Integration File import.
  // Built-in session logins are the sole exception allowed for ready-made definitions (ADR 0009).
  const importCheck = parseIntegrationFile(
    usesBuiltInSession ? { ...fileCandidate, key: { kind: "none" } } : fileCandidate,
  );
  if ("refusal" in importCheck) {
    errors.push(`Failed Integration File validation: ${importCheck.refusal}`);
  }

  const fullCheck = integrationDefinitionSchema.safeParse(parsedJson);
  if (!fullCheck.success) {
    errors.push(`Failed Integration definition schema: ${fullCheck.error.message}`);
    return { id: input.id, ok: false, errors };
  }

  const definition = fullCheck.data;
  const answers: Answers = {};
  for (const route of definition.routes) {
    const fixture = input.fixtures[route.name];
    if (fixture === undefined) {
      errors.push(`Missing example API answer fixture for route "${route.name}"`);
      continue;
    }
    try {
      JSON.parse(fixture);
    } catch (error) {
      errors.push(
        `Invalid JSON in fixture for route "${route.name}": ${error instanceof Error ? error.message : String(error)}`,
      );
      continue;
    }
    answers[route.name] = fixture;
  }

  if (errors.length === 0) {
    try {
      const evaluated = await readAnswers(answers, {
        figures: definition.figures,
        list: definition.list,
      });
      integrationTestSchema.parse(evaluated);
      if (!evaluated.isSuccessful) {
        errors.push(`Expression evaluation failed: ${evaluated.reason}`);
      }
    } catch (error) {
      errors.push(
        `Expression evaluation threw: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  return { id: input.id, ok: errors.length === 0, errors };
}

function loadCheckedInFixtures(id: string, routeNames: string[]): Partial<Record<string, string>> {
  const fixtures: Partial<Record<string, string>> = {};
  for (const name of routeNames) {
    const file = new URL(`./fixtures/${id}/${name}.json`, import.meta.url);
    if (existsSync(file)) {
      fixtures[name] = readFileSync(file, "utf8");
    }
  }
  return fixtures;
}

/** Validates every checked-in ready-made Integration and its example API answers offline. */
export async function validateReadyMadeIntegrations({
  readAnswers,
}: {
  readAnswers: ReadAnswers;
}): Promise<ReadyMadeValidationReport> {
  const registryErrors: string[] = [];
  const files = readdirSync(readyMadeDirectory)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.replace(/\.json$/, ""))
    .sort();
  const registeredIds = readyMadeIntegrations.map(({ id }) => id);
  const uniqueIds = new Set(registeredIds);

  if (uniqueIds.size !== registeredIds.length) {
    registryErrors.push("Duplicate ready-made Integration ids in ready-made.ts");
  }

  for (const fileId of files) {
    if (!uniqueIds.has(fileId)) {
      registryErrors.push(`Unregistered ready-made Integration file: ready-made/${fileId}.json`);
    }
  }

  const results: ReadyMadeValidationResult[] = [];
  for (const entry of readyMadeIntegrations) {
    const file = new URL(`./ready-made/${entry.id}.json`, import.meta.url);
    if (!existsSync(file)) {
      results.push({
        id: entry.id,
        ok: false,
        errors: [`Missing definition file ready-made/${entry.id}.json`],
      });
      continue;
    }
    const rawJson = readFileSync(file, "utf8");
    const fixtures = loadCheckedInFixtures(
      entry.id,
      entry.definition.routes.map(({ name }) => name),
    );
    results.push(
      await validateReadyMadeEntry(
        { id: entry.id, testedVersion: entry.testedVersion, rawJson, fixtures },
        { readAnswers },
      ),
    );
  }

  const ok = registryErrors.length === 0 && results.every((result) => result.ok);
  return { ok, registryErrors, results };
}
