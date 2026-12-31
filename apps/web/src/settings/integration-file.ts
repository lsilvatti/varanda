import {
  type Integration,
  type IntegrationFile,
  maximumIntegrationFileBytes,
  parseIntegrationFile,
} from "@varanda/contract";
import { ApiError, fetchIntegrationFile } from "../api.ts";
import { readJson, saveFile } from "./json-file.ts";

/** Saves one Integration definition on the device of the Administrator. */
export async function downloadIntegration({ id, definition }: Integration) {
  saveFile(await fetchIntegrationFile(id), integrationFileName(definition.name));
}

/** Without the characters that some systems do not allow in the name of a file. */
export function integrationFileName(name: string) {
  const words = name.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  return `${["varanda-integration", ...words].join("-")}.json`;
}

/**
 * Finds mistakes before the review dialog opens. Nothing is sent to the server until the
 * Administrator accepts the reviewed definition.
 */
export async function readIntegrationFile(file: File): Promise<IntegrationFile> {
  if (file.size > maximumIntegrationFileBytes) throw new ApiError("integration-file-too-large");
  const parsed = parseIntegrationFile(await readJson(file));
  if ("refusal" in parsed) throw new ApiError(parsed.refusal);
  return parsed.content;
}

const maximumNameLength = 100;

/**
 * Matches the server's distinctName rule so the review dialog shows the exact name an imported
 * Integration will receive when its name collides with an existing ready-made or custom one.
 */
export function importedIntegrationName(wanted: string, existingNames: readonly string[]): string {
  const used = new Set(existingNames.map((name) => name.toLowerCase()));
  for (let number = 1; ; number++) {
    const suffix = number === 1 ? "" : ` ${number}`;
    const candidate = wanted.slice(0, maximumNameLength - suffix.length).trimEnd() + suffix;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}
