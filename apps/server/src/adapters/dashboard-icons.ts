import type { ImageType } from "@varanda/contract";
import { z } from "zod";
import type { CollectedIcon, IconSource } from "../icons/ports.ts";

const defaultAddress = "https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons";
const maximumIconBytes = 2 * 1024 * 1024;

const types: Record<string, ImageType> = { svg: "image/svg+xml", png: "image/png" };

const fileNameSchema = z.string().regex(/^[\w-]+$/);
const entrySchema = z.object({
  base: z.enum(["svg", "png"]),
  aliases: z.array(z.string()).catch([]),
  colors: z
    .object({ light: fileNameSchema, dark: fileNameSchema })
    .partial()
    .optional()
    .catch(undefined),
});

/** https://github.com/homarr-labs/dashboard-icons, through the network it recommends. */
export function createDashboardIcons({
  address = defaultAddress,
  timeoutInMilliseconds = 15_000,
} = {}): IconSource {
  async function get(path: string) {
    const response = await fetch(`${address}/${path}`, {
      headers: { "User-Agent": "Varanda" },
      signal: AbortSignal.timeout(timeoutInMilliseconds),
    });
    if (!response.ok) throw new Error(`The icon collection answered with ${response.status}`);
    return response;
  }

  return {
    async list() {
      const entries = z
        .record(z.string(), z.unknown())
        .parse(await (await get("metadata.json")).json());
      const icons = Object.entries(entries).flatMap(([name, entry]) => toIcon(name, entry));
      if (icons.length === 0) throw new Error("The icon collection is empty");
      return icons;
    },
    async download(file) {
      const content = new Uint8Array(await (await get(file)).arrayBuffer());
      const type = types[file.split(".").at(-1) ?? ""];
      if (!type || content.length > maximumIconBytes) throw new Error("Not an icon");
      return { type, content };
    },
  };
}

/** Nothing for an entry in a form this version does not know. */
function toIcon(name: string, entry: unknown): CollectedIcon[] {
  const parsed = entrySchema.safeParse(entry);
  if (!parsed.success || !fileNameSchema.safeParse(name).success) return [];
  const { base, aliases, colors = {} } = parsed.data;
  const { light, dark } = colors;
  // With just one of them listed, the plain name is the other.
  const names = new Set([light ?? name, dark ?? name]);
  return [{ name, aliases, files: [...names].map((name) => `${base}/${name}.${base}`) }];
}
