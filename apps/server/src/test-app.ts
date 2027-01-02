import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { editingHeader } from "@varanda/contract";
import express from "express";
import { pino } from "pino";
import { createExpressions } from "./adapters/expressions.ts";
import { createApp } from "./adapters/http/app.ts";
import { cookieName } from "./adapters/http/auth-routes.ts";
import { openSqliteStorage } from "./adapters/sqlite/storage.ts";
import { createAuth, resetPassword } from "./auth/auth.ts";
import { createEditing } from "./auth/editing.ts";
import type { Passwords } from "./auth/ports.ts";
import { createConfigurations } from "./configuration/configuration.ts";
import { createIcons } from "./icons/icons.ts";
import type { IconSource } from "./icons/ports.ts";
import { createCustomIntegrations } from "./integrations/custom-integrations.ts";
import { createIntegrationDrafts } from "./integrations/drafts.ts";
import { createIntegrations } from "./integrations/integrations.ts";
import type { FetchAnswers } from "./integrations/ports.ts";
import { createVisits } from "./network/visits.ts";
import type { ReadFigures } from "./servers/ports.ts";
import { createServers } from "./servers/servers.ts";
import { createMonitor } from "./status/monitor.ts";
import type { WeatherSource } from "./weather/ports.ts";
import { createWeather } from "./weather/weather.ts";

/** Real hashing is slow on purpose, and has its own test. */
const fastPasswords: Passwords = {
  hash: async (password) => `hash of ${password}`,
  verify: async (password, hash) => hash === `hash of ${password}`,
};

/** Without network. A file called "missing" is not there. */
const fakeIconSource: IconSource = {
  list: async () => [
    { name: "jellyfin", aliases: ["Media Server"], files: ["jellyfin"] },
    { name: "github", aliases: [], files: ["github-light", "github"] },
    { name: "half", aliases: [], files: ["half", "missing"] },
  ],
  async download(file) {
    if (file === "missing") throw new Error("not found");
    return { type: "image/svg+xml", content: Buffer.from(`<svg id="${file}"/>`) };
  },
};

/** Reachable only with the right password. */
const fakeGlances: ReadFigures = async ({ password }) =>
  password === "secret"
    ? {
        isReachable: true,
        figures: {
          processor: { name: "Ryzen", usedPercent: 12, temperatureInCelsius: 51 },
          memory: { usedPercent: 40, amount: { usedBytes: 4, totalBytes: 10 } },
          gpus: [
            {
              id: "0",
              name: "private-gpu",
              usedPercent: 3,
              memoryUsedPercent: null,
              temperatureInCelsius: null,
            },
          ],
          disks: [
            {
              id: "/rootfs",
              name: null,
              usedPercent: 1,
              amount: { usedBytes: 1, totalBytes: 100 },
            },
            {
              id: "/mnt/films",
              name: "films",
              usedPercent: 2,
              amount: { usedBytes: 2, totalBytes: 100 },
            },
          ],
          adapters: [
            { id: "private-eth0", name: "private-eth0", receivedPerSecond: 5, sentPerSecond: 6 },
          ],
          uptimeInSeconds: 60,
        },
      }
    : { isReachable: false, reason: "wrong-password" };

/** A Portainer, reachable only with the right key. */
const fakePortainer: FetchAnswers = async ({ key }) => {
  if (key.kind !== "header" || key.text !== "secret") {
    return { isSuccessful: false, reason: "wrong-key" };
  }
  const containers = [
    { Names: ["/films"], State: "running", Status: "Up 2 hours" },
    { Names: ["/music"], State: "exited", Status: "Exited (0)" },
  ];
  return { isSuccessful: true, answers: { containers: JSON.stringify(containers) } };
};

const fakeWeatherSource: WeatherSource = {
  findCities: async (name) => [
    { name, region: null, country: "Brasil", latitude: -23.96, longitude: -46.33 },
  ],
  readForecast: async () => ({
    now: { condition: "rain", isDay: true, temperature: 27, apparentTemperature: 33 },
    days: [{ date: "2030-01-01", condition: "rain", highest: 31, lowest: 25, rainPercent: 80 }],
  }),
};

/** Builds the real app on a temporary database, with a clock the test controls. */
export function createTestApp() {
  const directory = mkdtempSync(join(tmpdir(), "varanda-"));
  const webDirectory = join(directory, "web");
  mkdirSync(webDirectory);
  writeFileSync(join(webDirectory, "index.html"), "<title>Varanda</title>");

  const logLines: string[] = [];
  const logger = pino({}, { write: (line) => logLines.push(line) });
  let time = Date.parse("2030-01-01T00:00:00Z");
  const storage = openSqliteStorage(directory);
  const dependencies = { ...storage, passwords: fastPasswords, clock: () => new Date(time) };
  const icons = createIcons({ ...dependencies, iconSource: fakeIconSource });
  const servers = createServers({ ...dependencies, readFigures: fakeGlances });
  let outboundRequests = 0;
  /** Counts every way of asking something of another machine for an Integration. */
  const fetchAnswers: FetchAnswers = (question) => {
    outboundRequests += 1;
    return fakePortainer(question);
  };
  const asking = { fetchAnswers, readAnswers: createExpressions() };
  const integrations = createIntegrations({
    ...dependencies,
    ...asking,
    logIn: async () => {
      outboundRequests += 1;
      return { isSuccessful: false, reason: "wrong-key" };
    },
    logOut: async () => {
      outboundRequests += 1;
    },
  });
  const weather = createWeather({ ...dependencies, weatherSource: fakeWeatherSource });
  const setupCode = "ABCD-EFGH-JKMN";
  const auth = createAuth({ ...dependencies, setupCode });
  const editing = createEditing(dependencies);
  const visits = createVisits({ ...storage, readGateways: async () => [] });
  const monitor = createMonitor({
    ...dependencies,
    runCheck: async () => ({ isReachable: true, latencyInMilliseconds: 12 }),
  });

  const app = createApp({
    ...storage,
    auth,
    editing,
    visits,
    configurations: createConfigurations(dependencies),
    icons,
    monitor,
    servers,
    integrations,
    customIntegrations: createCustomIntegrations(storage),
    integrationDrafts: createIntegrationDrafts(asking),
    weather,
    webDirectory,
    logger,
  });
  const unlockedBy = new Map<string, string>();
  const unlockingApp = express();
  unlockingApp.use((request, _response, next) => {
    const token = unlockedBy.get(request.get("Cookie") ?? "");
    if (token) request.headers[editingHeader] ??= token;
    next();
  }, app);

  return {
    /** Takes whoever sends the cookie of `logIn` as having given the Editing Password too. */
    app: unlockingApp,
    /** Exactly as it is, where editing starts locked for everyone. */
    lockedApp: app,
    monitor,
    storage,
    setupCode,
    outboundRequests: () => outboundRequests,
    backups() {
      const backups = join(directory, "backups");
      return existsSync(backups) ? readdirSync(backups) : [];
    },
    logs: () => logLines.join(""),
    passTime(milliseconds: number) {
      time += milliseconds;
    },
    resetPassword: (password: string) => resetPassword(dependencies, password),
    /** Sets the installation up and returns the Administrator's cookie. */
    async logIn() {
      const password = "any password";
      const cookie = `${cookieName}=${await auth.setUp({ setupCode, password })}`;
      unlockedBy.set(cookie, await editing.unlock(password, "test"));
      return cookie;
    },
    dispose() {
      storage.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}
