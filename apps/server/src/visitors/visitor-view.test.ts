import {
  defaultHeader,
  type FigureChoice,
  type FigureKind,
  type Group,
  type Server,
  type ServerReport,
  usualFigureChoices,
  visitorPageSchema,
} from "@varanda/contract";
import { expect, test } from "vitest";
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
    uptimeInSeconds: 60,
  },
  history: [],
};

type Values = Partial<Omit<FigureChoice, "kind">>;
const choicesWith = (changed: Partial<Record<FigureKind, Values>>) =>
  usualFigureChoices.map((choice) => ({ ...choice, ...changed[choice.kind] }));
const seenWith = (changed: Partial<Record<FigureKind, Values>>, disks: Server["disks"] = []) =>
  reportForVisitors(report, { figureChoices: choicesWith(changed), disks }).figures;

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

test("a Visitor receives the choices for what is shown, in order, and none of the others", () => {
  const [processor, memory, gpu, disks, uptime] = choicesWith({
    processor: { label: "Chip", shownAs: "ring", hiddenDetails: ["temperature"] },
    memory: { isShown: false, label: "Secret memory", shownAs: "number" },
    disks: { label: "Storage", shownAs: "number" },
  }) as [FigureChoice, FigureChoice, FigureChoice, FigureChoice, FigureChoice];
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
    figureChoices: [disks, memory, uptime, gpu, processor],
    disks: [],
  };

  const seen = pageForVisitors({ width: "normal", header: defaultHeader, blocks: [server] });

  // The label of the disks is already in the figures.
  expect(seen.blocks).toMatchObject([
    {
      url: "https://nas.local",
      layout: "compact",
      almostFullPercent: 75,
      figureChoices: [{ ...disks, label: "" }, uptime, gpu, processor],
    },
  ]);
  expect(visitorPageSchema.parse(seen)).toEqual(seen);
  expect(JSON.stringify(seen)).not.toMatch(/Secret|"memory"/);
});

test("a Visitor learns that a Service has an Integration, and nothing private about it", () => {
  const group: Group = {
    kind: "group",
    id: "3f2b8c1e-5d4a-4f6b-8a7c-000000000001",
    name: "Containers",
    columns: 4,
    isCollapsible: false,
    background: null,
    hasNameBackground: true,
    serviceSurface: {},
    services: [
      {
        id: "3f2b8c1e-5d4a-4f6b-8a7c-000000000002",
        name: "Portainer",
        url: "https://portainer.example.com",
        shownAs: "banner",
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
          hidesList: true,
        },
      },
    ],
  };

  const seen = pageForVisitors({ width: "normal", header: defaultHeader, blocks: [group] });

  expect(seen.blocks).toMatchObject([
    { services: [{ integration: { integrationId: "portainer" } }] },
  ]);
  expect(visitorPageSchema.parse(seen)).toEqual(seen);
  expect(JSON.stringify(seen)).not.toMatch(/private|stored/);
});
