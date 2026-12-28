import { join } from "node:path";
import { pino } from "pino";
import { createApp } from "./adapters/http/app.ts";
import { scryptPasswords } from "./adapters/scrypt-passwords.ts";
import { openSqliteStorage } from "./adapters/sqlite/storage.ts";
import { createAuth } from "./auth/auth.ts";
import { createSetupCode } from "./auth/setup-code.ts";
import { readConfig } from "./config.ts";

const logger = pino();
const config = readConfig(process.env);
const storage = openSqliteStorage(config.dataDirectory);
// Created anew on every start and never stored: only someone who can read the log knows it.
const setupCode = createSetupCode();
const auth = createAuth({
  ...storage,
  passwords: scryptPasswords,
  clock: () => new Date(),
  setupCode,
});
const isSetUp = await auth.isSetUp();

const app = createApp({
  ...storage,
  auth,
  webDirectory: join(import.meta.dirname, "../../web/dist"),
  logger,
});
const server = app.listen(config.port, (error) => {
  if (error) throw error;
  logger.info(`Varanda is listening on port ${config.port}`);
  if (!isSetUp) {
    logger.info(`Open Varanda in the browser to set it up. Setup Code: ${setupCode}`);
  }
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    logger.info(`Received ${signal}, shutting down`);
    server.close(() => storage.close());
    server.closeIdleConnections();
  });
}
