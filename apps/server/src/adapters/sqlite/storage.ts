import { sql } from "drizzle-orm";
import { createAdministratorStore, createSessionStore } from "./auth-stores.ts";
import { openDatabase } from "./open-database.ts";

/** Everything Varanda stores, kept in one SQLite file. */
export function openSqliteStorage(dataDirectory: string) {
  const database = openDatabase({ dataDirectory });
  return {
    administrators: createAdministratorStore(database),
    sessionStore: createSessionStore(database),
    async checkHealth() {
      database.get(sql`SELECT 1`);
    },
    close() {
      database.$client.close();
    },
  };
}
