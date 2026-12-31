import { maximumIntegrationFileBytes } from "@varanda/contract";
import { expect, test } from "vitest";
import type { ApiError } from "../api.ts";
import {
  importedIntegrationName,
  integrationFileName,
  readIntegrationFile,
} from "./integration-file.ts";

const validFile = {
  integrationFormat: 1,
  name: "Media Server",
  key: { kind: "header", name: "X-Api-Key", pattern: "Bearer {key}" },
  extraFields: [],
  routes: [{ name: "status", path: "/api/status" }],
  figures: [{ id: "count", description: "Items", expression: "status.count", unit: "number" }],
};

const jsonFile = (content: unknown, name = "integration.json") =>
  new File([typeof content === "string" ? content : JSON.stringify(content)], name, {
    type: "application/json",
  });

test("names the file after the Integration, with only letters, numbers and hyphens", () => {
  expect(integrationFileName("NAS / São João 2")).toBe("varanda-integration-nas-são-joão-2.json");
  expect(integrationFileName("★")).toBe("varanda-integration.json");
});

test("reads a valid Integration File without making network requests", async () => {
  const parsed = await readIntegrationFile(jsonFile(validFile));
  expect(parsed).toEqual(validFile);
});

test("refuses oversized, invalid JSON, unknown-property, session-login and newer-format files", async () => {
  const oversized = new File([new Uint8Array(maximumIntegrationFileBytes + 1)], "huge.json", {
    type: "application/json",
  });
  await expect(readIntegrationFile(oversized)).rejects.toMatchObject({
    code: "integration-file-too-large",
  } satisfies Partial<ApiError>);

  await expect(readIntegrationFile(jsonFile("{not json"))).rejects.toMatchObject({
    code: "integration-file-not-accepted",
  } satisfies Partial<ApiError>);

  await expect(
    readIntegrationFile(jsonFile({ ...validFile, origin: "builtin" })),
  ).rejects.toMatchObject({
    code: "integration-file-not-accepted",
  } satisfies Partial<ApiError>);

  await expect(
    readIntegrationFile(jsonFile({ ...validFile, extraUnknown: true })),
  ).rejects.toMatchObject({
    code: "integration-file-not-accepted",
  } satisfies Partial<ApiError>);

  await expect(
    readIntegrationFile(jsonFile({ ...validFile, key: { kind: "session", login: "pi-hole" } })),
  ).rejects.toMatchObject({
    code: "integration-file-not-accepted",
  } satisfies Partial<ApiError>);

  await expect(
    readIntegrationFile(jsonFile({ ...validFile, integrationFormat: 99 })),
  ).rejects.toMatchObject({
    code: "integration-file-too-new",
  } satisfies Partial<ApiError>);
});

test("numbers colliding Integration names case-insensitively and within the 100-char limit", () => {
  expect(importedIntegrationName("Media Server", ["Jellyfin"])).toBe("Media Server");
  expect(importedIntegrationName("Jellyfin", ["jellyfin"])).toBe("Jellyfin 2");
  expect(importedIntegrationName("Jellyfin", ["Jellyfin", "Jellyfin 2"])).toBe("Jellyfin 3");

  const longName = "A".repeat(100);
  const renamed = importedIntegrationName(longName, [longName]);
  expect(renamed.length).toBe(100);
  expect(renamed.endsWith(" 2")).toBe(true);
});
