import {
  defaultHeader,
  type FigureChoice,
  type FigureKind,
  type Group,
  type Server,
  type ServerReport,
  type Service,
  usualFigureChoices,
  visitorPageSchema,
} from "@varanda/contract";
import { expect, test } from "vitest";
import { readyMadeIntegrations } from "../integrations/ready-made.ts";
import { pageForVisitors, reportForVisitors } from "./visitor-view.ts";

const amount = { usedBytes: 4321, totalBytes: 98765 };
const report: ServerReport = {
  state: "online",
  offlineSince: null,
  figures: {
    processor: { name: "Ryzen", usedPercent: 1, temperatureInCelsius: 51 },
    memory: { usedPercent: 2, amount },
    gpus: [
      {
        id: "0",
        name: "Radeon",
        usedPercent: 3,
        memoryUsedPercent: 77,
        temperatureInCelsius: 62,
      },
    ],
    disks: [
      { id: "/rootfs", name: null, usedPercent: 4, amount },
      { id: "/rootfs/mnt/films", name: "/mnt/films", usedPercent: 5, amount },
    ],
    adapters: [
      { id: "eth0", name: "eth0", receivedPerSecond: 10, sentPerSecond: 20 },
      { id: "wg-private", name: "wg-private", receivedPerSecond: 30, sentPerSecond: 40 },
    ],
    uptimeInSeconds: 60,
  },
  history: [],
};

type Values = Partial<Omit<FigureChoice, "kind">>;
const choicesWith = (changed: Partial<Record<FigureKind, Values>>) =>
  usualFigureChoices.map((choice) => ({ ...choice, ...changed[choice.kind] }));
const seenWith = (changed: Partial<Record<FigureKind, Values>>, disks: Server["disks"] = []) =>
  reportForVisitors(report, {
    figureChoices: choicesWith(changed),
    disks,
    adapters: [],
  }).figures;

test.each([
  ["processor", "Ryzen"],
  ["gpu", "Radeon"],
] as const)("the model goes with a hidden %s", (kind, model) => {
  expect(JSON.stringify(seenWith({ [kind]: { isShown: false } }))).not.toContain(model);
});

test("a hidden detail does not reach a Visitor, and the same one of another figure does", () => {
  expect(seenWith({ processor: { hiddenDetails: ["model"] } })).toMatchObject({
    processor: { name: null, usedPercent: 1, temperatureInCelsius: 51 },
    gpus: [{ name: "Radeon" }],
  });
  expect(seenWith({ gpu: { hiddenDetails: ["model", "temperature", "memory"] } })).toMatchObject({
    processor: { name: "Ryzen", temperatureInCelsius: 51 },
    gpus: [{ name: "", usedPercent: 3, memoryUsedPercent: null, temperatureInCelsius: null }],
  });
  expect(seenWith({ memory: { hiddenDetails: ["amount"] } })).toMatchObject({
    memory: { usedPercent: 2, amount: null },
    disks: [{ amount }, { amount }],
  });
  expect(seenWith({ disks: { hiddenDetails: ["amount"] } })).toMatchObject({
    memory: { amount },
    disks: [{ amount: null }, { amount: null }],
  });
});

test("the label of the disks takes the place of where they are mounted", () => {
  const seen = seenWith({ disks: { label: "Storage" } }, [
    { id: "/rootfs", name: "System", isShown: true },
  ]);

  expect(seen?.disks.map(({ id, name }) => [id, name])).toEqual([
    ["0", "System"],
    ["1", "Storage"],
  ]);
  expect(JSON.stringify(seen)).not.toContain("mnt");
});

test("a hidden adapter, or direction, does not reach a Visitor, nor through the history", () => {
  const moment = { readAt: "2030-01-01T00:00:00.000Z", processor: null, memory: null, gpus: [] };
  const measured = (report.figures?.adapters ?? []).map(({ name, ...speeds }) => speeds);
  const withHistory: ServerReport = {
    ...report,
    history: [{ ...moment, adapters: measured.toReversed() }],
  };
  const choices = {
    figureChoices: choicesWith({ adapters: { hiddenDetails: ["sent"] } }),
    disks: [],
    adapters: [
      { id: "wg-private", name: "Tunnel", isShown: false },
      { id: "eth0", name: "Internet", isShown: true },
    ],
  };
  const speeds = { receivedPerSecond: 10, sentPerSecond: null };

  const seen = reportForVisitors(withHistory, choices);
  expect(seen.figures?.adapters).toEqual([{ id: "0", name: "Internet", ...speeds }]);
  expect(seen.history[0]?.adapters).toEqual([{ id: "0", ...speeds }]);

  const hidden = reportForVisitors(withHistory, {
    ...choices,
    figureChoices: choicesWith({ adapters: { isShown: false } }),
  });
  expect(hidden.figures?.adapters).toEqual([]);
  expect(hidden.history[0]?.adapters).toEqual([]);
});

test("a Visitor receives the choices for what is shown, in order, and none of the others", () => {
  const [processor, memory, gpu, disks, adapters, uptime] = choicesWith({
    processor: { label: "Chip", shownAs: "ring", hiddenDetails: ["temperature"] },
    memory: { isShown: false, label: "Secret memory", shownAs: "number" },
    disks: { label: "Storage", shownAs: "number" },
    adapters: { label: "Cable" },
  }) as [FigureChoice, FigureChoice, FigureChoice, FigureChoice, FigureChoice, FigureChoice];
  const server: Server = {
    kind: "server",
    id: "3f2b8c1e-5d4a-4f6b-8a7c-000000000003",
    name: "NAS",
    url: "https://nas.local",
    columns: 4,
    isCollapsible: false,
    surface: {},
    address: "http://nas:61208",
    username: "",
    password: { kind: "none" },
    acceptsInvalidCertificate: false,
    figuresShownAs: "meter",
    layout: "compact",
    almostFullPercent: 75,
    figureChoices: [disks, memory, uptime, gpu, processor, adapters],
    disks: [],
    adapters: [{ id: "wg-private", name: "", isShown: false }],
  };

  const seen = pageForVisitors({ width: "normal", header: defaultHeader, blocks: [server] }, []);

  // The label of the disks is already in the figures.
  expect(seen.blocks).toMatchObject([
    {
      url: "https://nas.local",
      layout: "compact",
      almostFullPercent: 75,
      figureChoices: [{ ...disks, label: "" }, uptime, gpu, processor, { ...adapters, label: "" }],
    },
  ]);
  expect(visitorPageSchema.parse(seen)).toEqual(seen);
  expect(JSON.stringify(seen)).not.toMatch(/Secret|"memory"/);
});

const portainer: Service = {
  id: "3f2b8c1e-5d4a-4f6b-8a7c-000000000002",
  name: "Portainer",
  url: "https://portainer.example.com",
  shownAs: "banner",
  size: null,
  surface: {},
  isChecked: true,
  isShortcut: false,
  icon: null,
  hasIconBackground: false,
  checkAddress: null,
  acceptsInvalidCertificate: false,
  integration: {
    integrationId: "portainer",
    key: { kind: "stored" },
    credentials: { password: { kind: "stored" } },
    extraFields: { environment: "private-environment" },
    hiddenFigures: ["private-figure"],
    hidesList: false,
  },
};
const pageWithService = (service: Service) => {
  const group: Group = {
    kind: "group",
    id: "3f2b8c1e-5d4a-4f6b-8a7c-000000000001",
    name: "Containers",
    columns: 4,
    isCollapsible: false,
    background: null,
    hasNameBackground: true,
    serviceSurface: {},
    services: [service],
  };
  return pageForVisitors(
    { width: "normal", header: defaultHeader, blocks: [group] },
    readyMadeIntegrations,
  );
};

test("a Visitor learns that a Service has an Integration, and nothing private about it", () => {
  const seen = pageWithService(portainer);

  expect(seen.blocks).toMatchObject([
    { services: [{ integration: { integrationId: "portainer" } }] },
  ]);
  expect(visitorPageSchema.parse(seen)).toEqual(seen);
  expect(JSON.stringify(seen)).not.toMatch(/private|stored/);
});

const withoutList = portainer.integration && { ...portainer.integration, hidesList: true };
test.each([
  ["a Large Banner", { size: "large" }, "large", true],
  ["a Banner that hides its list", { integration: withoutList }, "medium", true],
  ["a Small Banner", { size: "small" }, "small", false],
  ["a Banner without an Integration", { size: "wide", integration: null }, "small", false],
  ["a Tile", { shownAs: "tile", size: "wide" }, null, false],
] as const)("a Visitor receives the size of %s already decided", (_, values, size, hasFigures) => {
  const seen = pageWithService({ ...portainer, ...values });

  expect(seen.blocks).toMatchObject([
    { services: [{ size, integration: hasFigures ? { integrationId: "portainer" } : null }] },
  ]);
  expect(visitorPageSchema.parse(seen)).toEqual(seen);
});

test("a Visitor is told that a Banner follows its list, and nothing else is left to decide", () => {
  const [block] = pageWithService(portainer).blocks;
  const service = block?.kind === "group" ? block.services[0] : undefined;
  const pageWith = (values: object) => ({
    ...pageWithService(portainer),
    blocks: [{ ...block, services: [{ ...service, ...values }] }],
  });
  expect(service?.size).toBeNull();
  expect(visitorPageSchema.safeParse(pageWith({})).success).toBe(true);
  expect(visitorPageSchema.safeParse(pageWith({ integration: null })).success).toBe(false);
  expect(visitorPageSchema.safeParse(pageWith({ shownAs: "tile", size: "large" })).success).toBe(
    false,
  );
});
