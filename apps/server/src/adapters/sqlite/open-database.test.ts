import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, expect, test } from "vitest";
import { migrationsDirectory, openDatabase } from "./open-database.ts";
import { administrator } from "./schema.ts";

let directory: string;
let dataDirectory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "varanda-"));
  dataDirectory = join(directory, "data");
});

afterEach(() => rmSync(directory, { recursive: true, force: true }));

const backups = () => {
  const path = join(dataDirectory, "backups");
  return existsSync(path) ? readdirSync(path) : [];
};

function migrationsWithOneMore() {
  const path = join(directory, "migrations");
  cpSync(migrationsDirectory, path, { recursive: true });
  const journalPath = join(path, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8"));
  const last = journal.entries.at(-1);
  journal.entries.push({ ...last, idx: last.idx + 1, when: last.when + 1, tag: "9999_next" });
  writeFileSync(journalPath, JSON.stringify(journal));
  writeFileSync(join(path, "9999_next.sql"), "CREATE TABLE `next_version` (`id` integer);");
  return path;
}

test("keeps data between restarts without creating backups", () => {
  const first = openDatabase({ dataDirectory });
  first.insert(administrator).values({ passwordHash: "hash", createdAt: new Date() }).run();
  first.$client.close();

  const second = openDatabase({ dataDirectory });
  expect(second.select().from(administrator).all()).toHaveLength(1);
  expect(backups()).toEqual([]);
  second.$client.close();
});

test("copies the existing data before applying a new migration", () => {
  const before = openDatabase({ dataDirectory });
  before.insert(administrator).values({ passwordHash: "hash", createdAt: new Date() }).run();
  before.$client.close();

  openDatabase({ dataDirectory, migrations: migrationsWithOneMore() }).$client.close();

  const [backupName, ...others] = backups();
  expect(others).toEqual([]);
  const backup = new Database(join(dataDirectory, "backups", String(backupName)));
  expect(backup.prepare("SELECT password_hash FROM administrator").all()).toHaveLength(1);
  expect(backup.prepare("SELECT 1 FROM sqlite_master WHERE name = 'next_version'").all()).toEqual(
    [],
  );
  backup.close();
});

test("refuses a second Administrator", () => {
  const database = openDatabase({ dataDirectory });
  const values = { passwordHash: "hash", createdAt: new Date() };
  database.insert(administrator).values(values).run();

  expect(() =>
    database
      .insert(administrator)
      .values({ ...values, id: 2 })
      .run(),
  ).toThrow();
  database.$client.close();
});
