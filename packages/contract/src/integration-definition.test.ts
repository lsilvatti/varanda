import { expect, test } from "vitest";
import {
  type IntegrationDefinition,
  integrationDefinitionSchema,
  integrationFormat,
  integrationSchema,
  integrationUnits,
  isSafeRoute,
  maximumExpressionLength,
  parseCustomIntegration,
  sessionLogins,
  storedIntegrationSchema,
  textIn,
} from "./index.ts";

const figure = {
  id: "running",
  description: { en: "Running", pt: "Em execução" },
  expression: "length(containers[?State == 'running'])",
  unit: "number",
} as const;
const definition: IntegrationDefinition = {
  integrationFormat: 1,
  name: "Portainer",
  origin: "created",
  key: { kind: "header", name: "X-API-Key", pattern: "{key}" },
  extraFields: [
    { name: "environment", label: "Environment", help: { en: "Its number" }, default: "1" },
  ],
  routes: [
    { name: "containers", path: "/api/endpoints/{environment}/docker/containers/json?all=true" },
  ],
  figures: [figure],
  list: {
    rows: "containers",
    title: "Names[0]",
    detail: "Status",
    progress: "Progress",
    progressScale: "fraction",
  },
};

const isAccepted = (value: unknown) => integrationDefinitionSchema.safeParse(value).success;
const isAcceptedWith = (values: object) => isAccepted({ ...definition, ...values });
const isRouteAccepted = (path: string) =>
  isAcceptedWith({ routes: [{ name: "containers", path }] });
const isHeaderAccepted = (name: string, pattern = "{key}") =>
  isAcceptedWith({ key: { kind: "header", name, pattern } });
const times = <Item>(count: number, create: (index: number) => Item) =>
  Array.from({ length: count }, (_, index) => create(index));

test("accepts a definition with everything in it, and returns it as it was", () => {
  expect(integrationFormat).toBe(1);
  expect(integrationDefinitionSchema.parse(definition)).toEqual(definition);
});

test("the list, and what is optional in it and in an extra field, can be left out", () => {
  const { list: _list, ...withoutList } = definition;
  expect(isAccepted(withoutList)).toBe(true);
  expect(isAcceptedWith({ list: { rows: "containers", title: "Id" } })).toBe(true);
  expect(isAcceptedWith({ extraFields: [{ name: "environment", label: "Environment" }] })).toBe(
    true,
  );
});

test.each(["integrationFormat", "name", "origin", "key", "extraFields", "routes", "figures"])(
  "refuses a definition without its %s",
  (property) => {
    expect(isAcceptedWith({ [property]: undefined })).toBe(false);
  },
);

test.each<[string, object]>([
  ["the definition", { script: "alert(1)" }],
  ["the key", { key: { kind: "none", value: "secret" } }],
  ["a header", { key: { ...definition.key, value: "secret" } }],
  ["an extra field", { extraFields: [{ ...definition.extraFields[0], value: "1" }] }],
  ["a route", { routes: [{ ...definition.routes[0], method: "POST" }] }],
  ["a figure", { figures: [{ ...figure, link: "https://example.com" }] }],
  ["the list", { list: { ...definition.list, image: "Icon" } }],
  ["a text", { figures: [{ ...figure, description: { en: "Running", html: "<b>" } }] }],
])("refuses an unknown property in %s", (_, values) => {
  expect(isAcceptedWith(values)).toBe(false);
});

test.each<[string, object]>([
  ["another format", { integrationFormat: 2 }],
  ["an unknown origin", { origin: "verified" }],
  ["an empty name", { name: " " }],
  ["no route", { routes: [] }],
  ["neither a figure nor a list", { figures: [], list: undefined }],
])("refuses %s", (_, values) => {
  expect(isAcceptedWith(values)).toBe(false);
});

test("a list is enough, without any figure", () => {
  expect(isAcceptedWith({ figures: [] })).toBe(true);
});

test.each<[string, number, (count: number) => object]>([
  [
    "extra fields",
    3,
    (count) => ({
      extraFields: times(count, (index) => ({ name: `field${index}`, label: "Field" })),
      routes: [{ name: "containers", path: "/api" }],
    }),
  ],
  [
    "routes",
    5,
    (count) => ({ routes: times(count, (index) => ({ name: `route${index}`, path: "/api" })) }),
  ],
  [
    "figures",
    4,
    (count) => ({ figures: times(count, (index) => ({ ...figure, id: `figure-${index}` })) }),
  ],
])("limits the %s to %i", (_, maximum, valuesWith) => {
  expect(isAcceptedWith(valuesWith(maximum))).toBe(true);
  expect(isAcceptedWith(valuesWith(maximum + 1))).toBe(false);
});

test("refuses two extra fields, routes or figures with the same name", () => {
  const [field] = definition.extraFields;
  const [route] = definition.routes;
  expect(isAcceptedWith({ extraFields: [field, field] })).toBe(false);
  expect(isAcceptedWith({ routes: [route, route] })).toBe(false);
  expect(isAcceptedWith({ figures: [figure, figure] })).toBe(false);
});

test.each(["X-API-Key", "Authorization", "X-Plex-Token", "Proxied", "X-Forward", "X-Real"])(
  "a key can go in the header %s",
  (name) => {
    expect(isHeaderAccepted(name)).toBe(true);
  },
);

test.each([
  "Host",
  "Cookie",
  "Content-Length",
  "Transfer-Encoding",
  "Connection",
  "Origin",
  "Referer",
  "TE",
  "Upgrade",
  "Proxy-Authorization",
  "Proxy-Connection",
  "X-Forwarded-For",
  "X-Forwarded-Host",
  "X-Forwarded",
  "Forwarded",
  "X-Real-IP",
  "X-Client-IP",
  "True-Client-IP",
  "CF-Connecting-IP",
  "X-HTTP-Method",
  "X-HTTP-Method-Override",
  "X-Method-Override",
  "X-Original-URL",
  "X-Rewrite-URL",
])("a key never goes in the header %s, however it is written", (name) => {
  expect(isHeaderAccepted(name)).toBe(false);
  expect(isHeaderAccepted(name.toLowerCase())).toBe(false);
  expect(isHeaderAccepted(name.toUpperCase())).toBe(false);
});

test("one saved before a header was refused still loads, and one refused from the start does not", () => {
  const isStoredWith = (name: string) => {
    const id = "0b0f7a52-6f0e-4d0c-9d3e-0a4a3f7b1c11";
    const stored = { ...definition, key: { kind: "header", name, pattern: "{key}" } };
    const inList = { id, testedVersion: null, definition: stored };
    return [
      storedIntegrationSchema.safeParse({ id, definition: stored }).success,
      integrationSchema.safeParse(inList).success,
    ];
  };
  expect(isStoredWith("X-Real-IP")).toEqual([true, true]);
  expect(isStoredWith("X-Forwarded-For")).toEqual([false, false]);
});

test.each(["", "Host ", " Host", "Host:", "X-Key\r\nHost", "X Key", "X-Kéy", "X".repeat(101)])(
  "refuses what is not the name of a header: %j",
  (name) => {
    expect(isHeaderAccepted(name)).toBe(false);
  },
);

test.each([
  ["Bearer {key}", true],
  ["{key}", true],
  ['MediaBrowser Token="{key}"', true],
  ["Bearer", false],
  ["", false],
  ["{key}{key}", false],
  ["{key} {environment}", false],
  ["{key}}", false],
  ["Bearer {key}\r\nHost: example.com", false],
  ["Bearer\u0000{key}", false],
  ["Chave é {key}", false],
  [`${"a".repeat(200)}{key}`, false],
])("the pattern of a header has the key once and nothing hidden: %j", (pattern, expected) => {
  expect(isHeaderAccepted("Authorization", pattern)).toBe(expected);
});

test.each([
  ["apikey", true],
  ["X-Plex-Token", true],
  ["api_key", true],
  ["", false],
  ["key&admin", false],
  ["key=1", false],
  ["key#", false],
  ["a key", false],
  ["key%26", false],
])("a key can go in a query parameter with a plain name: %j", (name, expected) => {
  expect(isAcceptedWith({ key: { kind: "query", name } })).toBe(expected);
});

test("a key may not be needed", () => {
  expect(isAcceptedWith({ key: { kind: "none" } })).toBe(true);
});

test("only a ready-made definition can name a login with a session", () => {
  const key = { kind: "session", login: "pi-hole" };
  expect(isAcceptedWith({ origin: "builtin", key })).toBe(true);
  expect(isAcceptedWith({ origin: "builtin", key: { kind: "session" } })).toBe(false);
  expect(isAcceptedWith({ origin: "created", key })).toBe(false);
  expect(isAcceptedWith({ origin: "imported", key })).toBe(false);
});

test("a login with a session is one that Varanda has code for, and says what it asks for", () => {
  expect(sessionLogins).toEqual({
    "pi-hole": ["password"],
    "nginx-proxy-manager": ["email", "password"],
  });
  for (const login of Object.keys(sessionLogins))
    expect(isAcceptedWith({ origin: "builtin", key: { kind: "session", login } })).toBe(true);
  for (const login of ["other", "constructor", ""])
    expect(isAcceptedWith({ origin: "builtin", key: { kind: "session", login } })).toBe(false);
});

test("what comes from outside cannot call itself ready-made", () => {
  const refused = { refusal: "integration-not-accepted" };
  const key = { kind: "session", login: "pi-hole" };
  expect(parseCustomIntegration({ ...definition, origin: "builtin" })).toEqual(refused);
  expect(parseCustomIntegration({ ...definition, origin: "builtin", key })).toEqual(refused);
  expect(parseCustomIntegration({ ...definition, origin: "imported", key })).toEqual(refused);
  expect(parseCustomIntegration({ ...definition, origin: "imported" })).toEqual({
    content: { ...definition, origin: "imported" },
  });
});

test("tells a definition from a later version from one that is wrong", () => {
  expect(parseCustomIntegration({ ...definition, integrationFormat: 2, actions: [] })).toEqual({
    refusal: "integration-too-new",
  });
  for (const wrong of [null, "text", [], {}, { ...definition, integrationFormat: 0 }])
    expect(parseCustomIntegration(wrong)).toEqual({ refusal: "integration-not-accepted" });
});

test.each([
  "/",
  "/api/v3/queue",
  "/api/v2/torrents/info?filter=downloading&sort=progress",
  "/api/endpoints/{environment}/docker",
  "/api/items?environment={environment}",
  "/api/items?filter[status]=done&fields=a,b",
  "/System/Info/Public.json",
  "/api/a%20b?status=%7B%22a%22%3A1%7D",
])("a route can be %s", (path) => {
  expect(isRouteAccepted(path)).toBe(true);
});

test.each([
  ["nothing", ""],
  ["no slash at the start", "api/v3/queue"],
  ["a full address", "https://example.com/api"],
  ["a full address after a slash", "/https://example.com/api"],
  ["another scheme", "javascript:alert(1)"],
  ["another host", "//example.com/api"],
  ["two slashes further on", "/api//queue"],
  ["the folder above", "/api/../admin"],
  ["the folder above at the end", "/api/.."],
  ["two dots inside a name", "/api/a..b"],
  ["two dots in the query", "/api?path=../secret"],
  ["the same folder", "/api/./queue"],
  ["the same folder at the end", "/api/."],
  ["a backslash", "/api\\queue"],
  ["another host with a backslash", "/\\example.com"],
  ["encoded dots", "/api/%2e%2e/admin"],
  ["encoded dots in capitals", "/api/%2E%2E/admin"],
  ["one encoded dot", "/api/.%2e/admin"],
  ["an encoded slash", "/api%2Fqueue"],
  ["an encoded backslash", "/api%5cqueue"],
  ["dots encoded twice", "/api/%252e%252e/admin"],
  ["an unfinished code", "/api/%2"],
  ["a code that an extra field would finish", "/api/%2{environment}"],
  ["a fragment", "/api#queue"],
  ["a space", "/api/a b"],
  ["a tab, which addresses leave out", "/\t/example.com"],
  ["a tab between dots", "/api/.\t./admin"],
  ["a new line", "/api\r\nHost: example.com"],
  ["a letter that is not plain", "/api/ação"],
  ["a full width dot", "/api/\uff0e\uff0e/admin"],
  ["an extra field nobody asks for", "/api/{other}"],
  ["the key", "/api?apikey={key}"],
  ["an open brace", "/api/{environment"],
  ["a closed brace", "/api/environment}"],
  ["an empty field", "/api/{}"],
  ["a field inside another", "/api/{{environment}}"],
  ["too much text", `/${"a".repeat(500)}`],
])("refuses a route with %s", (_, path) => {
  expect(isRouteAccepted(path)).toBe(false);
});

test("a route is checked again once its extra fields are filled in", () => {
  expect(isSafeRoute("/api/endpoints/2/docker")).toBe(true);
  expect(isSafeRoute("/api/endpoints/../docker")).toBe(false);
  expect(isSafeRoute("/api/endpoints//docker")).toBe(false);
  expect(isSafeRoute("/api/endpoints/{environment}/docker")).toBe(false);
});

test.each(["", "1st", "a-b", "a b", "a.b", "key", "constructor", "__proto__", "a".repeat(41)])(
  "refuses %j as the name of an extra field",
  (name) => {
    const values = { routes: [{ name: "containers", path: "/api" }] };
    expect(isAcceptedWith({ ...values, extraFields: [{ name, label: "Field" }] })).toBe(false);
  },
);

test.each(["", "1st", "a-b", "a b", "constructor", "__proto__", "a".repeat(41)])(
  "refuses %j as the name of a route, because expressions use it",
  (name) => {
    expect(isAcceptedWith({ routes: [{ name, path: "/api" }] })).toBe(false);
  },
);

test.each(["", "a b", "<b>", "a".repeat(65)])("refuses %j to identify a figure", (id) => {
  expect(isAcceptedWith({ figures: [{ ...figure, id }] })).toBe(false);
});

test("the units are a closed list", () => {
  expect(integrationUnits).toEqual([
    "number",
    "percentage",
    "fraction",
    "bytes",
    "bytes-per-second",
    "duration",
    "text",
  ]);
  for (const unit of integrationUnits)
    expect(isAcceptedWith({ figures: [{ ...figure, unit }] })).toBe(true);
  expect(isAcceptedWith({ figures: [{ ...figure, unit: "html" }] })).toBe(false);
});

test("every expression has a limit, and none is empty", () => {
  const longest = "a".repeat(maximumExpressionLength);
  for (const [expression, expected] of [
    [longest, true],
    [`${longest}a`, false],
    [" ", false],
  ] as const) {
    expect(isAcceptedWith({ figures: [{ ...figure, expression }] })).toBe(expected);
    for (const property of ["rows", "title", "detail", "progress"])
      expect(isAcceptedWith({ list: { ...definition.list, [property]: expression } })).toBe(
        expected,
      );
  }
});

test("a list needs its rows and their title, and progress goes with its scale", () => {
  const needed = { rows: "containers", title: "Id" };
  expect(isAcceptedWith({ list: { rows: "containers" } })).toBe(false);
  expect(isAcceptedWith({ list: { title: "Id" } })).toBe(false);
  expect(isAcceptedWith({ list: { ...needed, progress: "a" } })).toBe(false);
  expect(isAcceptedWith({ list: { ...needed, progressScale: "fraction" } })).toBe(false);
  for (const [progressScale, expected] of [
    ["fraction", true],
    ["percentage", true],
    ["thousandths", false],
  ])
    expect(isAcceptedWith({ list: { ...needed, progress: "a", progressScale } })).toBe(expected);
});

test.each<[string, unknown, boolean]>([
  ["plain", "Running", true],
  ["in both languages", { en: "Running", pt: "Em execução" }, true],
  ["in one language", { pt: "Em execução" }, true],
  ["empty", "", false],
  ["in no language", {}, false],
  ["empty in one language", { en: "Running", pt: " " }, false],
  ["too long", "a".repeat(101), false],
])("a text can be %s", (_, description, expected) => {
  expect(isAcceptedWith({ figures: [{ ...figure, description }] })).toBe(expected);
});

test("a text falls back to English, and then to the first one there is", () => {
  expect(textIn("Running", "pt")).toBe("Running");
  expect(textIn({ en: "Running", pt: "Em execução" }, "pt")).toBe("Em execução");
  expect(textIn({ en: "Running" }, "pt")).toBe("Running");
  expect(textIn({ pt: "Em execução" }, "en")).toBe("Em execução");
});
