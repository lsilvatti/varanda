import { eq } from "drizzle-orm";
import type { ServerStore } from "../../servers/ports.ts";
import type { AppDatabase } from "./open-database.ts";
import { server } from "./schema.ts";

export function createServerStore(database: AppDatabase): ServerStore {
  return {
    async find(id) {
      return database
        .select({
          address: server.address,
          username: server.username,
          password: server.password,
          acceptsInvalidCertificate: server.acceptsInvalidCertificate,
        })
        .from(server)
        .where(eq(server.id, id))
        .get();
    },
  };
}
