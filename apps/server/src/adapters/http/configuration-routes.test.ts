import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  type Export,
  exportFormat,
  type FigureChoice,
  groupsOf,
  integrationsSchema,
  mapSecrets,
  type Page,
  usualFigureChoices,
} from "@varanda/contract";
import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createTestApp } from "../../test-app.ts";

/** Installations have files like these. If any is refused, theirs are too. */
const readFormat = (format: number) =>
  JSON.parse(readFileSync(join(import.meta.dirname, `export-format-${format}.json`), "utf8"));
const format1 = readFormat(1);
const format2 = readFormat(2);
const format3 = readFormat(3);
const format4 = readFormat(4);
const format5 = readFormat(5);
const format6 = readFormat(6);
const format7 = readFormat(7);
const format8 = readFormat(8);
const format9 = readFormat(9);
const example: Export = readFormat(10);

type OlderFile = Omit<Export, "page" | "settings" | "integrations"> & {
  page: { header: { parts: { kind: string }[] }; blocks: { services?: object[] }[] };
  settings: object;
};

/** The network came in format 8, hidden and before the uptime. */
const hiddenAdapters = usualFigureChoices
  .filter(({ kind }) => kind === "adapters")
  .map((choice) => ({ ...choice, isShown: false }));
const withAdapters = (block: object) => {
  if (!("figureChoices" in block)) return block;
  const figureChoices = block.figureChoices as FigureChoice[];
  const uptime = figureChoices.findIndex(({ kind }) => kind === "uptime");
  return {
    ...block,
    figureChoices: figureChoices.toSpliced(uptime, 0, ...hiddenAdapters),
    adapters: [],
  };
};
/** The size came in format 9, chosen by Varanda until the Administrator does, as did the dot. */
const withSizes = <Block extends { services?: object[] }>(block: Block) =>
  block.services
    ? { ...block, services: block.services.map((service) => ({ ...service, size: null })) }
    : block;
/** Format 10 took it out. */
const withoutMenu = <Older extends Pick<OlderFile["page"], "header">>(page: Older) => ({
  ...page,
  header: { ...page.header, parts: page.header.parts.filter(({ kind }) => kind !== "menu") },
});
const upgraded = (file: Export) => ({
  ...file,
  format: exportFormat,
  page: { ...withoutMenu(file.page), blocks: file.page.blocks.map(withAdapters).map(withSizes) },
  settings: {
    ...file.settings,
    openNetworks: [],
    hidesEditingButton: false,
    sizeUnit: "automatic",
    statusShownAs: "text",
  },
  images: expect.any(Array),
});

/** What an Import fills in, for a file that did not have it yet. */
const withIntegrations = <File extends OlderFile>(file: File) => ({
  ...file,
  page: {
    ...withoutMenu(file.page),
    blocks: file.page.blocks.map((block) =>
      block.services
        ? {
            ...block,
            services: block.services.map((service) => ({
              ...service,
              integration: null,
              size: null,
            })),
          }
        : withAdapters(block),
    ),
  },
  settings: {
    ...file.settings,
    openNetworks: [],
    hidesEditingButton: false,
    integrationIntervalInSeconds: 30,
    sizeUnit: "automatic",
    statusShownAs: "text",
  },
});

let context: ReturnType<typeof createTestApp>;
let cookie: string;

beforeEach(async () => {
  context = createTestApp();
  cookie = await context.logIn();
});

afterEach(() => context.dispose());

const send = (method: "get" | "put" | "post", path: string, body?: object) =>
  request(context.app)[method](`/api${path}`).set("Cookie", cookie).send(body);
const importFile = (file: object) => send("post", "/import", file);
const readExport = async (): Promise<Export> => (await send("get", "/export").expect(200)).body;

/** The older files hide the uptime, and had no other choice to keep. */
const withServerChoices = (page: { blocks: { kind: string; hiddenFigures?: string[] }[] }) => ({
  ...page,
  blocks: page.blocks.map(({ hiddenFigures, ...block }) => {
    if (block.kind !== "server") return { ...block, isCollapsible: false };
    expect(hiddenFigures).toEqual(["uptime"]);
    const figureChoices = usualFigureChoices.map((choice) => ({
      ...choice,
      isShown: choice.kind !== "uptime" && choice.kind !== "adapters",
    }));
    return {
      ...block,
      isCollapsible: false,
      url: null,
      figureChoices,
      layout: "grid",
      almostFullPercent: 90,
      adapters: [],
    };
  }),
});

const nas = example.page.blocks.find((block) => block.kind === "server");
const pageWithPassword = (address: string): Page => ({
  ...example.page,
  blocks: example.page.blocks.map((block) =>
    block.kind === "server"
      ? { ...block, address, password: { kind: "typed", text: "secret" } }
      : block,
  ),
});

test("an Export recreates the whole Configuration, images included", async () => {
  await importFile(example).expect(200);

  const exported = await readExport();
  expect(exported).toMatchObject({ ...example, images: expect.any(Array) });
  expect(new Set(exported.images)).toEqual(new Set(example.images));
  // Still logged in, with the same password as before.
  await send("get", "/settings").expect(200, example.settings);
});

test("an Export of format 1 still imports and fills in new fields", async () => {
  await importFile(format1).expect(200);

  const exported = await readExport();
  expect(exported.format).toBe(exportFormat);
  expect(exported.appearance.themes[0]?.background).toEqual({
    kind: "image",
    imageId: "3f2b8c1e-5d4a-4f6b-8a7c-000000000014",
    fill: "cover",
  });
  expect(exported.appearance.themes[0]).toMatchObject({
    headerSurface: { borderInPixels: 1 },
    groupSurface: { borderInPixels: 1 },
    serviceSurface: { borderInPixels: 1 },
    serverSurface: { borderInPixels: 1 },
  });
});

test("an Export of format 2 still imports, and its Themes stay without an overlay", async () => {
  await importFile(format2).expect(200);

  const exported = await readExport();
  expect(exported.format).toBe(exportFormat);
  expect(exported.appearance).toEqual(format2.appearance);
  expect(exported.page).toEqual(withServerChoices(withIntegrations(format2).page));
  expect(exported.settings).toEqual(withIntegrations(format2).settings);
});

test("an Export of format 3 still imports, and its server shows what it did", async () => {
  await importFile(format3).expect(200);

  const exported = await readExport();
  expect(exported.format).toBe(exportFormat);
  expect(exported.page).toEqual(withServerChoices(withIntegrations(format3).page));
  expect(exported.appearance).toEqual(format3.appearance);
  expect(exported.settings).toEqual(withIntegrations(format3).settings);
});

test("an Export of format 4 still imports, and its Services have no Integration", async () => {
  await importFile(format4).expect(200);

  const exported = await readExport();
  expect(exported.format).toBe(exportFormat);
  expect(exported.page).toEqual(withIntegrations(format4).page);
  expect(exported.settings).toEqual(withIntegrations(format4).settings);
});

test("an Export of format 5 still imports, and its Integrations have no login", async () => {
  await importFile(format5).expect(200);

  const exported = await readExport();
  expect(exported.format).toBe(exportFormat);
  const integrationsIn = (page: Page) =>
    groupsOf(page).flatMap(({ services }) => services.map(({ integration }) => integration));
  expect(integrationsIn(exported.page)).toEqual(
    integrationsIn(format5.page).map(
      (integration) => integration && { ...integration, credentials: {} },
    ),
  );
  expect(exported.settings).toEqual(upgraded(format5).settings);
});

test("an Export of format 6 still imports, and brings no Integrations of its own", async () => {
  await importFile(example).expect(200, { integrations: 2 });
  await importFile(format6).expect(200, { integrations: 0 });

  const exported = await readExport();
  expect(exported).toMatchObject({ ...upgraded(format6), integrations: [] });
});

test("an Export of format 7 still imports, and its servers do not show the network", async () => {
  await importFile(format7).expect(200, { integrations: 2 });

  expect(await readExport()).toMatchObject(upgraded(format7));
});

test("an Export of format 8 still imports, and Varanda chooses the sizes of its Services", async () => {
  await importFile(format8).expect(200, { integrations: 2 });

  expect((await readExport()).page).toEqual({
    ...withoutMenu(format8.page),
    blocks: format8.page.blocks.map(withSizes),
  });
});

test("an Export of format 9 still imports, without the menu and with no Open Network", async () => {
  await importFile(format9).expect(200, { integrations: 2 });

  const { page, settings } = await readExport();
  expect(format9.page.header.parts.map(({ kind }: { kind: string }) => kind)).toContain("menu");
  expect(page).toEqual(withoutMenu(format9.page));
  expect(settings).toEqual({ ...format9.settings, openNetworks: [], hidesEditingButton: false });
});

test("the Administrator's own Integrations come back with the Services that use them", async () => {
  await importFile(example).expect(200);
  await send("post", "/integrations", example.integrations[0]?.definition ?? {}).expect(201);
  const [backups] = example.integrations;

  await importFile(example).expect(200);

  // In the same order, and without the one that was only here.
  expect((await readExport()).integrations).toEqual(example.integrations);
  const { body } = await send("get", "/integrations").expect(200);
  expect(body.integrations.slice(-2)).toEqual(
    example.integrations.map((integration) => ({ ...integration, testedVersion: null })),
  );
  const remove = await request(context.app)
    .delete(`/api/integrations/${backups?.id}`)
    .set("Cookie", cookie);
  expect(remove.body).toEqual({ error: "integration-in-use", services: ["Backups"] });
});

test("an installation that nobody changed can be exported and imported", async () => {
  const untouched = await readExport();
  expect(untouched.images).toEqual([]);

  await importFile(example).expect(200);
  await importFile(untouched).expect(200);

  expect(await readExport()).toEqual(untouched);
});

test("no password leaves in an Export, nor survives an Import", async () => {
  await importFile(example).expect(200);
  const before = (await send("get", "/page")).body;
  const after = pageWithPassword("http://192.168.1.10:61208");
  await send("put", "/page", { before, after }).expect(200);
  const figures = async () => (await send("get", `/servers/${nas?.id}/figures`)).body.state;
  expect(await figures()).toBe("online");

  const exported = await readExport();
  expect(JSON.stringify(exported)).not.toContain("secret");
  expect(exported.page).toEqual(example.page);

  // The file could name another address, which would then receive the password.
  await importFile(exported).expect(200);
  expect(await figures()).not.toBe("online");
  expect((await send("get", "/page")).body).toEqual(example.page);
});

test("no key or login of an Integration leaves in an Export, nor survives an Import", async () => {
  await importFile(example).expect(200);
  const [media] = groupsOf(example.page);
  const portainer = media?.services.find(({ name }) => name === "Portainer");
  const after = {
    ...example.page,
    blocks: example.page.blocks.map((block) =>
      block.kind === "group"
        ? {
            ...block,
            services: block.services.map((service) =>
              service.integration
                ? {
                    ...service,
                    integration: mapSecrets(service.integration, ({ kind }) =>
                      kind === "none" ? { kind } : { kind: "typed", text: "secret" },
                    ),
                  }
                : service,
            ),
          }
        : block,
    ),
  };
  await send("put", "/page", { before: example.page, after }).expect(200);
  const failure = async () =>
    (await send("get", `/services/${portainer?.id}/figures`).expect(200)).body.failure;
  expect(await failure()).toBeNull();
  const kinds = JSON.stringify((await send("get", "/page")).body).match(/"stored"/g);
  expect(kinds).toHaveLength(5);

  const exported = await readExport();
  expect(JSON.stringify(exported)).not.toMatch(/secret|"stored"/);
  expect(exported.page).toEqual(example.page);

  await importFile(exported).expect(200);
  expect(await failure()).toBe("missing-key");
  expect((await send("get", "/page")).body).toEqual(example.page);

  // A key written into the file by hand is not taken either.
  await importFile({ ...exported, page: after }).expect(200);
  expect(await failure()).toBe("missing-key");
});

test("a Server without its password says so until it is saved without one", async () => {
  await importFile(example).expect(200);
  const rename = (page: Page, values: object): Page => ({
    ...page,
    blocks: page.blocks.map((block) => (block.kind === "server" ? { ...block, ...values } : block)),
  });
  const renamed = rename(example.page, { name: "Storage" });
  const saved = await send("put", "/page", { before: example.page, after: renamed }).expect(200);
  expect(saved.body).toEqual(renamed);

  const open = rename(renamed, { password: { kind: "none" } });
  await send("put", "/page", { before: renamed, after: open }).expect(200, open);
});

test("a definition from before its header was refused is restored, listed and only then corrected", async () => {
  const key = { kind: "header", name: "X-Real-IP", pattern: "{key}" };
  const [own] = example.integrations;
  const old = { ...own, definition: { ...own?.definition, key } };
  await importFile({ ...example, integrations: [old] }).expect(200);

  const { body } = await send("get", "/integrations").expect(200);
  expect(integrationsSchema.parse(body).integrations).toContainEqual({
    ...old,
    testedVersion: null,
  });
  await send("put", `/integrations/${own?.id}`, old.definition).expect(400, {
    error: "integration-not-accepted",
  });
  await send("put", `/integrations/${own?.id}`, {
    ...old.definition,
    key: { ...key, name: "X-Api-Key" },
  }).expect(200);
});

test("a file with any mistake changes nothing", async () => {
  await importFile(example).expect(200);
  const before = await readExport();
  const [first] = example.images;
  const { appearance, settings } = example;

  const withOwn = (definition: object, values: object = {}) => ({
    ...example,
    integrations: example.integrations.map((integration) => ({
      ...integration,
      definition: { ...integration.definition, ...definition },
      ...values,
    })),
  });

  const refused: [object, string][] = [
    [{ ...example, format: exportFormat + 1, page: "unknown" }, "export-too-new"],
    [{ name: "another program" }, "export-not-accepted"],
    [{ ...example, page: { ...example.page, width: "huge" } }, "export-not-accepted"],
    [{ ...example, images: [first] }, "export-not-accepted"],
    // Only an older file may lack what did not exist yet.
    [{ ...format4, format: exportFormat }, "export-not-accepted"],
    [{ ...example, images: [...example.images, first] }, "export-not-accepted"],
    [{ ...example, integrations: undefined }, "export-not-accepted"],
    [withOwn({}, { id: "portainer" }), "export-not-accepted"],
    [withOwn({ origin: "builtin" }), "export-not-accepted"],
    [withOwn({ key: { kind: "session", login: "pi-hole" } }), "export-not-accepted"],
    [
      { ...example, integrations: [...example.integrations, ...example.integrations] },
      "export-not-accepted",
    ],
    [
      {
        ...example,
        appearance: { ...appearance, choice: { ...appearance.choice, themeId: randomUUID() } },
      },
      "export-not-accepted",
    ],
    [{ ...example, settings: { ...settings, openNetworks: ["0.0.0.0/0"] } }, "network-not-private"],
  ];
  for (const [file, error] of refused) await importFile(file).expect(400, { error });

  expect(await readExport()).toEqual(before);
  expect(context.backups()).toHaveLength(1);
});

test("an Import may be larger than other requests, and copies the database first", async () => {
  const [first, ...others] = example.images;
  const content = Buffer.alloc(9 * 1024 * 1024, "<svg/>").toString("base64");
  await importFile({ ...example, images: [{ ...first, content }, ...others] }).expect(200);

  expect(context.backups()).toHaveLength(1);
});

test("exporting and importing ask for the Editing Password, also on an Open Network", async () => {
  await request(context.app).get("/api/export").expect(401);
  await importFile({
    ...example,
    settings: { ...example.settings, openNetworks: ["127.0.0.0/8"], trustedProxies: [] },
  }).expect(200);

  await request(context.app).get("/api/page").expect(200);
  await request(context.app).get("/api/export").expect(403, { error: "editing-locked" });
  await request(context.app).post("/api/import").send(example).expect(403);
});
