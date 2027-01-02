import { eq, lte } from "drizzle-orm";
import type { AdministratorStore, SessionStore } from "../../auth/ports.ts";
import type { AppDatabase } from "./open-database.ts";
import { administrator, session } from "./schema.ts";

export function createAdministratorStore(database: AppDatabase): AdministratorStore {
  return {
    async findPasswordHash() {
      return database.select().from(administrator).get()?.passwordHash;
    },
    async create(values) {
      const insert = database.insert(administrator).values(values).onConflictDoNothing();
      return insert.run().changes === 1;
    },
    async replacePasswordHash(passwordHash) {
      const values = { passwordHash, editingPasswordHash: null };
      return database.update(administrator).set(values).run().changes === 1;
    },
    async findEditingPasswordHash() {
      return database.select().from(administrator).get()?.editingPasswordHash ?? undefined;
    },
    async replaceEditingPasswordHash(editingPasswordHash) {
      database.update(administrator).set({ editingPasswordHash }).run();
    },
  };
}

export function createSessionStore(database: AppDatabase): SessionStore {
  return {
    async add(values) {
      database.insert(session).values(values).run();
    },
    async find(tokenHash) {
      return database.select().from(session).where(eq(session.tokenHash, tokenHash)).get();
    },
    async extend(tokenHash, expiresAt) {
      database.update(session).set({ expiresAt }).where(eq(session.tokenHash, tokenHash)).run();
    },
    async remove(tokenHash) {
      database.delete(session).where(eq(session.tokenHash, tokenHash)).run();
    },
    async removeExpired(now) {
      database.delete(session).where(lte(session.expiresAt, now)).run();
    },
    async removeAll() {
      database.delete(session).run();
    },
  };
}
