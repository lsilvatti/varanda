import { join } from "node:path";
import { pino } from "pino";
import { createDashboardIcons } from "./adapters/dashboard-icons.ts";
import { createExpressions } from "./adapters/expressions.ts";
import { readGateways } from "./adapters/gateways.ts";
import { createGlances } from "./adapters/glances.ts";
import { createApp } from "./adapters/http/app.ts";
import { createHttpCheck } from "./adapters/http-check.ts";
import { createIntegrationRoutes } from "./adapters/integration-routes.ts";
import { createOpenMeteo } from "./adapters/open-meteo.ts";
import { repeat } from "./adapters/repeat.ts";
import { scryptPasswords } from "./adapters/scrypt-passwords.ts";
import { createSessionLogins } from "./adapters/session-logins.ts";
import { openSqliteStorage } from "./adapters/sqlite/storage.ts";
import { type Auth, createAuth } from "./auth/auth.ts";
import { createEditing, type Editing } from "./auth/editing.ts";
import { createSetupCode } from "./auth/setup-code.ts";
import { readConfig } from "./config.ts";
import { createConfigurations } from "./configuration/configuration.ts";
import type { ConfigurationStore } from "./configuration/ports.ts";
import { createIcons } from "./icons/icons.ts";
import { createCustomIntegrations } from "./integrations/custom-integrations.ts";
import { createIntegrationDrafts } from "./integrations/drafts.ts";
import { createIntegrations } from "./integrations/integrations.ts";
import { createVisits } from "./network/visits.ts";
import type { PageStore } from "./page/ports.ts";
import { collectionIntervalInMilliseconds, createServers } from "./servers/servers.ts";
import type { SettingsStore } from "./settings/ports.ts";
import { readSettings } from "./settings/settings.ts";
import { createMonitor } from "./status/monitor.ts";
import { createWeather } from "./weather/weather.ts";

type Options = {
  /** Leave out to accept connections from the whole network. */
  host?: string;
  /** Lets development replace how access is decided. */
  adaptAuth?: (auth: Auth) => Auth;
  /** The same for editing. */
  adaptEditing?: (editing: Editing) => Editing;
};

export async function startServer({
  host,
  adaptAuth = (auth) => auth,
  adaptEditing = (editing) => editing,
}: Options = {}) {
  const logger = pino();
  const config = readConfig(process.env);
  const storage = openSqliteStorage(config.dataDirectory);
  const clock = () => new Date();
  // Created anew on every start and never stored: only someone who can read the log knows it.
  const setupCode = createSetupCode();
  const auth = adaptAuth(createAuth({ ...storage, passwords: scryptPasswords, clock, setupCode }));
  const editing = adaptEditing(createEditing({ ...storage, passwords: scryptPasswords, clock }));
  const isSetUp = await auth.isSetUp();

  const reportCheckFailure = (err: unknown) => logger.error({ err }, "Checking Services failed");
  const monitor = createMonitor({ ...storage, runCheck: createHttpCheck(), clock });
  const checks = repeat({
    task: monitor.checkAll,
    readDelay: async () =>
      (await readSettings(storage.settingsStore)).checkIntervalInSeconds * 1000,
    onError: reportCheckFailure,
  });

  const servers = createServers({ ...storage, readFigures: createGlances(), clock });
  const collection = repeat({
    task: servers.collectHistories,
    readDelay: async () => collectionIntervalInMilliseconds,
    onError: (err) => logger.error({ err }, "Collecting the history of Servers failed"),
  });

  const pages: PageStore = {
    ...storage.pages,
    async update(change) {
      const page = await storage.pages.update(change);
      // Runs in the background, so that saving does not wait for slow Services.
      monitor.checkNew().catch(reportCheckFailure);
      return page;
    },
  };
  const settingsStore: SettingsStore = {
    ...storage.settingsStore,
    async save(settings) {
      await storage.settingsStore.save(settings);
      await checks.restartWait();
    },
  };

  const configurationStore: ConfigurationStore = {
    ...storage.configurationStore,
    async replace(configuration) {
      await storage.configurationStore.replace(configuration);
      await checks.restartWait();
      monitor.checkNew().catch(reportCheckFailure);
    },
  };

  const asking = {
    fetchAnswers: createIntegrationRoutes({ logger }),
    readAnswers: createExpressions(),
  };
  const app = createApp({
    ...storage,
    auth,
    editing,
    visits: createVisits({ ...storage, readGateways }),
    pages,
    settingsStore,
    configurations: createConfigurations({ configurationStore, clock }),
    icons: createIcons({ ...storage, iconSource: createDashboardIcons(), clock }),
    monitor,
    servers,
    integrations: createIntegrations({
      ...storage,
      ...createSessionLogins({ logger }),
      ...asking,
      clock,
    }),
    customIntegrations: createCustomIntegrations(storage),
    integrationDrafts: createIntegrationDrafts(asking),
    weather: createWeather({ weatherSource: createOpenMeteo(), clock }),
    webDirectory: join(import.meta.dirname, "../../web/dist"),
    logger,
  });
  const server = app.listen({ port: config.port, host }, (error) => {
    if (error) throw error;
    logger.info(`Varanda is listening on port ${config.port}`);
    if (!isSetUp) {
      logger.info(`Open Varanda in the browser to set it up. Setup Code: ${setupCode}`);
    }
  });

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      logger.info(`Received ${signal}, shutting down`);
      checks.stop();
      collection.stop();
      server.close(() => {
        storage.close();
        // Checks still waiting for an answer would otherwise delay the exit.
        process.exit();
      });
      server.closeIdleConnections();
    });
  }
}
