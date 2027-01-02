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
import { usualFigureChoices } from "@varanda/contract";
import Database from "better-sqlite3";
import { afterEach, beforeEach, expect, test } from "vitest";
import { migrationsDirectory, openDatabase } from "./open-database.ts";
import { administrator, server, settings } from "./schema.ts";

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

/** A copy whose list of migrations the test can change. */
function copyMigrations() {
  const path = join(directory, "migrations");
  cpSync(migrationsDirectory, path, { recursive: true });
  const journalPath = join(path, "meta", "_journal.json");
  return { path, journalPath, journal: JSON.parse(readFileSync(journalPath, "utf8")) };
}

/** As an installation that stopped before this one. */
function migrationsBefore(tag: string) {
  const { path, journalPath, journal } = copyMigrations();
  const index = journal.entries.findIndex((entry: { tag: string }) => entry.tag === tag);
  expect(index).toBeGreaterThan(0);
  journal.entries.length = index;
  writeFileSync(journalPath, JSON.stringify(journal));
  return path;
}

function migrationsWithOneMore() {
  const { path, journalPath, journal } = copyMigrations();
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

test("networks that could only look do not get to see what is private", () => {
  const before = openDatabase({
    dataDirectory,
    migrations: migrationsBefore("0037_close_open_networks"),
  });
  before
    .insert(settings)
    .values({
      checkIntervalInSeconds: 60,
      openNetworks: ["192.168.1.0/24"],
      trustedProxies: ["172.18.0.3"],
    })
    .run();
  before.$client.close();

  const after = openDatabase({ dataDirectory });
  const saved = after.select().from(settings).get();
  after.$client.close();

  expect(saved).toMatchObject({ openNetworks: [], trustedProxies: ["172.18.0.3"] });
});

test("a server keeps showing what it did before its figures had choices of their own", () => {
  const before = openDatabase({
    dataDirectory,
    migrations: migrationsBefore("0027_server_choices"),
  });
  const insert = before.$client.prepare(
    `INSERT INTO server (id, name, columns, surface, address, username,
      accepts_invalid_certificate, figures_shown_as, hidden_figures, disks, position)
    VALUES (?, 'NAS', 4, '{}', 'http://nas:61208', '', 0, 'ring', ?, '[]', 0)`,
  );
  insert.run("untouched", "[]");
  insert.run("chosen", '["gpu","temperature","uptime"]');
  before.$client.close();

  const after = openDatabase({ dataDirectory });
  const servers = after.select().from(server).all();
  after.$client.close();
  const choices = new Map(servers.map(({ id, figureChoices }) => [id, figureChoices]));

  // The network came later, and does not appear by itself on a Page that was finished.
  expect(choices.get("untouched")).toEqual(
    usualFigureChoices.map((choice) => ({ ...choice, isShown: choice.kind !== "adapters" })),
  );
  expect(choices.get("chosen")).toEqual(
    usualFigureChoices.map((choice) => ({
      ...choice,
      isShown: !["gpu", "uptime", "adapters"].includes(choice.kind),
      hiddenDetails: ["processor", "gpu"].includes(choice.kind) ? ["temperature"] : [],
    })),
  );
  expect(servers).toMatchObject([
    { url: null, layout: "grid", almostFullPercent: 90 },
    { url: null, layout: "grid", almostFullPercent: 90 },
  ]);
});
