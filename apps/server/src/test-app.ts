import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pino } from "pino";
import { createApp } from "./app.ts";
import { openDatabase } from "./database/open-database.ts";

/** Builds the real app on a temporary database, for tests. */
export function createTestApp() {
  const directory = mkdtempSync(join(tmpdir(), "varanda-"));
  const webDirectory = join(directory, "web");
  mkdirSync(webDirectory);
  writeFileSync(join(webDirectory, "index.html"), "<title>Varanda</title>");

  const logLines: string[] = [];
  const logger = pino({}, { write: (line) => logLines.push(line) });
  const database = openDatabase({ dataDirectory: directory });
  const setupCode = "ABCD-EFGH-JKMN";

  return {
    app: createApp({ database, webDirectory, logger, setupCode }),
    database,
    setupCode,
    logs: () => logLines.join(""),
    dispose() {
      database.$client.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}
