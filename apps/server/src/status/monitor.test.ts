import { defaultHeader, type Page, type Service } from "@varanda/contract";
import { beforeEach, expect, test } from "vitest";
import { createMonitor } from "./monitor.ts";
import type { CheckResult, CheckTarget, SettledStatus } from "./ports.ts";

const minute = 60_000;
const start = Date.parse("2030-01-01T00:00:00Z");
const at = (minutes: number) => new Date(start + minutes * minute).toISOString();

let time: number;
let services: Service[];
let saved: Map<string, SettledStatus>;
let saves: number;
let checked: CheckTarget[];
let answer: (target: CheckTarget) => CheckResult | Promise<CheckResult>;

const up: CheckResult = { isReachable: true, latencyInMilliseconds: 12 };
const down: CheckResult = { isReachable: false };

const service = (values: Partial<Service> = {}): Service => ({
  id: "plex",
  name: "Plex",
  url: "https://plex.example.com",
  shownAs: "banner",
  size: null,
  surface: {},
  isChecked: true,
  isShortcut: false,
  icon: null,
  hasIconBackground: false,
  checkAddress: null,
  acceptsInvalidCertificate: false,
  integration: null,
  ...values,
});

/** Starting another monitor on the same data is what a server restart does. */
const startMonitor = () =>
  createMonitor({
    pages: {
      read: async (): Promise<Page> => ({
        width: "normal",
        header: defaultHeader,
        blocks: [
          {
            id: "media",
            name: "Media",
            kind: "group" as const,
            columns: 4,
            isCollapsible: false,
            background: null,
            hasNameBackground: true,
            serviceSurface: {},
            services,
          },
        ],
      }),
    },
    statusStore: {
      readAll: async () => [...saved.values()],
      save: async (status) => {
        saves += 1;
        saved.set(status.serviceId, status);
      },
      removeAllExcept: async (ids) => {
        for (const id of saved.keys()) if (!ids.includes(id)) saved.delete(id);
      },
    },
    runCheck: async (target) => {
      checked.push(target);
      return answer(target);
    },
    clock: () => new Date(time),
  });

let monitor: ReturnType<typeof startMonitor>;

beforeEach(() => {
  time = start;
  services = [service()];
  saved = new Map();
  saves = 0;
  checked = [];
  answer = () => up;
  monitor = startMonitor();
});

async function checkAfterAMinute(result: CheckResult) {
  time += minute;
  answer = () => result;
  await monitor.checkAll();
  return (await monitor.getStatuses()).statuses[0];
}

test("a Service is unknown until checked, then online since that moment", async () => {
  expect((await monitor.getStatuses()).statuses).toEqual([
    { serviceId: "plex", state: "unknown", since: null, latencyInMilliseconds: null },
  ]);

  expect(await checkAfterAMinute(up)).toEqual({
    serviceId: "plex",
    state: "online",
    since: at(1),
    latencyInMilliseconds: 12,
  });
  expect(await checkAfterAMinute(up)).toMatchObject({ state: "online", since: at(1) });
});

test("one failure changes nothing, a second in a row means offline", async () => {
  await checkAfterAMinute(up);
  expect(await checkAfterAMinute(down)).toMatchObject({ state: "online", since: at(1) });
  await checkAfterAMinute(up);
  expect(await checkAfterAMinute(down)).toMatchObject({ state: "online", since: at(1) });
  expect(await checkAfterAMinute(down)).toMatchObject({ state: "offline", since: at(5) });
  expect(await checkAfterAMinute(up)).toMatchObject({ state: "online", since: at(6) });
});

test("a Service that never answered goes from unknown to offline", async () => {
  expect(await checkAfterAMinute(down)).toMatchObject({ state: "unknown", since: null });
  expect(await checkAfterAMinute(down)).toMatchObject({ state: "offline", since: at(2) });
});

test("the status survives a restart, and is saved only when it changes", async () => {
  await checkAfterAMinute(up);
  await checkAfterAMinute(up);
  expect(saves).toBe(1);

  monitor = startMonitor();

  expect((await monitor.getStatuses()).statuses[0]).toMatchObject({
    state: "online",
    since: at(1),
  });
  expect(await checkAfterAMinute(up)).toMatchObject({ since: at(1) });
  expect(saves).toBe(1);
});

test("uses the Check Address instead of the link, and passes the certificate choice on", async () => {
  services = [service({ checkAddress: "http://plex:32400", acceptsInvalidCertificate: true })];
  await monitor.checkAll();
  expect(checked).toEqual([{ address: "http://plex:32400", acceptsInvalidCertificate: true }]);
});

test("ignores Services that are not checked", async () => {
  services = [service({ isChecked: false })];
  await monitor.checkAll();
  expect(checked).toEqual([]);
  expect((await monitor.getStatuses()).statuses).toEqual([]);
});

test("forgets the status when the address changes or checking stops", async () => {
  await checkAfterAMinute(up);

  services = [service({ url: "https://other.example.com" })];
  expect((await monitor.getStatuses()).statuses[0]).toMatchObject({ state: "unknown" });

  services = [service({ isChecked: false })];
  await monitor.checkAll();
  expect(saved.size).toBe(0);
});

test("checks new Services right away without repeating the others", async () => {
  await monitor.checkAll();
  services = [service(), service({ id: "nas", url: "http://nas" })];
  checked = [];

  await monitor.checkNew();

  expect(checked.map(({ address }) => address)).toEqual(["http://nas"]);
});

test("overlapping rounds count a slow failure once", async () => {
  const { promise, resolve } = Promise.withResolvers<CheckResult>();
  answer = () => promise;
  const rounds = [monitor.checkAll(), monitor.checkAll()];
  resolve(down);
  await Promise.all(rounds);

  expect((await monitor.getStatuses()).statuses[0]).toMatchObject({ state: "unknown" });
});
