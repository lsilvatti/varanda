import { readFileSync } from "node:fs";
import {
  type IntegrationCategory,
  type IntegrationDefinition,
  integrationDefinitionSchema,
} from "@varanda/contract";

export type BuiltInIntegration = Extract<IntegrationDefinition, { origin: "builtin" }>;

export type ReadyMadeIntegration = {
  id: string;
  /** Program version whose API answers this definition was checked against. */
  testedVersion: string;
  /** Catalog category shown when adding a Block or Service. */
  category: IntegrationCategory;
  definition: BuiltInIntegration;
};

function loadBuiltIn(
  id: string,
  testedVersion: string,
  category: IntegrationCategory,
): ReadyMadeIntegration {
  const file = new URL(`./ready-made/${id}.json`, import.meta.url);
  const definition = integrationDefinitionSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  if (definition.origin !== "builtin") {
    throw new Error(`Ready-made Integration "${id}" must have origin "builtin"`);
  }
  return { id, testedVersion, category, definition };
}

/** Definitions that come with Varanda, in the order they appear in the picker. */
export const readyMadeIntegrations: readonly ReadyMadeIntegration[] = [
  loadBuiltIn("bazarr", "1.6.3", "downloads"),
  loadBuiltIn("beszel", "0.22.0", "network"),
  loadBuiltIn("cleanuparr", "2.11.5", "downloads"),
  loadBuiltIn("jellyfin", "10.10.0", "media"),
  loadBuiltIn("maintainerr", "3.36.0", "downloads"),
  loadBuiltIn("nginx-proxy-manager", "2.17.1", "network"),
  loadBuiltIn("pi-hole", "6.7", "network"),
  loadBuiltIn("portainer", "2.21.0", "network"),
  loadBuiltIn("prowlarr", "3.2.1", "downloads"),
  loadBuiltIn("qbittorrent", "5.2.0", "downloads"),
  loadBuiltIn("radarr", "7.1.2", "downloads"),
  loadBuiltIn("recyclarr", "9.4.0", "downloads"),
  loadBuiltIn("romm", "5.5.2", "media"),
  loadBuiltIn("seerr", "3.5.2", "media"),
  loadBuiltIn("sonarr", "4.0.20", "downloads"),
  loadBuiltIn("teamspeak", "6.0.0", "network"),
];

const byId = new Map(readyMadeIntegrations.map((entry) => [entry.id, entry]));

export function findReadyMadeIntegration(id: string): ReadyMadeIntegration | undefined {
  return byId.get(id);
}
