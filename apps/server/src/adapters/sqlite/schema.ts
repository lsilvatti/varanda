import {
  type CredentialName,
  type CustomIntegration,
  type Header,
  type ImageType,
  type Language,
  type PageWidth,
  type SearchEngine,
  type Server,
  type ServiceIntegration,
  type SizeUnit,
  type StatusStyle,
  type Surface,
  serviceSizes,
  type TemperatureUnit,
  type ThemeId,
} from "@varanda/contract";
import { sql } from "drizzle-orm";
import { blob, check, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { CollectedIcon } from "../../icons/ports.ts";

/** As JSON, because it is always read and written whole, and most of it is usually left out. */
const surface = (name: string) => text(name, { mode: "json" }).$type<Surface>();

/** An installation has exactly one Administrator, so only a row with id 1 is allowed. */
export const administrator = sqliteTable(
  "administrator",
  {
    id: integer().primaryKey().default(1),
    passwordHash: text("password_hash").notNull(),
    /** Null while editing asks for the same one. */
    editingPasswordHash: text("editing_password_hash"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [check("administrator_is_single", sql`${table.id} = 1`)],
);

/** Holds a hash of each session token, so a leaked database cannot be used to log in. */
export const session = sqliteTable("session", {
  tokenHash: text("token_hash").primaryKey(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
});

/** What concerns the Page as a whole. */
export const page = sqliteTable(
  "page",
  {
    id: integer().primaryKey().default(1),
    width: text().$type<PageWidth>().notNull(),
    /** As JSON, like a Surface. Null until the Page is first saved with one. */
    header: text({ mode: "json" }).$type<Header>(),
  },
  (table) => [check("page_is_single", sql`${table.id} = 1`)],
);

export const group = sqliteTable("group", {
  id: text().primaryKey(),
  name: text().notNull(),
  columns: integer().notNull().default(4),
  isCollapsible: integer("is_collapsible", { mode: "boolean" }).notNull().default(false),
  background: surface("background"),
  hasNameBackground: integer("has_name_background", { mode: "boolean" }).notNull().default(true),
  serviceSurface: surface("service_surface").notNull().default({}),
  position: integer().notNull(),
});

/** Its position is among the Groups too: together they are the Blocks of the Page. */
export const server = sqliteTable("server", {
  id: text().primaryKey(),
  name: text().notNull(),
  /** Optional web link opened from the heading. */
  url: text(),
  columns: integer().notNull(),
  isCollapsible: integer("is_collapsible", { mode: "boolean" }).notNull().default(false),
  surface: surface("surface").notNull(),
  address: text().notNull(),
  username: text().notNull(),
  password: text(),
  /** After an Import, until another one is typed. */
  isPasswordMissing: integer("is_password_missing", { mode: "boolean" }).notNull().default(false),
  acceptsInvalidCertificate: integer("accepts_invalid_certificate", { mode: "boolean" }).notNull(),
  figuresShownAs: text("figures_shown_as")
    .$type<Server["figuresShownAs"]>()
    .notNull()
    .default("meter"),
  layout: text().$type<Server["layout"]>().notNull().default("grid"),
  /** Null to never mark memory or a disk. */
  almostFullPercent: integer("almost_full_percent").default(90),
  /** Always written whole. The default is only for the column to be added to existing rows. */
  figureChoices: text("figure_choices", { mode: "json" })
    .$type<Server["figureChoices"]>()
    .notNull()
    .default([]),
  disks: text({ mode: "json" }).$type<Server["disks"]>().notNull(),
  adapters: text({ mode: "json" }).$type<Server["adapters"]>().notNull().default([]),
  position: integer().notNull(),
});

export const service = sqliteTable("service", {
  id: text().primaryKey(),
  groupId: text("group_id")
    .notNull()
    .references(() => group.id, { onDelete: "restrict" }),
  name: text().notNull(),
  url: text().notNull(),
  shownAs: text("shown_as", { enum: ["banner", "tile"] })
    .notNull()
    .default("banner"),
  /** Null for the one Varanda chooses. */
  size: text({ enum: serviceSizes }),
  surface: surface("surface").notNull().default({}),
  isShortcut: integer("is_shortcut", { mode: "boolean" }).notNull().default(false),
  isChecked: integer("is_checked", { mode: "boolean" }).notNull().default(true),
  checkAddress: text("check_address"),
  acceptsInvalidCertificate: integer("accepts_invalid_certificate", { mode: "boolean" })
    .notNull()
    .default(false),
  iconImageId: text("icon_image_id").references(() => image.id, { onDelete: "restrict" }),
  iconOnDarkImageId: text("icon_on_dark_image_id").references(() => image.id, {
    onDelete: "restrict",
  }),
  hasIconBackground: integer("has_icon_background", { mode: "boolean" }).notNull().default(false),
  position: integer().notNull(),
});

/**
 * Only for a Service that has one. Which one it is has no foreign key, because the ready-made ones
 * are not in the database.
 */
export const serviceIntegration = sqliteTable("service_integration", {
  serviceId: text("service_id")
    .primaryKey()
    .references(() => service.id, { onDelete: "cascade" }),
  integrationId: text("integration_id").notNull(),
  key: text(),
  /** After an Import, or a change of address or Integration, until another one is typed. */
  isKeyMissing: integer("is_key_missing", { mode: "boolean" }).notNull().default(false),
  /** Null when it is missing, for the same reasons. */
  credentials: text({ mode: "json" })
    .$type<Partial<Record<CredentialName, string | null>>>()
    .notNull()
    .default({}),
  extraFields: text("extra_fields", { mode: "json" })
    .$type<ServiceIntegration["extraFields"]>()
    .notNull(),
  hiddenFigures: text("hidden_figures", { mode: "json" }).$type<string[]>().notNull(),
  hidesList: integer("hides_list", { mode: "boolean" }).notNull(),
});

/** Those of the Administrator. The ready-made ones come with Varanda. */
export const customIntegration = sqliteTable("custom_integration", {
  id: text().primaryKey(),
  definition: text({ mode: "json" }).$type<CustomIntegration>().notNull(),
});

/** Has no foreign key: a Check may finish just after its Service was deleted. */
export const serviceStatus = sqliteTable("service_status", {
  serviceId: text("service_id").primaryKey(),
  address: text().notNull(),
  state: text({ enum: ["online", "offline"] }).notNull(),
  since: integer({ mode: "timestamp_ms" }).notNull(),
});

export const settings = sqliteTable(
  "settings",
  {
    id: integer().primaryKey().default(1),
    checkIntervalInSeconds: integer("check_interval_in_seconds").notNull(),
    integrationIntervalInSeconds: integer("integration_interval_in_seconds").notNull().default(30),
    searchEngine: text("search_engine").$type<SearchEngine>().notNull().default("google"),
    temperatureUnit: text("temperature_unit").$type<TemperatureUnit>().notNull().default("celsius"),
    sizeUnit: text("size_unit").$type<SizeUnit>().notNull().default("automatic"),
    statusShownAs: text("status_shown_as").$type<StatusStyle>().notNull().default("text"),
    openNetworks: text("open_networks", { mode: "json" }).$type<string[]>().notNull().default([]),
    trustedProxies: text("trusted_proxies", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    opensInNewTab: integer("opens_in_new_tab", { mode: "boolean" }).notNull().default(false),
    hidesEditingButton: integer("hides_editing_button", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => [check("settings_are_single", sql`${table.id} = 1`)],
);

export const image = sqliteTable("image", {
  id: text().primaryKey(),
  type: text().$type<ImageType>().notNull(),
  content: blob({ mode: "buffer" }).notNull(),
});

/** The names in the collection of icons, so that searching works without asking for them again. */
export const iconList = sqliteTable(
  "icon_list",
  {
    id: integer().primaryKey().default(1),
    icons: text({ mode: "json" }).$type<CollectedIcon[]>().notNull(),
    fetchedAt: integer("fetched_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [check("icon_list_is_single", sql`${table.id} = 1`)],
);

export const theme = sqliteTable("theme", {
  id: text().primaryKey(),
  name: text().notNull(),
  scheme: text({ enum: ["light", "dark"] }).notNull(),
  primaryColor: text("primary_color").notNull(),
  accentColor: text("accent_color").notNull(),
  backgroundKind: text("background_kind", { enum: ["cobogo", "color", "gradient", "image"] })
    .notNull()
    .default("cobogo"),
  /** Wall or plain color, or the backdrop behind a contained/centered image. */
  backgroundColor: text("background_color"),
  /** Extra options per background kind: cobogó openings and pattern, gradient stops/angle, or image fill and overlay. */
  backgroundOptions: text("background_options", { mode: "json" }).$type<Record<string, unknown>>(),
  imageId: text("image_id").references(() => image.id, { onDelete: "restrict" }),
  blurInPixels: integer("blur_in_pixels").notNull(),
  /** Kept for older rows; migration 0026 copied it into the four element surfaces below. */
  blockSurface: surface("block_surface").notNull().default({}),
  headerSurface: surface("header_surface").notNull().default({}),
  groupSurface: surface("group_surface").notNull().default({}),
  serviceSurface: surface("service_surface").notNull().default({}),
  serverSurface: surface("server_surface").notNull().default({}),
});

export const themeChoice = sqliteTable(
  "theme_choice",
  {
    id: integer().primaryKey().default(1),
    themeId: text("theme_id").$type<ThemeId>().notNull(),
    changesWithTime: integer("changes_with_time", { mode: "boolean" }).notNull(),
  },
  (table) => [check("theme_choice_is_single", sql`${table.id} = 1`)],
);

export const themeChange = sqliteTable("theme_change", {
  startsAt: text("starts_at").primaryKey(),
  themeId: text("theme_id").$type<ThemeId>().notNull(),
});

export const identity = sqliteTable(
  "identity",
  {
    id: integer().primaryKey().default(1),
    name: text().notNull(),
    language: text().$type<Language>(),
    logoId: text("logo_id").references(() => image.id, { onDelete: "restrict" }),
    faviconId: text("favicon_id").references(() => image.id, { onDelete: "restrict" }),
  },
  (table) => [check("identity_is_single", sql`${table.id} = 1`)],
);

/** Kept in the order in which it loads. */
export const customCode = sqliteTable(
  "custom_code",
  {
    language: text({ enum: ["css", "javascript"] }).notNull(),
    position: integer().notNull(),
    name: text().notNull(),
    content: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.language, table.position] })],
);
