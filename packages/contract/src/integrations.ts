import { z } from "zod";
import { areUnique, nameSchema, secretSchema } from "./basics.ts";
import type { Language } from "./index.ts";

/** Raise it whenever a definition changes. An older Varanda refuses it instead of guessing. */
export const integrationFormat = 1;

// Limits against abuse, not targets.
export const maximumExtraFields = 3;
export const maximumRoutes = 5;
export const maximumIntegrationFigures = 4;
export const maximumListRows = 5;
export const maximumExpressionLength = 1000;
/** What an API answers is cut to this, so that it cannot break a Banner. */
export const maximumResultTextLength = 200;

/** Plain text, or one for each language. Ready-made definitions have them all. */
const localizedTextSchema = (maximumLength: number) => {
  const textSchema = z.string().trim().min(1).max(maximumLength);
  const languages = { en: textSchema.optional(), pt: textSchema.optional() } satisfies Record<
    Language,
    unknown
  >;
  return z.union([
    textSchema,
    z.strictObject(languages).refine((texts) => Object.values(texts).some(Boolean)),
  ]);
};

const labelSchema = localizedTextSchema(100);

export type LocalizedText = z.infer<typeof labelSchema>;

/** Falls back to English, and then to the first one there is. */
export function textIn(text: LocalizedText, language: Language): string {
  if (typeof text === "string") return text;
  return text[language] ?? text.en ?? Object.values(text).find(Boolean) ?? "";
}

/**
 * Usable in an expression without quotes. The names every object already has, such as "constructor",
 * are refused, because looking one up would find something nobody wrote.
 */
const identifierSchema = z
  .string()
  .max(40)
  .regex(/^[a-z][a-z0-9_]*$/i)
  .refine((name) => !(name in {}));

/** "{key}" stands for the key itself, and only in the pattern of a header. */
const extraFieldNameSchema = identifierSchema.refine((name) => name !== "key");

/** Those that would disguise a request, or change where it goes and how it is read. */
const refusedHeaders =
  /^(?:host|cookie|content-length|transfer-encoding|connection|origin|referer|te|upgrade|proxy-.*|x-forwarded-.*)$/i;

/**
 * More of the same: whose request it is, its method and its path. They were refused only later, so
 * one saved before still loads. Refusing it there would hide every Integration, or refuse a whole
 * Export, because of a single one.
 */
const laterRefusedHeaders =
  /^(?:forwarded|x-forwarded|(?:x-real|x-client|true-client|cf-connecting)-ip|x-http-method|x(?:-http)?-method-override|x-(?:original|rewrite)-url)$/i;

const storedHeaderKeySchema = z.strictObject({
  kind: z.literal("header"),
  name: z
    .string()
    .max(100)
    .regex(/^[a-z0-9!#$%&'*+.^_`|~-]+$/i)
    .refine((name) => !refusedHeaders.test(name)),
  /** What is sent, with the key once, such as "Bearer {key}". */
  pattern: z
    .string()
    .max(200)
    .regex(/^[\x20-\x7e]*$/)
    .refine((pattern) => /^[^{}]*\{key\}[^{}]*$/.test(pattern)),
});

const headerKeySchema = storedHeaderKeySchema.extend({
  name: storedHeaderKeySchema.shape.name.refine((name) => !laterRefusedHeaders.test(name)),
});

const otherKeySchemas = [
  z.strictObject({
    kind: z.literal("query"),
    name: z
      .string()
      .max(100)
      .regex(/^[a-z0-9._~-]+$/i),
  }),
  z.strictObject({ kind: z.literal("none") }),
] as const;
const customKeySchemas = [headerKeySchema, ...otherKeySchemas] as const;
const storedKeySchema = z.discriminatedUnion("kind", [storedHeaderKeySchema, ...otherKeySchemas]);

/** Everything that a login with a session can ask for. */
export const credentialNames = ["email", "password"] as const;
const credentialNameSchema = z.enum(credentialNames);
const sessionLoginSchema = z.enum(["pi-hole", "nginx-proxy-manager"]);

export type CredentialName = z.infer<typeof credentialNameSchema>;
export type SessionLogin = z.infer<typeof sessionLoginSchema>;

/** What each login asks the Administrator for, in this order. All of it is needed. */
export const sessionLogins: Record<SessionLogin, readonly CredentialName[]> = {
  "pi-hole": ["password"],
  "nginx-proxy-manager": ["email", "password"],
};

/** Names code of Varanda that exchanges a login for a token, so only Varanda's own can use it. */
const sessionKeySchema = z.strictObject({
  kind: z.literal("session"),
  login: sessionLoginSchema,
});

const extraFieldSchema = z.strictObject({
  /** A route has "{name}" where the value goes. */
  name: extraFieldNameSchema,
  label: labelSchema,
  help: localizedTextSchema(500).optional(),
  default: z.string().trim().max(200).optional(),
});

/**
 * Whether what is asked is exactly what is read here, below the address of the Service. Beyond the
 * obvious, a browser and a server read "%2e%2e" as "..", a backslash as a slash, and leave out a tab,
 * so none is accepted, not even in the query. Check it again once the extra fields are filled in.
 */
export const isSafeRoute = (path: string) =>
  /^\/(?:[a-z0-9\-._~!$&'()*+,;=:@/?[\]]|%[0-9a-f]{2})*$/i.test(path) &&
  !/\/\/|\.\.|\/\.(?:[/?]|$)|%(?:2e|2f|5c|25)/i.test(path);

const placeholders = /\{([^{}]*)\}/g;

/** The names of the extra fields that a route has "{name}" for. */
export const fieldsInRoute = (path: string): string[] =>
  [...path.matchAll(placeholders)].map(([, name = ""]) => name);

const routeSchema = z.strictObject({
  /** Expressions find the answer by it. */
  name: identifierSchema,
  /** Always asked with GET, and always answered in JSON. */
  path: z
    .string()
    .max(500)
    // Not a digit, which could finish an encoded character such as "%2{field}".
    .refine((path) => isSafeRoute(path.replace(placeholders, "x"))),
});

/** JMESPath. Whether it can be read is only known by whoever evaluates it. */
const expressionSchema = z.string().trim().min(1).max(maximumExpressionLength);

const numericUnits = [
  "number",
  /** From 0 to 100. */
  "percentage",
  /** From 0 to 1. */
  "fraction",
  "bytes",
  "bytes-per-second",
  /** In seconds. */
  "duration",
] as const;
export const integrationUnits = [...numericUnits, "text"] as const;

/** Stays the same when the figure is moved or described differently, so that hiding it lasts. */
const figureIdSchema = z
  .string()
  .max(64)
  .regex(/^[a-z0-9][a-z0-9_-]*$/i);

const figureSchema = z.strictObject({
  id: figureIdSchema,
  description: labelSchema,
  expression: expressionSchema,
  unit: z.enum(integrationUnits),
});

const listSchema = z
  .strictObject({
    rows: expressionSchema,
    /** These three are read in each row. */
    title: expressionSchema,
    detail: expressionSchema.optional(),
    progress: expressionSchema.optional(),
    /** Whether a finished one is 1 or 100. It cannot be told from the values. */
    progressScale: z.enum(["fraction", "percentage"]).optional(),
  })
  .refine(
    ({ progress, progressScale }) => (progress === undefined) === (progressScale === undefined),
  );

const definitionFields = {
  integrationFormat: z.literal(integrationFormat),
  name: nameSchema,
  extraFields: z
    .array(extraFieldSchema)
    .max(maximumExtraFields)
    .refine((fields) => areUnique(fields.map(({ name }) => name))),
  routes: z
    .array(routeSchema)
    .min(1)
    .max(maximumRoutes)
    .refine((routes) => areUnique(routes.map(({ name }) => name))),
  figures: z
    .array(figureSchema)
    .max(maximumIntegrationFigures)
    .refine((figures) => areUnique(figures.map(({ id }) => id))),
  list: listSchema.optional(),
};

type DefinitionParts = {
  extraFields: { name: string }[];
  routes: { path: string }[];
  figures: unknown[];
  list?: unknown;
};

const asksForItsOwnFields = ({
  extraFields,
  routes,
}: Pick<DefinitionParts, "extraFields" | "routes">) =>
  routes.every(({ path }) =>
    fieldsInRoute(path).every((name) => extraFields.some((field) => field.name === name)),
  );

/** What no part can tell by itself: that it shows something, and asks only for its own fields. */
const isConsistent = (definition: DefinitionParts) =>
  (definition.figures.length > 0 || definition.list !== undefined) &&
  asksForItsOwnFields(definition);

const builtInIntegrationSchema = z
  .strictObject({
    ...definitionFields,
    origin: z.literal("builtin"),
    key: z.discriminatedUnion("kind", [...customKeySchemas, sessionKeySchema]),
  })
  .refine(isConsistent);

const customFields = { ...definitionFields, origin: z.enum(["created", "imported"]) };

const customIntegrationSchema = z
  .strictObject({ ...customFields, key: z.discriminatedUnion("kind", customKeySchemas) })
  .refine(isConsistent);

/** Only to read what is already saved. Whatever is new follows `customIntegrationSchema`. */
const storedCustomIntegrationSchema = z
  .strictObject({ ...customFields, key: storedKeySchema })
  .refine(isConsistent);

/**
 * How to read figures from one kind of Service. It is data that may come from a stranger, so
 * whatever is not known is refused. See ADR 0009.
 */
export const integrationDefinitionSchema = z.discriminatedUnion("origin", [
  builtInIntegrationSchema,
  customIntegrationSchema,
]);

/** Room for the longest definition there can be, with every character escaped. */
export const maximumIntegrationFileBytes = 128 * 1024;

/**
 * One definition by itself, to share it. Where it came from is left to whoever receives it, and a
 * login with a session, which only a ready-made one can name, is refused. What a Service adds, such
 * as its address, key and values of extra fields, is no part of a definition.
 */
export const integrationFileSchema = z
  .strictObject({ ...definitionFields, key: z.discriminatedUnion("kind", customKeySchemas) })
  .refine(isConsistent);

/** Of a ready-made one, such as "qbittorrent", or the UUID of one of the Administrator's own. */
const integrationIdSchema = z
  .string()
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Groups ready-made Integrations in the Block catalog. The Administrator's own appear together. */
export const integrationCategories = ["media", "downloads", "network"] as const;
const integrationCategorySchema = z.enum(integrationCategories);

export const integrationSchema = z.object({
  id: integrationIdSchema,
  /** The version of the program it was tried with. Null for the Administrator's own. */
  testedVersion: z.string().nullable(),
  /** Only for ready-made Integrations; omitted for the Administrator's own. */
  category: integrationCategorySchema.optional(),
  definition: z.discriminatedUnion("origin", [
    builtInIntegrationSchema,
    storedCustomIntegrationSchema,
  ]),
});

/**
 * All there are to choose from, the ready-made ones first. The definitions are whole, so that their
 * routes can be read first.
 */
export const integrationsSchema = z.object({ integrations: z.array(integrationSchema) });

/** One of the Administrator's own, as it is stored and exported. */
export const storedIntegrationSchema = z.object({
  // Never the name of a ready-made one, which it would then stand for.
  id: z.uuid().lowercase(),
  definition: storedCustomIntegrationSchema,
});

/** The name is the one wanted. A number is added when another Integration has it. */
export const integrationCopyRequestSchema = z.object({ name: nameSchema.optional() });

/**
 * For every definition that does not come with Varanda. Being ready-made is what allows a login
 * with a session, so none can say that of itself.
 */
export function parseCustomIntegration(
  definition: unknown,
):
  | { content: CustomIntegration }
  | { refusal: "integration-too-new" | "integration-not-accepted" } {
  const { data } = z.object({ integrationFormat: z.int() }).safeParse(definition);
  if (data && data.integrationFormat > integrationFormat) return { refusal: "integration-too-new" };
  const parsed = customIntegrationSchema.safeParse(definition);
  return parsed.success ? { content: parsed.data } : { refusal: "integration-not-accepted" };
}

/** Tells a file from a later version of Varanda from one that is not an Integration at all. */
export function parseIntegrationFile(
  file: unknown,
):
  | { content: IntegrationFile }
  | { refusal: "integration-file-too-new" | "integration-file-not-accepted" } {
  const { data } = z.object({ integrationFormat: z.int() }).safeParse(file);
  if (data && data.integrationFormat > integrationFormat) {
    return { refusal: "integration-file-too-new" };
  }
  const parsed = integrationFileSchema.safeParse(file);
  return parsed.success ? { content: parsed.data } : { refusal: "integration-file-not-accepted" };
}

/**
 * The parts of a definition that a test needs. It may still show nothing, because the answers are
 * where the figures are chosen from. The rest of it does not matter here, such as a name still to
 * be written, but what decides where a key goes follows the same rules as always.
 */
export const integrationDraftSchema = z
  .object({
    key: z.discriminatedUnion("kind", customKeySchemas),
    extraFields: definitionFields.extraFields,
    routes: definitionFields.routes,
    figures: definitionFields.figures,
    list: definitionFields.list,
  })
  .refine(asksForItsOwnFields);

export const extraFieldValuesSchema = z
  .record(extraFieldNameSchema, z.string().trim().max(200))
  .refine((values) => Object.keys(values).length <= maximumExtraFields);

/** What each route answered, by its name and still as text, because reading JSON takes time. */
const answersSchema = z
  .record(identifierSchema, z.string())
  .refine((answers) => Object.keys(answers).length <= maximumRoutes);

/** Answers pasted by hand, and what to read from them. Nothing is asked. */
export const integrationExampleTestRequestSchema = z.object({
  answers: answersSchema,
  figures: definitionFields.figures,
  list: definitionFields.list,
});

/** What a Service adds to the definition, which has no address, key or value of its own. */
export const serviceIntegrationSchema = z.object({
  integrationId: integrationIdSchema,
  /** Only for an Integration that asks for one. A login with a session has credentials instead. */
  key: secretSchema,
  credentials: z.partialRecord(credentialNameSchema, secretSchema),
  extraFields: extraFieldValuesSchema,
  hiddenFigures: z.array(figureIdSchema).max(maximumIntegrationFigures).refine(areUnique),
  hidesList: z.boolean(),
});

type Secret = z.infer<typeof secretSchema>;

/** Goes through the key and every credential, so that no place that handles them forgets one. */
export function mapSecrets(
  integration: ServiceIntegration,
  change: (secret: Secret, name: "key" | CredentialName) => Secret,
): ServiceIntegration {
  const key = change(integration.key, "key");
  const credentials: ServiceIntegration["credentials"] = {};
  for (const name of credentialNames) {
    const secret = integration.credentials[name];
    if (secret) credentials[name] = change(secret, name);
  }
  return { ...integration, key, credentials };
}

/** Also when it is missing. */
export const hasSecret = ({
  key,
  credentials,
}: Pick<ServiceIntegration, "key" | "credentials">): boolean =>
  [key, ...Object.values(credentials)].some(({ kind }) => kind !== "none");

const nothingPrivate: {
  key: { kind: "none" };
  credentials: Record<string, never>;
  extraFields: Record<string, never>;
  hiddenFigures: [];
  hidesList: false;
} = {
  key: { kind: "none" },
  credentials: {},
  extraFields: {},
  hiddenFigures: [],
  hidesList: false,
};

/** Which one it is tells the browser that there is something to ask for. The rest is left out. */
export const visitorIntegrationSchema = serviceIntegrationSchema
  .pick({ integrationId: true })
  .transform(({ integrationId }) => ({ integrationId, ...nothingPrivate }));

/** Below the least, a homelab would be asked all the time. */
export const minimumIntegrationIntervalInSeconds = 10;
export const usualIntegrationIntervalInSeconds = 30;
/** Those the Settings offer. */
export const integrationIntervalChoices = [10, 30, 60, 300] as const;

/** Why there are no figures, for the Administrator alone. */
export const integrationFailures = [
  "missing-key",
  "wrong-key",
  /** One without a default that nobody filled in. */
  "missing-extra-field",
  /** Filled in, it would lead out of the route, such as with "../". */
  "wrong-extra-field",
  /** It did not answer in time, failed on its side, or redirected, which is never followed. */
  "unreachable",
  /** It answered that there is nothing it can give there, such as with a 404. */
  "route-refused",
  /** It cannot answer right now, as a 408 or 429 says. Nothing is set wrongly. */
  "busy",
  "invalid-certificate",
  /** Often the login page of a proxy. */
  "not-json",
  "answer-too-large",
  /** A value is missing or has the wrong type. It is never shown as zero. */
  "answer-changed",
  /** An expression that is not JMESPath, or uses a function wrongly. */
  "invalid-expression",
  /** It took too long, or more memory than it may. */
  "expression-timeout",
] as const;

const failureSchema = z.enum(integrationFailures);
const resultTextSchema = z.string().max(maximumResultTextLength);

const numericResultSchema = z.object({
  id: figureIdSchema,
  description: labelSchema,
  unit: z.enum(numericUnits),
  value: z.number(),
});
const textResultSchema = numericResultSchema.extend({
  unit: z.literal("text"),
  value: resultTextSchema,
});

const listResultSchema = z.object({
  rows: z
    .array(
      z.object({
        title: resultTextSchema.min(1),
        detail: resultTextSchema.nullable(),
        progressPercent: z.number().min(0).max(100).nullable(),
      }),
    )
    .max(maximumListRows),
  /** How many more there are. */
  remainingCount: z.int().min(0),
});

/** Of one Service, now. It describes itself, so that a Visitor never needs the definition. */
export const integrationReportSchema = z.object({
  /** Those that are shown, in order. Without a current value, it is null. */
  figures: z
    .array(
      z.discriminatedUnion("unit", [
        numericResultSchema.extend({ value: numericResultSchema.shape.value.nullable() }),
        textResultSchema.extend({ value: textResultSchema.shape.value.nullable() }),
      ]),
    )
    .max(maximumIntegrationFigures),
  /** Null when there is none, when it is hidden and when it could not be read. */
  list: listResultSchema.nullable(),
  /** Always null for a Visitor, even when it failed. */
  failure: failureSchema.nullable(),
});

/** Everything the definition has, also what the Service hides, so that it can be chosen. */
export const integrationTestSchema = z.discriminatedUnion("isSuccessful", [
  z.object({
    isSuccessful: z.literal(true),
    figures: z
      .array(z.discriminatedUnion("unit", [numericResultSchema, textResultSchema]))
      .max(maximumIntegrationFigures),
    list: listResultSchema.nullable(),
  }),
  z.object({ isSuccessful: z.literal(false), reason: failureSchema }),
]);

/**
 * What a Banner would show of a definition that is still being written. It is a report, so it can be
 * shown as one, that also names each part that could not be read.
 */
export const integrationPreviewSchema = integrationReportSchema.extend({
  /** Of the answers as a whole, such as one that is not JSON. Then no part was read. */
  failure: failureSchema.nullable(),
  /** By the identifier of the figure. */
  figureFailures: z.record(figureIdSchema, failureSchema),
  listFailure: failureSchema.nullable(),
});

export const integrationDraftTestSchema = z.discriminatedUnion("isSuccessful", [
  /** The Service answered, which does not mean that everything could be read. */
  z.object({
    isSuccessful: z.literal(true),
    answers: answersSchema,
    preview: integrationPreviewSchema,
  }),
  z.object({ isSuccessful: z.literal(false), reason: failureSchema }),
]);

export type IntegrationDefinition = z.infer<typeof integrationDefinitionSchema>;
export type IntegrationCategory = (typeof integrationCategories)[number];
export type Integration = z.infer<typeof integrationSchema>;
export type StoredIntegration = z.infer<typeof storedIntegrationSchema>;
export type IntegrationExampleTestRequest = z.infer<typeof integrationExampleTestRequestSchema>;
export type IntegrationPreview = z.infer<typeof integrationPreviewSchema>;
export type IntegrationDraftTest = z.infer<typeof integrationDraftTestSchema>;
export type Integrations = z.infer<typeof integrationsSchema>;
export type CustomIntegration = z.infer<typeof customIntegrationSchema>;
export type IntegrationFile = z.infer<typeof integrationFileSchema>;
export type IntegrationUnit = (typeof integrationUnits)[number];
export type IntegrationFailure = (typeof integrationFailures)[number];
export type IntegrationReport = z.infer<typeof integrationReportSchema>;
export type IntegrationTest = z.infer<typeof integrationTestSchema>;
export type ServiceIntegration = z.infer<typeof serviceIntegrationSchema>;
export type VisitorIntegration = z.infer<typeof visitorIntegrationSchema>;
