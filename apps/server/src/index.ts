import { join } from "node:path";
import { pino } from "pino";
import { createApp } from "./app.ts";
import { readConfig } from "./config.ts";
import { openDatabase } from "./database/open-database.ts";

const logger = pino();
const config = readConfig(process.env);
const database = openDatabase({ dataDirectory: config.dataDirectory });
const webDirectory = join(import.meta.dirname, "../../web/dist");

const server = createApp({ database, webDirectory, logger }).listen(config.port, (error) => {
  if (error) throw error;
  logger.info(`Varanda is listening on port ${config.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    logger.info(`Received ${signal}, shutting down`);
    server.close(() => database.$client.close());
    server.closeIdleConnections();
  });
}
