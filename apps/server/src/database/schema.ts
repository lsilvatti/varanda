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
