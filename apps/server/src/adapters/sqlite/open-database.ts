import { mkdirSync } from "node:fs";
import { join } from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import * as schema from "./schema.ts";

export const migrationsDirectory = join(import.meta.dirname, "../../../migrations");

export type AppDatabase = ReturnType<typeof openDatabase>;
export type Transaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

type Options = { dataDirectory: string; migrations?: string };

/** Opens the database and brings it up to date, copying it first when it is about to change. */
export function openDatabase({ dataDirectory, migrations = migrationsDirectory }: Options) {
  mkdirSync(dataDirectory, { recursive: true });
  const connection = new Database(join(dataDirectory, "varanda.db"));
  try {
    connection.pragma("journal_mode = WAL");
    if (hasPendingMigrations(connection, migrations)) {
      backUp(connection, dataDirectory);
    }
    const database = drizzle(connection, { schema });
    migrate(database, { migrationsFolder: migrations });
    connection.pragma("foreign_keys = ON");
    return database;
  } catch (error) {
    connection.close();
    throw error;
  }
}

/** A new, empty database reports false: there is nothing in it to protect. */
function hasPendingMigrations(connection: Database.Database, migrations: string) {
  const isInitialized = connection
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'")
    .get();
  if (!isInitialized) return false;

  const lastApplied = connection
    .prepare("SELECT max(created_at) FROM __drizzle_migrations")
    .pluck()
    .get() as number | null;
  if (lastApplied === null) return false;

  return readMigrationFiles({ migrationsFolder: migrations }).some(
    (migration) => migration.folderMillis > lastApplied,
  );
}

/** Copies the whole database to a new file in the folder of the backups. */
export function backUp(connection: Database.Database, dataDirectory: string) {
  const directory = join(dataDirectory, "backups");
  mkdirSync(directory, { recursive: true });
  const timestamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
  // VACUUM INTO also includes changes still in the write-ahead log, unlike copying the file.
  connection.prepare("VACUUM INTO ?").run(join(directory, `varanda-${timestamp}.db`));
}
