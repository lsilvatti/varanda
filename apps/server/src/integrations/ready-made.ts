import { readFileSync } from "node:fs";
import { type IntegrationDefinition, integrationDefinitionSchema } from "@varanda/contract";

export type BuiltInIntegration = Extract<IntegrationDefinition, { origin: "builtin" }>;

export type ReadyMadeIntegration = {
  id: string;
  /** Program version whose API answers this definition was checked against. */
  testedVersion: string;
  definition: BuiltInIntegration;
};

function loadBuiltIn(id: string, testedVersion: string): ReadyMadeIntegration {
  const file = new URL(`./ready-made/${id}.json`, import.meta.url);
  const definition = integrationDefinitionSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  if (definition.origin !== "builtin") {
    throw new Error(`Ready-made Integration "${id}" must have origin "builtin"`);
  }
  return { id, testedVersion, definition };
}

/** Definitions that come with Varanda, in the order they appear in the picker. */
export const readyMadeIntegrations: readonly ReadyMadeIntegration[] = [
  loadBuiltIn("bazarr", "1.6.3"),
  loadBuiltIn("cleanuparr", "2.11.5"),
  loadBuiltIn("jellyfin", "10.10.0"),
  loadBuiltIn("nginx-proxy-manager", "2.17.1"),
  loadBuiltIn("pi-hole", "6.7"),
  loadBuiltIn("portainer", "2.21.0"),
  loadBuiltIn("prowlarr", "3.2.1"),
  loadBuiltIn("qbittorrent", "5.2.0"),
  loadBuiltIn("radarr", "7.1.2"),
  loadBuiltIn("romm", "5.5.2"),
  loadBuiltIn("seerr", "3.5.2"),
  loadBuiltIn("sonarr", "4.0.20"),
];

const byId = new Map(readyMadeIntegrations.map((entry) => [entry.id, entry]));

export function findReadyMadeIntegration(id: string): ReadyMadeIntegration | undefined {
  return byId.get(id);
}
