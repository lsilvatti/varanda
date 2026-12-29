import {
  type Export,
  groupsOf,
  maximumExportBytes,
  parseExport,
  type Settings,
} from "@varanda/contract";
import { ApiError, fetchExport } from "../api.ts";

/** Saves the current Configuration on the device of the Administrator. */
export async function downloadExport() {
  const url = URL.createObjectURL(await fetchExport());
  const link = document.createElement("a");
  link.href = url;
  link.download = `varanda-${localDate(new Date())}.json`;
  link.click();
  // Some browsers only start reading it after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Finds mistakes before anything is sent. The server checks it again. */
export async function readExport(file: File): Promise<Export> {
  if (file.size > maximumExportBytes) throw new ApiError("export-not-accepted");
  const parsed = parseExport(parsedJson(await file.text()));
  if ("refusal" in parsed) throw new ApiError(parsed.refusal);
  return parsed.content;
}

function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** What the Administrator should know before accepting it. */
export function summaryOf({ page, settings }: Export) {
  const groups = groupsOf(page);
  const servers = page.blocks.filter((block) => block.kind === "server");
  return {
    groups: groups.length,
    services: groups.reduce((sum, { services }) => sum + services.length, 0),
    servers: servers.length,
    withoutPassword: servers
      .filter(({ password }) => password.kind !== "none")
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
