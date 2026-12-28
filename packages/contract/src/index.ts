import { z } from "zod";

export const minimumPasswordLength = 12;

export const newPasswordSchema = z.string().min(minimumPasswordLength).max(128);

export const accessSchema = z.object({
  /** "needs-setup" until the Administrator password has been created. */
  state: z.enum(["needs-setup", "logged-out", "administrator"]),
});

export const setupRequestSchema = z.object({
  setupCode: z.string().min(1).max(64),
  password: newPasswordSchema,
});

export const loginRequestSchema = z.object({
  password: z.string().min(1).max(128),
});

const idSchema = z.uuid();
const nameSchema = z.string().trim().min(1).max(100);

/** Limited to web addresses, because a "javascript:" link would run code when clicked. */
const webAddressSchema = z.url({ protocol: /^https?$/ }).max(2048);

export const serviceSchema = z.object({
  id: idSchema,
  name: nameSchema,
  url: webAddressSchema,
  shownAs: z.enum(["banner", "tile"]),
  isChecked: z.boolean(),
  /** Where Checks go when that differs from the link. */
  checkAddress: webAddressSchema.nullable(),
  acceptsInvalidCertificate: z.boolean(),
});

/** The Page is divided into this many columns, on screens wide enough for them. */
export const pageColumns = 12;
export const minimumGroupColumns = 3;

export const groupSchema = z.object({
  id: idSchema,
  name: nameSchema,
  columns: z.int().min(minimumGroupColumns).max(pageColumns),
  services: z.array(serviceSchema),
});

/** How much of a large screen Varanda takes. */
export const pageWidthSchema = z.enum(["normal", "wide", "full"]);

/** Groups and Services come in the order they are shown. */
export const pageSchema = z
  .object({ width: pageWidthSchema, groups: z.array(groupSchema) })
  .refine(({ groups }) => {
    const ids = groups.flatMap(({ id, services }) => [id, ...services.map(({ id }) => id)]);
    return new Set(ids).size === ids.length;
  });

/** The Page as it was when editing began tells whether it changed elsewhere in the meantime. */
export const pageRequestSchema = z.object({ before: pageSchema, after: pageSchema });

/** The server decides how wide a new Group is. */
export const newGroupRequestSchema = groupSchema.pick({ name: true });

export const groupRequestSchema = groupSchema.pick({ name: true, columns: true });

export const serviceRequestSchema = serviceSchema.omit({ id: true }).extend({ groupId: idSchema });

/** The whole arrangement: every Group and Service must appear exactly once. */
export const pageOrderSchema = z.object({
  groups: z.array(z.object({ id: idSchema, services: z.array(idSchema) })),
});

/** Has one entry for each Service that is checked. */
export const statusesSchema = z.object({
  statuses: z.array(
    z.object({
      serviceId: idSchema,
      state: z.enum(["online", "offline", "unknown"]),
      /** When the current state began. */
      since: z.iso.datetime().nullable(),
      latencyInMilliseconds: z.number().nullable(),
    }),
  ),
});

export const searchEngineSchema = z.enum(["google", "duckduckgo", "bing", "brave", "startpage"]);

/** Room for whole stylesheets, while staying within what the server accepts in one request. */
export const maximumCodeLength = 200_000;

/** In the order in which it loads. The limit is for all of it together. */
const customCodeSchema = z
  .array(z.object({ name: nameSchema, content: z.string() }))
  .max(100)
  .refine(
    (codes) => codes.reduce((sum, { content }) => sum + content.length, 0) <= maximumCodeLength,
  );

export const customCssSchema = z.object({ customCss: customCodeSchema });

export const settingsSchema = z.object({
  /** Runs on the Page alone. Not public, unlike the custom CSS, because it may hold secrets. */
  customJavaScript: customCodeSchema,
  checkIntervalInSeconds: z.int().min(10).max(3600),
  /** Where the search box goes when no Service matches. */
  searchEngine: searchEngineSchema,
  /** Whether a Service opens in a new tab or takes the place of the Page. */
  opensInNewTab: z.boolean(),
});

export const builtInThemeIds = ["morning", "afternoon-light", "afternoon-dark", "night"] as const;

const themeIdSchema = z.union([z.enum(builtInThemeIds), idSchema]);
const colorSchema = z.string().regex(/^#[0-9a-f]{6}$/i);

/** What the Administrator decides in a Theme. The remaining colors are calculated from it. */
export const themeRequestSchema = z.object({
  name: nameSchema,
  scheme: z.enum(["light", "dark"]),
  primaryColor: colorSchema,
  accentColor: colorSchema,
  background: z.discriminatedUnion("kind", [
    /** The color is that of the wall. Its openings take the other colors of the Theme. */
    z.object({ kind: z.literal("cobogo"), color: colorSchema }),
    z.object({ kind: z.literal("color"), color: colorSchema }),
    z.object({ kind: z.literal("image"), imageId: idSchema }),
  ]),
  blurInPixels: z.int().min(0).max(40),
});

export const themeSchema = themeRequestSchema.extend({ id: idSchema });

export const minimumThemeChanges = 2;
export const maximumThemeChanges = 4;

export const themeChangeSchema = z.object({
  /** Hours and minutes on a 24-hour clock, such as 06:00, which also sort as text. */
  startsAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  themeId: themeIdSchema,
});

export const themeChoiceSchema = z.object({
  /** Used all day, unless the Theme changes with the time. */
  themeId: themeIdSchema,
  changesWithTime: z.boolean(),
  /** Each one lasts until the next, and the last one through midnight until the first. */
  changes: z
    .array(themeChangeSchema)
    .min(minimumThemeChanges)
    .max(maximumThemeChanges)
    .refine((changes) => new Set(changes.map(({ startsAt }) => startsAt)).size === changes.length),
});

export const languageSchema = z.enum(["en", "pt"]);

export const identitySchema = z.object({
  /** Null to follow the browser. */
  language: languageSchema.nullable(),
  name: z.string().trim().min(1).max(40),
  /** Without one, Varanda's own is shown. */
  logoId: idSchema.nullable(),
  /** Without one, the logo is used. */
  faviconId: idSchema.nullable(),
});

export const appearanceSchema = z.object({
  identity: identitySchema,
  customCss: customCodeSchema,
  choice: themeChoiceSchema,
  /** Those the Administrator created. The built-in ones are part of the web app. */
  themes: z.array(themeSchema),
});

export const defaultIdentity: Identity = {
  language: null,
  name: "Varanda",
  logoId: null,
  faviconId: null,
};

export const imageTypes = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"] as const;
export const maximumImageBytes = 10 * 1024 * 1024;

export const storedImageSchema = z.object({ id: idSchema });

export const errorResponseSchema = z.object({
  error: z.enum([
    "already-set-up",
    "group-not-empty",
    "image-not-accepted",
    "internal-error",
    "invalid-request",
    "not-found",
    "not-logged-in",
    "page-changed",
    "theme-in-use",
    "too-many-attempts",
    "wrong-password",
    "wrong-setup-code",
  ]),
});

export type Access = z.infer<typeof accessSchema>;
export type SetupRequest = z.infer<typeof setupRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type Service = z.infer<typeof serviceSchema>;
export type Group = z.infer<typeof groupSchema>;
export type Page = z.infer<typeof pageSchema>;
export type NewGroupRequest = z.infer<typeof newGroupRequestSchema>;
export type GroupRequest = z.infer<typeof groupRequestSchema>;
export type ServiceRequest = z.infer<typeof serviceRequestSchema>;
export type PageWidth = z.infer<typeof pageWidthSchema>;
export type PageRequest = z.infer<typeof pageRequestSchema>;
export type PageOrder = z.infer<typeof pageOrderSchema>;
export type Statuses = z.infer<typeof statusesSchema>;
export type Status = Statuses["statuses"][number];
export type SearchEngine = z.infer<typeof searchEngineSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type ThemeRequest = z.infer<typeof themeRequestSchema>;
export type Theme = z.infer<typeof themeSchema>;
export type ThemeId = z.infer<typeof themeIdSchema>;
export type BuiltInThemeId = (typeof builtInThemeIds)[number];
export type ThemeChange = z.infer<typeof themeChangeSchema>;
export type ThemeChoice = z.infer<typeof themeChoiceSchema>;
export type CustomCode = z.infer<typeof customCodeSchema>[number];
export type Language = z.infer<typeof languageSchema>;
export type Identity = z.infer<typeof identitySchema>;
export type Appearance = z.infer<typeof appearanceSchema>;
export type ImageType = (typeof imageTypes)[number];
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
export type ErrorCode = ErrorResponse["error"];
