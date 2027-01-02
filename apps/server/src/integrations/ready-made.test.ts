import { readdirSync, readFileSync } from "node:fs";
import {
  integrationCategories,
  integrationDefinitionSchema,
  type LocalizedText,
  parseCustomIntegration,
} from "@varanda/contract";
import { expect, test } from "vitest";
import { routeAddress } from "./address.ts";
import { findReadyMadeIntegration, readyMadeIntegrations } from "./ready-made.ts";

const readyMadeDirectory = new URL("./ready-made/", import.meta.url);

function isFullyLocalized(text: LocalizedText): boolean {
  return typeof text === "object" && Boolean(text.en) && Boolean(text.pt);
}

test("registers every ready-made JSON definition file with unique ids", () => {
  const files = readdirSync(readyMadeDirectory)
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.replace(/\.json$/, ""))
    .sort();
  const ids = readyMadeIntegrations.map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
  expect([...ids].sort()).toEqual(files);
  expect(ids).toEqual([
    "bazarr",
    "beszel",
    "cleanuparr",
    "jellyfin",
    "maintainerr",
    "nginx-proxy-manager",
    "pi-hole",
    "portainer",
    "prowlarr",
    "qbittorrent",
    "radarr",
    "recyclarr",
    "romm",
    "seerr",
    "sonarr",
    "teamspeak",
  ]);
});

test("allows session logins only for ready-made definitions", () => {
  for (const [id, login] of [
    ["pi-hole", "pi-hole"],
    ["nginx-proxy-manager", "nginx-proxy-manager"],
  ] as const) {
    const entry = findReadyMadeIntegration(id);
    expect(entry?.definition.key).toEqual({ kind: "session", login });
    expect(parseCustomIntegration({ ...entry?.definition, origin: "imported" })).toEqual({
      refusal: "integration-not-accepted",
    });
  }
});

test.each(readyMadeIntegrations)(
  "$id validates strictly, records its tested version and category, and includes EN + PT texts",
  ({ id, testedVersion, category, definition }) => {
    const raw = JSON.parse(
      readFileSync(new URL(`./ready-made/${id}.json`, import.meta.url), "utf8"),
    );
    expect(integrationDefinitionSchema.parse(raw)).toEqual(definition);
    expect(definition.origin).toBe("builtin");
    expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(testedVersion).toMatch(/^\d+\.\d+(?:\.\d+)?$/);
    expect(integrationCategories).toContain(category);

    for (const figure of definition.figures) {
      expect(isFullyLocalized(figure.description)).toBe(true);
    }
    for (const field of definition.extraFields) {
      expect(isFullyLocalized(field.label)).toBe(true);
      if (field.help !== undefined) expect(isFullyLocalized(field.help)).toBe(true);
    }
  },
);

test("looks up ready-made Integrations by id", () => {
  for (const entry of readyMadeIntegrations) {
    expect(findReadyMadeIntegration(entry.id)).toBe(entry);
  }
  expect(findReadyMadeIntegration("unknown")).toBeUndefined();
});

test("resolves Portainer routes with its default and custom environment extra field", () => {
  const portainer = findReadyMadeIntegration("portainer");
  if (!portainer) throw new Error("Missing portainer ready-made Integration");
  const [route] = portainer.definition.routes;
  const [field] = portainer.definition.extraFields;
  if (!route || !field?.default) throw new Error("Missing Portainer route or default field");
  expect(field).toMatchObject({ name: "environment", default: "1" });

  expect(
    routeAddress({
      address: "https://portainer.home:9443",
      path: route.path,
      extraFields: { environment: field.default },
    }).href,
  ).toBe("https://portainer.home:9443/api/endpoints/1/docker/containers/json?all=true");

  expect(
    routeAddress({
      address: "https://homelab.home/portainer/",
      path: route.path,
      extraFields: { environment: "3" },
    }).href,
  ).toBe("https://homelab.home/portainer/api/endpoints/3/docker/containers/json?all=true");
});

test("resolves TeamSpeak routes with its default and custom virtual server extra field", () => {
  const teamspeak = findReadyMadeIntegration("teamspeak");
  if (!teamspeak) throw new Error("Missing teamspeak ready-made Integration");
  const [field] = teamspeak.definition.extraFields;
  if (!field?.default) throw new Error("Missing TeamSpeak default field");
  expect(field).toMatchObject({ name: "serverId", default: "1" });

  const addressesOf = (address: string, serverId: string) =>
    teamspeak.definition.routes.map(
      ({ path }) => routeAddress({ address, path, extraFields: { serverId } }).href,
    );
  expect(addressesOf("http://teamspeak.home:10080", field.default)).toEqual([
    "http://teamspeak.home:10080/hostinfo",
    "http://teamspeak.home:10080/1/channellist",
    "http://teamspeak.home:10080/1/clientlist?-away",
  ]);
  expect(addressesOf("https://homelab.home/teamspeak/", "3")).toEqual([
    "https://homelab.home/teamspeak/hostinfo",
    "https://homelab.home/teamspeak/3/channellist",
    "https://homelab.home/teamspeak/3/clientlist?-away",
  ]);
});
