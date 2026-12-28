import { installationSchema } from "@varanda/contract";
import type { z } from "zod";

async function get<Schema extends z.ZodType>(path: string, schema: Schema) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`GET ${path} failed with status ${response.status}`);
  return schema.parse(await response.json());
}

export const fetchInstallation = () => get("/api/installation", installationSchema);
