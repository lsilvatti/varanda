import { expect, test } from "vitest";
import {
  defaultHeader,
  hasSecret,
  integrationFailures,
  integrationIntervalChoices,
  integrationReportSchema,
  integrationTestRequestSchema,
  integrationTestSchema,
  mapSecrets,
  maximumResultTextLength,
  type Service,
  type ServiceIntegration,
  serviceSchema,
  settingsSchema,
  usualIntegrationIntervalInSeconds,
  visitorPageSchema,
} from "./index.ts";

const integration: ServiceIntegration = {
  integrationId: "portainer",
  key: { kind: "typed", text: "private-key" },
  credentials: {
    email: { kind: "typed", text: "private@example.test" },
    password: { kind: "typed", text: "private-password" },
  },
  extraFields: { environment: "private-environment" },
  hiddenFigures: ["private-figure"],
  hidesList: true,
};
const service: Service = {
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
  integration,
};
const isAcceptedWith = (values: object) =>
  serviceSchema.safeParse({ ...service, integration: { ...integration, ...values } }).success;

test("a Service can have an Integration, and one without it says so", () => {
  expect(serviceSchema.parse(service)).toEqual(service);

  expect(serviceSchema.parse({ ...service, integration: null }).integration).toBeNull();
  const { integration: _integration, ...unsaid } = service;
  expect(serviceSchema.safeParse(unsaid).success).toBe(false);
});

test("the key has the same states as the password of a Server", () => {
  for (const kind of ["none", "stored", "missing"])
    expect(isAcceptedWith({ key: { kind } })).toBe(true);
  expect(isAcceptedWith({ key: { kind: "typed", text: "secret" } })).toBe(true);
  expect(isAcceptedWith({ key: { kind: "typed", text: "" } })).toBe(false);
  expect(isAcceptedWith({ key: { kind: "typed" } })).toBe(false);
  expect(isAcceptedWith({ key: "secret" })).toBe(false);
});

test("each credential of a login has those states too, and only known ones are accepted", () => {
  for (const kind of ["none", "stored", "missing"])
    expect(isAcceptedWith({ credentials: { password: { kind } } })).toBe(true);
  expect(isAcceptedWith({ credentials: {} })).toBe(true);
  expect(isAcceptedWith({ credentials: undefined })).toBe(false);
  expect(isAcceptedWith({ credentials: { password: "secret" } })).toBe(false);
  expect(isAcceptedWith({ credentials: { password: { kind: "typed", text: "" } } })).toBe(false);
  expect(isAcceptedWith({ credentials: { token: { kind: "none" } } })).toBe(false);
});

test("whoever handles the secrets of an Integration reaches every one of them", () => {
  const names: string[] = [];
  const changed = mapSecrets(integration, (_secret, name) => {
    names.push(name);
    return { kind: "missing" };
  });
  expect(names).toEqual(["key", "email", "password"]);
  expect(changed).toEqual({
    ...integration,
    key: { kind: "missing" },
    credentials: { email: { kind: "missing" }, password: { kind: "missing" } },
  });

  const without = { ...integration, key: { kind: "none" as const }, credentials: {} };
  expect(hasSecret(integration)).toBe(true);
  expect(hasSecret({ ...without, credentials: { password: { kind: "missing" } } })).toBe(true);
  expect(hasSecret({ ...without, credentials: { password: { kind: "none" } } })).toBe(false);
  expect(hasSecret(without)).toBe(false);
});

test.each<[string, object, boolean]>([
  ["one the Administrator made", { integrationId: "3f2b8c1e-5d4a-4f6b-8a7c-1" }, true],
  ["a name with a path", { integrationId: "../portainer" }, false],
  ["no name", { integrationId: "" }, false],
  ["no values", { extraFields: {} }, true],
  ["an empty value", { extraFields: { environment: "" } }, true],
  ["a value that is not text", { extraFields: { environment: 1 } }, false],
  ["a value that is too long", { extraFields: { environment: "a".repeat(201) } }, false],
  ["a value for no possible field", { extraFields: { "a b": "1" } }, false],
  ["too many values", { extraFields: { a: "1", b: "1", c: "1", d: "1" } }, false],
  ["nothing hidden", { hiddenFigures: [] }, true],
  ["the same figure hidden twice", { hiddenFigures: ["a", "a"] }, false],
  ["too many figures hidden", { hiddenFigures: ["a", "b", "c", "d", "e"] }, false],
])("what a Service says about its Integration, with %s", (_, values, expected) => {
  expect(isAcceptedWith(values)).toBe(expected);
});

test("a Visitor learns which Integration a Service has, and nothing private about it", () => {
  const pageWith = (integration: unknown) => ({
    width: "normal",
    header: defaultHeader,
    blocks: [
      {
        kind: "group",
        id: "3f2b8c1e-5d4a-4f6b-8a7c-000000000001",
        name: "Containers",
        columns: 4,
        isCollapsible: false,
        background: null,
        hasNameBackground: true,
        serviceSurface: {},
        services: [{ ...service, size: "medium", integration }],
      },
    ],
  });
  const seenWith = (integration: unknown) => {
    const [block] = visitorPageSchema.parse(pageWith(integration)).blocks;
    return block?.kind === "group" ? block.services[0]?.integration : undefined;
  };

  const seen = seenWith({ ...integration, failure: "wrong-key" });

  expect(seen).toEqual({
    integrationId: "portainer",
    key: { kind: "none" },
    credentials: {},
    extraFields: {},
    hiddenFigures: [],
    hidesList: false,
  });
  expect(JSON.stringify(visitorPageSchema.parse(pageWith(integration)))).not.toContain("private");
  expect(seenWith(null)).toBeNull();
});

test("the Settings say how often Integrations are asked, never more than every 10 seconds", () => {
  const settings = {
    customJavaScript: [],
    checkIntervalInSeconds: 60,
    searchEngine: "google",
    opensInNewTab: false,
    temperatureUnit: "celsius",
    sizeUnit: "automatic",
    statusShownAs: "text",
    openNetworks: [],
    trustedProxies: [],
  };
  const isIntervalAccepted = (integrationIntervalInSeconds: unknown) =>
    settingsSchema.safeParse({ ...settings, integrationIntervalInSeconds }).success;

  expect(usualIntegrationIntervalInSeconds).toBe(30);
  expect(integrationIntervalChoices).toEqual([10, 30, 60, 300]);
  for (const choice of [...integrationIntervalChoices, 45, 3600])
    expect(isIntervalAccepted(choice)).toBe(true);
  for (const wrong of [9, 0, -30, 10.5, "30", null, undefined, 3601])
    expect(isIntervalAccepted(wrong)).toBe(false);
});

const figure = { id: "running", description: "Running", unit: "number", value: 3 };
const row = { title: "ubuntu.iso", detail: "8 MB/s", progressPercent: 74 };
const report = { figures: [figure], list: { rows: [row], remainingCount: 4 }, failure: null };
const isReportAccepted = (values: object) =>
  integrationReportSchema.safeParse({ ...report, ...values }).success;

test("a report has figures and a list, or dashes and the reason", () => {
  expect(integrationReportSchema.parse(report)).toEqual(report);
  for (const failure of [...integrationFailures, null])
    expect(isReportAccepted({ figures: [{ ...figure, value: null }], list: null, failure })).toBe(
      true,
    );
  expect(isReportAccepted({ failure: "unknown" })).toBe(false);
});

test("the value of a figure is text only when its unit is", () => {
  const isValueAccepted = (unit: string, value: unknown) =>
    isReportAccepted({ figures: [{ ...figure, unit, value }] });
  expect(isValueAccepted("text", "Idle")).toBe(true);
  expect(isValueAccepted("text", 3)).toBe(false);
  expect(isValueAccepted("bytes", "3")).toBe(false);
  expect(isValueAccepted("bytes", Number.NaN)).toBe(false);
  expect(isValueAccepted("text", "a".repeat(maximumResultTextLength))).toBe(true);
  expect(isValueAccepted("text", "a".repeat(maximumResultTextLength + 1))).toBe(false);
});

test("a list has up to five rows, each with a title and a progress that can be drawn", () => {
  const isListAccepted = (list: object) =>
    isReportAccepted({ list: { rows: [row], remainingCount: 0, ...list } });
  expect(isListAccepted({ rows: [] })).toBe(true);
  expect(isListAccepted({ rows: Array(5).fill(row) })).toBe(true);
  expect(isListAccepted({ rows: Array(6).fill(row) })).toBe(false);
  expect(isListAccepted({ remainingCount: -1 })).toBe(false);
  expect(isListAccepted({ rows: [{ ...row, detail: null, progressPercent: null }] })).toBe(true);
  expect(isListAccepted({ rows: [{ ...row, title: "" }] })).toBe(false);
  expect(isListAccepted({ rows: [{ ...row, title: null }] })).toBe(false);
  expect(isListAccepted({ rows: [{ ...row, progressPercent: 101 }] })).toBe(false);
  expect(isListAccepted({ rows: [{ ...row, progressPercent: -1 }] })).toBe(false);
});

test("a test needs only what it takes to ask, and an Integration", () => {
  expect(integrationTestRequestSchema.parse(service)).toEqual({
    id: service.id,
    url: service.url,
    checkAddress: null,
    acceptsInvalidCertificate: false,
    integration: {
      integrationId: "portainer",
      key: integration.key,
      credentials: integration.credentials,
      extraFields: integration.extraFields,
    },
  });
  expect(integrationTestRequestSchema.safeParse({ ...service, integration: null }).success).toBe(
    false,
  );
});

test("a test answers with every value, or with the reason it failed", () => {
  const isAccepted = (value: object) => integrationTestSchema.safeParse(value).success;
  const { figures, list } = report;
  expect(isAccepted({ isSuccessful: true, figures, list })).toBe(true);
  expect(isAccepted({ isSuccessful: true, figures, list: null })).toBe(true);
  expect(isAccepted({ isSuccessful: true, figures: [{ ...figure, value: null }], list })).toBe(
    false,
  );
  for (const reason of integrationFailures)
    expect(isAccepted({ isSuccessful: false, reason })).toBe(true);
  expect(isAccepted({ isSuccessful: false })).toBe(false);
});
