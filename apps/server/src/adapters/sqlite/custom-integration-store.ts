import type { StoredIntegration } from "@varanda/contract";
import { eq, notInArray, sql } from "drizzle-orm";
import type { CustomIntegrationStore } from "../../integrations/ports.ts";
import type { AppDatabase, Transaction } from "./open-database.ts";
import { readPage, writePage } from "./page-store.ts";
import { customIntegration } from "./schema.ts";

export function createCustomIntegrationStore(database: AppDatabase): CustomIntegrationStore {
  return {
    async read() {
      return readCustomIntegrations(database);
    },

    async update(change) {
      database.transaction(
        (transaction) => {
          const page = readPage(transaction);
          const changed = change({ integrations: readCustomIntegrations(transaction), page });
          writeCustomIntegrations(transaction, changed.integrations);
          if (changed.page !== page) writePage(transaction, changed.page);
        },
        { behavior: "immediate" },
      );
    },
  };
}

export const findCustomIntegration = (database: AppDatabase, id: string) =>
  database.select().from(customIntegration).where(eq(customIntegration.id, id)).get()?.definition;

/** In the order in which they were added. */
export const readCustomIntegrations = (database: AppDatabase | Transaction): StoredIntegration[] =>
  database.select().from(customIntegration).orderBy(sql`rowid`).all();

/** Those already there keep their place. */
export function writeCustomIntegrations(
  transaction: Transaction,
  integrations: StoredIntegration[],
) {
  for (const { id, definition } of integrations) {
    transaction
      .insert(customIntegration)
      .values({ id, definition })
      .onConflictDoUpdate({ target: customIntegration.id, set: { definition } })
      .run();
  }
  const ids = integrations.map(({ id }) => id);
  transaction.delete(customIntegration).where(notInArray(customIntegration.id, ids)).run();
}
