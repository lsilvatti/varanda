import type { AppDatabase } from "../database/open-database.ts";
import { administrator, session } from "../database/schema.ts";
import { hashPassword, verifyPassword } from "./password.ts";

export function hasAdministrator(database: AppDatabase) {
  return database.select({ id: administrator.id }).from(administrator).get() !== undefined;
}

/** Returns false when an Administrator already exists, including one created at the same moment. */
export async function createAdministrator(database: AppDatabase, password: string) {
  const passwordHash = await hashPassword(password);
  const { changes } = database
    .insert(administrator)
    .values({ passwordHash, createdAt: new Date() })
    .onConflictDoNothing()
    .run();
  return changes === 1;
}

export async function isAdministratorPassword(database: AppDatabase, password: string) {
  const found = database.select().from(administrator).get();
  return found !== undefined && (await verifyPassword(password, found.passwordHash));
}

/** Replaces the password and logs out every session. Returns false without an Administrator. */
export async function resetPassword(database: AppDatabase, password: string) {
  const passwordHash = await hashPassword(password);
  return database.transaction((transaction) => {
    transaction.delete(session).run();
    return transaction.update(administrator).set({ passwordHash }).run().changes === 1;
  });
}
