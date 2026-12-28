import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** An installation has exactly one Administrator, so only a row with id 1 is allowed. */
export const administrator = sqliteTable(
  "administrator",
  {
    id: integer().primaryKey().default(1),
    passwordHash: text("password_hash").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [check("administrator_is_single", sql`${table.id} = 1`)],
);

/** Holds a hash of each session token, so a leaked database cannot be used to log in. */
export const session = sqliteTable("session", {
  tokenHash: text("token_hash").primaryKey(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
});

export const group = sqliteTable("group", {
  id: text().primaryKey(),
  name: text().notNull(),
  position: integer().notNull(),
});

export const service = sqliteTable("service", {
  id: text().primaryKey(),
  groupId: text("group_id")
    .notNull()
    .references(() => group.id, { onDelete: "restrict" }),
  name: text().notNull(),
  url: text().notNull(),
  position: integer().notNull(),
});
