import {
  type Export,
  groupsOf,
  hasSecret,
  maximumExportBytes,
  parseExport,
  type Settings,
} from "@varanda/contract";
import { ApiError, fetchExport } from "../api.ts";
import { readJson, saveFile } from "./json-file.ts";

/** Saves the current Configuration on the device of the Administrator. */
export async function downloadExport() {
  saveFile(await fetchExport(), `varanda-${localDate(new Date())}.json`);
}

/** Finds mistakes before anything is sent. The server checks it again. */
export async function readExport(file: File): Promise<Export> {
  if (file.size > maximumExportBytes) throw new ApiError("export-not-accepted");
  const parsed = parseExport(await readJson(file));
  if ("refusal" in parsed) throw new ApiError(parsed.refusal);
  return parsed.content;
}

/** What the Administrator should know before accepting it. */
export function summaryOf({ page, settings, integrations }: Export) {
  const groups = groupsOf(page);
  const services = groups.flatMap(({ services }) => services);
  const servers = page.blocks.filter((block) => block.kind === "server");
  return {
    groups: groups.length,
    services: services.length,
    servers: servers.length,
    integrations: integrations?.length ?? 0,
    withoutPassword: servers
      .filter(({ password }) => password.kind !== "none")
      .map(({ name }) => name),
    withoutKey: services
      .filter(({ integration }) => integration && hasSecret(integration))
      .map(({ name }) => name),
    hasJavaScript: settings.customJavaScript.length > 0,
    openNetworks: settings.openNetworks,
    trustedProxies: settings.trustedProxies,
  };
}

/** The networks in a file are those of the place where it was made, which may be another one. */
export const withNetworksOf = (
  file: Export,
  { openNetworks, trustedProxies }: Settings,
): Export => ({ ...file, settings: { ...file.settings, openNetworks, trustedProxies } });

const localDate = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
