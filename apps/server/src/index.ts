import { join } from "node:path";
import { pino } from "pino";
import { createApp } from "./app.ts";
import { hasAdministrator } from "./auth/administrator.ts";
import { createSetupCode } from "./auth/setup-code.ts";
import { readConfig } from "./config.ts";
import { openDatabase } from "./database/open-database.ts";

const logger = pino();
const config = readConfig(process.env);
const database = openDatabase({ dataDirectory: config.dataDirectory });
const webDirectory = join(import.meta.dirname, "../../web/dist");

// Created anew on every start and never stored: only someone who can read the log knows it.
const setupCode = createSetupCode();

const app = createApp({ database, webDirectory, logger, setupCode });
const server = app.listen(config.port, (error) => {
  if (error) throw error;
  logger.info(`Varanda is listening on port ${config.port}`);
  if (!hasAdministrator(database)) {
    logger.info(`Open Varanda in the browser to set it up. Setup Code: ${setupCode}`);
  }
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    logger.info(`Received ${signal}, shutting down`);
    server.close(() => database.$client.close());
    server.closeIdleConnections();
  });
}
