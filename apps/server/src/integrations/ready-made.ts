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
  loadBuiltIn("jellyfin", "10.10.0"),
  loadBuiltIn("portainer", "2.21.0"),
  loadBuiltIn("qbittorrent", "5.2.0"),
];

const byId = new Map(readyMadeIntegrations.map((entry) => [entry.id, entry]));

export function findReadyMadeIntegration(id: string): ReadyMadeIntegration | undefined {
  return byId.get(id);
}
