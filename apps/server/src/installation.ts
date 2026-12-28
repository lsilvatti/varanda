import type { Installation } from "@varanda/contract";
import type { AppDatabase } from "./database/open-database.ts";
import { administrator } from "./database/schema.ts";

export function getInstallation(database: AppDatabase): Installation {
  const existing = database.select({ id: administrator.id }).from(administrator).get();
  return { state: existing ? "ready" : "needs-setup" };
}
