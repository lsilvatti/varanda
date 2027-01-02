import { z } from "zod";
import { areUnique, nameSchema, secretSchema, transientSecretSchema } from "./basics.ts";
import {
  extraFieldValuesSchema,
  integrationDraftSchema,
  minimumIntegrationIntervalInSeconds,
  serviceIntegrationSchema,
  storedIntegrationSchema,
  usualIntegrationIntervalInSeconds,
} from "./integrations.ts";
import { serviceSizes } from "./service-size.ts";

export { insideContainer, nameOfDisk } from "./disks.ts";
export * from "./integrations.ts";
export { isPrivate, isSameNetwork, tailscaleNetworks } from "./networks.ts";
export * from "./service-size.ts";

export const minimumPasswordLength = 12;

export const newPasswordSchema = z.string().min(minimumPasswordLength).max(128);

export const accessSchema = z.object({
  /**
   * "needs-setup" until the Administrator password has been created. Then whoever logged in is the
   * "administrator", and so is everyone on an Open Network. Anyone else is "logged-out". Changing
   * anything asks for the Editing Password besides.
   */
  state: z.enum(["needs-setup", "logged-out", "administrator"]),
  /** Not on an Open Network, where nobody needs the login. */
  canLogOut: z.boolean(),
});

export const setupRequestSchema = z.object({
  setupCode: z.string().min(1).max(64),
  password: newPasswordSchema,
});

export const loginRequestSchema = z.object({
  password: z.string().min(1).max(128),
});

/** Carries the token that shows that the Editing Password was given. */
export const editingHeader = "x-varanda-editing";

export const editingRequestSchema = loginRequestSchema;

export const editingTokenSchema = z.object({ token: z.string() });

export const editingStateSchema = z.object({
  /** False while the Editing Password is the one of the login. */
  hasOwnPassword: z.boolean(),
});

export const editingPasswordRequestSchema = z.object({
  /** The Editing Password until now, which is that of the login until there is another. */
  currentPassword: loginRequestSchema.shape.password,
  /** Null to use the one of the login again. */
  newPassword: newPasswordSchema.nullable(),
});

const idSchema = z.uuid();

/** Limited to web addresses, because a "javascript:" link would run code when clicked. */
const webAddressSchema = z.url({ protocol: /^https?$/ }).max(2048);

const colorSchema = z.string().regex(/^#[0-9a-f]{6}$/i);
const percentSchema = z.int().min(0).max(100);

/** The first three follow the Theme. A color of one's own stays the same in all of them. */
const surfaceColorSchema = z.union([z.enum(["panel", "primary", "accent"]), colorSchema]);

export const maximumBorderInPixels = 8;
/** Half of the height of a Banner, which makes its ends round. */
export const maximumRadiusInPixels = 40;
export const borderStyles = ["solid", "dashed", "dotted"] as const;
export const shadowKinds = ["none", "soft", "medium", "strong", "glow"] as const;

const shadowColorSchema = z.union([z.enum(["black", "primary", "accent"]), colorSchema]);

/**
 * What a Group or a Service stands on. Whatever is left out comes from the level above: a Service
 * follows its Group, and a Group follows the Theme.
 */
export const surfaceSchema = z
  .object({
    color: surfaceColorSchema,
    opacityInPercent: percentSchema,
    /** Of what lies behind, so it shows only through a surface that is not opaque. */
    blurInPercent: percentSchema,
    borderInPixels: z.int().min(0).max(maximumBorderInPixels),
    borderStyle: z.enum(borderStyles),
    borderColor: surfaceColorSchema,
    borderOpacityInPercent: percentSchema,
    /** Of the corners. */
    radiusInPixels: z.int().min(0).max(maximumRadiusInPixels),
    shadow: z.enum(shadowKinds),
    shadowColor: shadowColorSchema,
  })
  .partial();

export const iconSchema = z.object({
  imageId: idSchema,
  /** The lighter one of two, for dark surfaces. Null when the same image goes on any of them. */
  onDarkImageId: idSchema.nullable(),
});

export const serviceSchema = z.object({
  id: idSchema,
  name: nameSchema,
  url: webAddressSchema,
  shownAs: z.enum(["banner", "tile"]),
  /** How much room its Banner takes. Null for the one Varanda chooses. A Tile keeps it. */
  size: z.enum(serviceSizes).nullable(),
  isChecked: z.boolean(),
  /** Where Checks go when that differs from the link. */
  checkAddress: webAddressSchema.nullable(),
  acceptsInvalidCertificate: z.boolean(),
  surface: surfaceSchema,
  /** Whether the Header links to it too, where Shortcuts are shown. */
  isShortcut: z.boolean(),
  /** Without one, the first letter of the name is shown. */
  icon: iconSchema.nullable(),
  /** The colored square a letter always has. */
  hasIconBackground: z.boolean(),
  /** What it shows on its Banner. A Tile keeps it, for when it is a Banner again. */
  integration: serviceIntegrationSchema.nullable(),
});

/** The Page is divided into this many columns, on screens wide enough for them. */
export const pageColumns = 12;
export const minimumBlockColumns = 3;

/** What every Block has. */
const blockFields = {
  id: idSchema,
  name: nameSchema,
  columns: z.int().min(minimumBlockColumns).max(pageColumns),
  /** Whether the Page offers to hide what is below the name. Each browser remembers what is hidden. */
  isCollapsible: z.boolean(),
};

export const groupSchema = z.object({
  kind: z.literal("group"),
  ...blockFields,
  /** Null for a Group without one, whose Services stand directly on the wallpaper. */
  background: surfaceSchema.nullable(),
  hasNameBackground: z.boolean(),
  /** For all of its Services, unless one has its own. */
  serviceSurface: surfaceSchema,
  services: z.array(serviceSchema),
});

export const headerPartKinds = ["brand", "shortcuts", "search", "clock", "weather"] as const;

const latitudeSchema = z.number().min(-90).max(90);
const longitudeSchema = z.number().min(-180).max(180);

/** As the source of the weather knows it, in the language it was searched in. */
export const citySchema = z.object({
  name: z.string().min(1).max(200),
  /** Tell apart cities with the same name. */
  region: z.string().max(200).nullable(),
  country: z.string().max(200).nullable(),
  latitude: latitudeSchema,
  longitude: longitudeSchema,
});

const areOfDifferentKinds = (items: { kind: string }[]) =>
  new Set(items.map(({ kind }) => kind)).size === items.length;

const headerPartSchema = z.object({
  kind: z.enum(headerPartKinds),
  isShown: z.boolean(),
  surface: surfaceSchema,
});

export const headerSchema = z.object({
  /** While the Page scrolls. In the editor and the Settings it always does, for their Save. */
  staysAtTop: z.boolean(),
  /**
   * Null when its parts stand directly on the wallpaper, and absent until the Administrator chooses,
   * which leaves it to the Theme. A band reaches both edges of the window.
   */
  background: z
    .object({ shape: z.enum(["panel", "band"]), surface: surfaceSchema })
    .nullable()
    .optional(),
  /** For all of its parts, unless one has its own. */
  partSurface: surfaceSchema,
  /** Nothing is requested until there is a city. */
  weather: z.object({
    city: citySchema.nullable(),
    showsCityName: z.boolean(),
  }),
  /** All of them, in the order they are shown. Those that are hidden keep their place and look. */
  parts: z.array(headerPartSchema).length(headerPartKinds.length).refine(areOfDifferentKinds),
});

/** How much of a large screen Varanda takes. */
export const pageWidthSchema = z.enum(["normal", "wide", "full"]);

/** What a Block of a server can show. */
export const figureKinds = ["processor", "memory", "gpu", "disks", "adapters", "uptime"] as const;

/** How the share in use is drawn. */
export const figureStyles = ["meter", "history", "ring", "number"] as const;

/** How the figures of a Block are arranged. */
export const serverLayouts = ["grid", "list", "compact"] as const;

/** Below the least, almost everything would be marked. At 100% it would be full, not almost. */
export const minimumAlmostFullPercent = 50;
export const maximumAlmostFullPercent = 99;
export const usualAlmostFullPercent = 90;

/** What a figure says besides the share in use. The memory is that of a GPU. */
const figureDetails = ["model", "temperature", "memory", "amount", "received", "sent"] as const;

type FigureOptions = {
  styles: readonly (typeof figureStyles)[number][];
  details: readonly (typeof figureDetails)[number][];
};

/** What can be chosen for each kind. */
export const figureOptions: Record<(typeof figureKinds)[number], FigureOptions> = {
  processor: { styles: figureStyles, details: ["model", "temperature"] },
  memory: { styles: figureStyles, details: ["amount"] },
  gpu: { styles: figureStyles, details: ["model", "temperature", "memory"] },
  // Without a history, because a disk hardly changes in minutes.
  disks: { styles: ["meter", "ring", "number"], details: ["amount"] },
  // Without a bar or a ring, because a speed is not a share of anything.
  adapters: { styles: ["history", "number"], details: ["received", "sent"] },
  // A sentence, with nothing to draw or to name.
  uptime: { styles: [], details: [] },
};

const figureChoiceSchema = z
  .object({
    kind: z.enum(figureKinds),
    isShown: z.boolean(),
    /** Empty for the usual name. */
    label: z.string().trim().max(100),
    /** Null to follow the Block. */
    shownAs: z.enum(figureStyles).nullable(),
    /** Those that are not here are shown, whenever the server says them. */
    hiddenDetails: z
      .array(z.enum(figureDetails))
      .refine((details) => new Set(details).size === details.length),
  })
  .refine(({ kind, label, shownAs, hiddenDetails }) => {
    const { styles, details } = figureOptions[kind];
    return (
      (label === "" || kind !== "uptime") &&
      (shownAs === null || styles.includes(shownAs)) &&
      hiddenDetails.every((detail) => details.includes(detail))
    );
  });

/** Of each disk or network adapter, by what the server calls it. */
const partChoicesSchema = z
  .array(
    z.object({
      id: z.string().min(1).max(500),
      name: z.string().trim().max(100),
      isShown: z.boolean(),
    }),
  )
  .max(200);

export const serverSchema = z.object({
  kind: z.literal("server"),
  ...blockFields,
  /** Optional web link opened from the heading, such as Proxmox or TrueNAS. */
  url: webAddressSchema.nullable(),
  surface: surfaceSchema,
  /** Of the Glances that runs on it. */
  address: webAddressSchema,
  /** Empty for the one Glances uses unless told otherwise. */
  username: z.string().trim().max(100),
  password: secretSchema,
  acceptsInvalidCertificate: z.boolean(),
  figuresShownAs: z.enum(figureStyles),
  layout: z.enum(serverLayouts),
  /** The use from which memory or a disk is marked. Null to never mark them. */
  almostFullPercent: z.int().min(minimumAlmostFullPercent).max(maximumAlmostFullPercent).nullable(),
  /** One for each kind, in the order they are shown. Those that are hidden keep their place. */
  figureChoices: z.array(figureChoiceSchema).length(figureKinds.length).refine(areOfDifferentKinds),
  /** Only those the Administrator named or hid. The others are shown as they come. */
  disks: partChoicesSchema,
  /** The same for the network adapters. */
  adapters: partChoicesSchema,
});

/** Something with a place and a width of its own on the Page. */
export const blockSchema = z.discriminatedUnion("kind", [groupSchema, serverSchema]);

/** Blocks and Services come in the order they are shown. */
export const pageSchema = z
  .object({ width: pageWidthSchema, header: headerSchema, blocks: z.array(blockSchema) })
  .refine(({ blocks }) => {
    const ids = blocks.flatMap((block) => [
      block.id,
      ...(block.kind === "group" ? block.services.map(({ id }) => id) : []),
    ]);
    return new Set(ids).size === ids.length;
  });

/** Everything, as it comes. */
export const usualFigureChoices: FigureChoice[] = figureKinds.map((kind) => ({
  kind,
  isShown: true,
  label: "",
  shownAs: null,
  hiddenDetails: [],
}));

export const groupsOf = ({ blocks }: Page) => blocks.filter((block) => block.kind === "group");

export const defaultHeader: Header = {
  staysAtTop: true,
  partSurface: {},
  weather: { city: null, showsCityName: true },
  parts: headerPartKinds.map((kind) => ({
    kind,
    isShown: kind !== "shortcuts" && kind !== "clock" && kind !== "weather",
    surface: {},
  })),
};

/** The Page as it was when editing began tells whether it changed elsewhere in the meantime. */
export const pageRequestSchema = z.object({ before: pageSchema, after: pageSchema });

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

const usageSchema = z.number().min(0);
const temperatureSchema = z.number().nullable();
/** In bytes. */
const speedSchema = z.number().min(0);

const amountSchema = z.object({ usedBytes: z.number(), totalBytes: z.number() });

/** Of one server, now. What it does not say is null or missing. */
export const figuresSchema = z.object({
  processor: z
    .object({
      /** Its model. Null when the Server does not say it. */
      name: z.string().nullable(),
      usedPercent: usageSchema,
      temperatureInCelsius: temperatureSchema,
    })
    .nullable(),
  memory: z.object({ usedPercent: usageSchema, amount: amountSchema }).nullable(),
  gpus: z.array(
    z.object({
      id: z.string(),
      /** Its model. Empty when the Server does not say it. */
      name: z.string(),
      usedPercent: usageSchema.nullable(),
      memoryUsedPercent: usageSchema.nullable(),
      temperatureInCelsius: temperatureSchema,
    }),
  ),
  disks: z.array(
    z.object({
      id: z.string(),
      /** Null for the one that holds the system. */
      name: z.string().nullable(),
      usedPercent: usageSchema,
      amount: amountSchema,
    }),
  ),
  /** Of the network. */
  adapters: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      receivedPerSecond: speedSchema,
      sentPerSecond: speedSchema,
    }),
  ),
  uptimeInSeconds: z.number().nullable(),
});

export const historyInMinutes = 5;

/** The share in use, and the speed of the network, at one moment. */
export const usageMomentSchema = z.object({
  readAt: z.iso.datetime(),
  processor: usageSchema.nullable(),
  memory: usageSchema.nullable(),
  gpus: z.array(z.object({ id: z.string(), usedPercent: usageSchema.nullable() })),
  adapters: z.array(
    z.object({ id: z.string(), receivedPerSecond: speedSchema, sentPerSecond: speedSchema }),
  ),
});

export const serverReportSchema = z.object({
  state: z.enum(["online", "offline", "unknown"]),
  /** When it stopped answering. */
  offlineSince: z.iso.datetime().nullable(),
  /** Only while it is online. */
  figures: figuresSchema.nullable(),
  /** The last minutes, from the oldest. Empty unless it is online. */
  history: z.array(usageMomentSchema),
});

export const serverTestRequestSchema = serverSchema.pick({
  id: true,
  address: true,
  username: true,
  password: true,
  acceptsInvalidCertificate: true,
});

export const serverTestSchema = z.discriminatedUnion("isReachable", [
  z.object({ isReachable: z.literal(true), figures: figuresSchema }),
  z.object({
    isReachable: z.literal(false),
    reason: z.enum(["unreachable", "invalid-certificate", "wrong-password", "not-glances"]),
  }),
]);

/** Before saving, so a key or credential may be typed or already stored for the same address and Integration. */
export const integrationTestRequestSchema = serviceSchema
  .pick({ id: true, url: true, checkAddress: true, acceptsInvalidCertificate: true })
  .extend({
    integration: serviceIntegrationSchema.pick({
      integrationId: true,
      key: true,
      credentials: true,
      extraFields: true,
    }),
  });

/**
 * For a definition that is still being written. What it is tried with is never saved, and a key of
 * a Service can never be used, because it was not given for this.
 */
export const integrationDraftTestRequestSchema = z.object({
  definition: integrationDraftSchema,
  address: webAddressSchema,
  acceptsInvalidCertificate: z.boolean(),
  key: transientSecretSchema,
  extraFields: extraFieldValuesSchema,
});

export const searchEngineSchema = z.enum(["google", "duckduckgo", "bing", "brave", "startpage"]);

/** Room for whole stylesheets, while staying within what the server accepts in one request. */
export const maximumCodeLength = 200_000;

/** What counts against `maximumCodeLength`. */
export const codeLength = (codes: { content: string }[]) =>
  codes.reduce((sum, { content }) => sum + content.length, 0);

/** In the order in which it loads. The limit is for all of it together. */
const customCodeSchema = z
  .array(z.object({ name: nameSchema, content: z.string() }))
  .max(100)
  .refine((codes) => codeLength(codes) <= maximumCodeLength);

export const customCssSchema = z.object({ customCss: customCodeSchema });

export const languageSchema = z.enum(["en", "pt"]);

export const cityRequestSchema = z.object({
  search: z.string().trim().max(100),
  language: languageSchema,
});
export const citiesSchema = z.object({ cities: z.array(citySchema) });

export const weatherConditions = [
  "clear",
  "partly-cloudy",
  "cloudy",
  "fog",
  "drizzle",
  "rain",
  "snow",
  "thunderstorm",
] as const;

const conditionSchema = z.enum(weatherConditions);

/** Every temperature is in Celsius, and shown in the unit of the Settings. */
export const forecastSchema = z.object({
  now: z.object({
    condition: conditionSchema,
    isDay: z.boolean(),
    temperature: z.number(),
    apparentTemperature: z.number(),
  }),
  /** In the time zone of the city, starting today. */
  days: z
    .array(
      z.object({
        date: z.iso.date(),
        condition: conditionSchema,
        highest: z.number(),
        lowest: z.number(),
        /** The chance of it, when it is known. */
        rainPercent: z.number().nullable(),
      }),
    )
    .min(1),
});

/** Numbers written in an address arrive as text. */
export const weatherRequestSchema = z.object({
  latitude: z.coerce.number().pipe(latitudeSchema),
  longitude: z.coerce.number().pipe(longitudeSchema),
});
export const weatherSchema = z.object({ forecast: forecastSchema.nullable() });

export const temperatureUnits = ["celsius", "fahrenheit"] as const;
/**
 * Whether sizes and speeds grow in steps of 1000 (MB) or of 1024 (MiB). When automatic, memory is
 * counted as it is made and everything else as it is sold.
 */
/** Online said in words, or as a dot with only the latency in words. The rest is always written. */
export const statusStyles = ["text", "dot"] as const;

export const sizeUnits = ["automatic", "decimal", "binary"] as const;

/** One address, or a range such as 192.168.1.0/24. */
export const networkSchema = z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()]);
export const maximumNetworks = 50;
const networksSchema = z.array(networkSchema).max(maximumNetworks);

export const settingsSchema = z.object({
  /** Runs on the Page alone. Not public, unlike the custom CSS, because it may hold secrets. */
  customJavaScript: customCodeSchema,
  checkIntervalInSeconds: z.int().min(10).max(3600),
  /** Between two questions to the same Service about its figures, while someone is looking. */
  integrationIntervalInSeconds: z.int().min(minimumIntegrationIntervalInSeconds).max(3600),
  /** Where the search box goes when no Service matches. */
  searchEngine: searchEngineSchema,
  /** Whether a Service opens in a new tab or takes the place of the Page. */
  opensInNewTab: z.boolean(),
  /** For every temperature Varanda shows. */
  temperatureUnit: z.enum(temperatureUnits),
  sizeUnit: z.enum(sizeUnits),
  /** On every Service of the Page. */
  statusShownAs: z.enum(statusStyles),
  /** Whether the button that leads to editing is out of sight until the pointer is over it. */
  hidesEditingButton: z.boolean(),
  /** From where nobody needs to log in. Editing asks for its password there too. */
  openNetworks: networksSchema,
  /** Those that may tell on behalf of whom they ask. Anyone else who does so has to log in. */
  trustedProxies: networksSchema,
});

export const builtInThemeIds = ["morning", "afternoon-light", "afternoon-dark", "night"] as const;

/** The blocks a cobogó wall can be built of. */
export const cobogoPatterns = [
  "flower",
  "leaves",
  "arabela",
  "four-points",
  "arabic",
  "catanella",
  "chinese-parquet",
  "woven",
  "sixteen-holes",
  "munich",
  "florence",
  "berlin",
  "copenhagen",
  "palm-springs",
  "orleans",
  "las-vegas",
  "arizona",
  "california",
] as const;
export type CobogoPattern = (typeof cobogoPatterns)[number];
export const defaultCobogoPattern: CobogoPattern = "flower";

export const gradientStyles = ["linear", "radial"] as const;
export const imageFillModes = ["cover", "contain", "stretch", "repeat", "center"] as const;
export const maximumOverlayOpacityInPercent = 80;

const themeIdSchema = z.union([z.enum(builtInThemeIds), idSchema]);

const imagelessBackgroundSchemas = [
  /** The color is that of the wall. Its openings take the other colors unless chosen. */
  z.object({
    kind: z.literal("cobogo"),
    color: colorSchema,
    /** Top, middle and bottom colors of the openings. Calculated from the Theme when omitted. */
    openingColors: z.tuple([colorSchema, colorSchema, colorSchema]).optional(),
    /** The default one when omitted. */
    pattern: z.enum(cobogoPatterns).optional(),
  }),
  z.object({ kind: z.literal("color"), color: colorSchema }),
  z.object({
    kind: z.literal("gradient"),
    style: z.enum(gradientStyles),
    angleInDegrees: z.int().min(0).max(360),
    colors: z.array(colorSchema).min(2).max(4),
  }),
] as const;

const imageBackgroundSchema = z.object({
  kind: z.literal("image"),
  imageId: idSchema,
  fill: z.enum(imageFillModes),
  /** Color behind the image when it does not fill the whole screen. */
  color: colorSchema.optional(),
  /** Painted over the image, so that what stands on it can be read. */
  overlay: z
    .object({
      color: colorSchema,
      opacityInPercent: z.int().min(0).max(maximumOverlayOpacityInPercent),
    })
    .optional(),
});

/** What the Administrator decides in a Theme. The remaining colors are calculated from it. */
export const themeRequestSchema = z.object({
  name: nameSchema,
  scheme: z.enum(["light", "dark"]),
  primaryColor: colorSchema,
  accentColor: colorSchema,
  background: z.discriminatedUnion("kind", [...imagelessBackgroundSchemas, imageBackgroundSchema]),
  blurInPixels: z.int().min(0).max(40),
  /** For the Header and its parts. */
  headerSurface: surfaceSchema,
  /** For Groups (their name plate and optional Group background). */
  groupSurface: surfaceSchema,
  /** For Services (Banners and Tiles). */
  serviceSurface: surfaceSchema,
  /** For Server Blocks. */
  serverSurface: surfaceSchema,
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

/** An image inside a file, in base64. */
const embeddedImageSchema = z.object({
  type: z.enum(imageTypes),
  content: z.base64().max(Math.ceil(maximumImageBytes / 3) * 4),
});

export const storedImageSchema = z.object({ id: idSchema });

/** From the collection of icons, by name. */
export const iconSearchSchema = z.object({
  /** The one meant when the text is the name of something, and not just part of it. */
  exact: z.string().nullable(),
  names: z.array(z.string()),
});

export const iconRequestSchema = z.object({ name: z.string().min(1).max(200) });

/** Two when there is one for light surfaces and one for dark ones, in no particular order. */
export const storedIconSchema = z.object({ imageIds: z.array(idSchema).min(1).max(2) });

/** Raise it whenever the Configuration changes. See docs/dev/development.md. */
export const exportFormat = 10;
export const maximumExportBytes = 200 * 1024 * 1024;

/** The whole Configuration in one file, without any password or key. */
export const exportSchema = z
  .object({
    format: z.literal(exportFormat),
    exportedAt: z.iso.datetime(),
    page: pageSchema,
    settings: settingsSchema,
    appearance: appearanceSchema,
    /** The Administrator's own, also those that no Service uses. */
    integrations: z.array(storedIntegrationSchema),
    /** Those in use. */
    images: z.array(embeddedImageSchema.extend({ id: idSchema })),
  })
  .refine(({ page, appearance: { identity, choice, themes }, integrations, images }) => {
    const imageIds = images.map(({ id }) => id);
    const themeIds = [...builtInThemeIds, ...themes.map(({ id }) => id)];
    const icons = groupsOf(page).flatMap(({ services }) => services.map(({ icon }) => icon));
    const usedImageIds = [
      identity.logoId,
      identity.faviconId,
      ...icons.flatMap((icon) => [icon?.imageId, icon?.onDarkImageId]),
      ...themes.map(({ background }) => background.kind === "image" && background.imageId),
    ];
    const usedThemeIds = [choice.themeId, ...choice.changes.map(({ themeId }) => themeId)];
    return (
      areUnique(imageIds) &&
      areUnique(themeIds) &&
      areUnique(integrations.map(({ id }) => id)) &&
      usedImageIds.every((id) => !id || imageIds.includes(id)) &&
      usedThemeIds.every((id) => themeIds.includes(id))
    );
  });

/** Tells a file from a later version of Varanda from one that is not an Export at all. */
export function parseExport(
  file: unknown,
): { content: Export } | { refusal: "export-too-new" | "export-not-accepted" } {
  const { data } = z.object({ format: z.int() }).safeParse(file);
  if (data && data.format > exportFormat) return { refusal: "export-too-new" };
  const parsed = exportSchema.safeParse(upgradeExport(file, data?.format));
  return parsed.success ? { content: parsed.data } : { refusal: "export-not-accepted" };
}

/** What came with an Import, once it is done. */
export const importResultSchema = z.object({
  /** How many Integrations of the Administrator's own. */
  integrations: z.int().min(0),
});

/** Fills in what did not exist yet. What was already wrong stays so, and is then refused. */
function upgradeExport(file: unknown, format: number | undefined): unknown {
  if (!isRecord(file) || format === undefined || format < 1 || format >= exportFormat) return file;
  // Format 3 added the overlay of an image, and format 10 the pattern of a cobogó wall. A Theme
  // without them is complete.
  const themed = format === 1 ? withElementSurfaces(file) : file;
  const chosen = format < 4 ? withFixedBlocks(withServerChoices(themed)) : themed;
  const integrated = format < 5 ? withoutIntegrations(chosen) : chosen;
  const loggedIn = format === 5 ? withoutCredentials(integrated) : integrated;
  // Format 7 added the Integrations of the Administrator.
  const owned = format < 7 ? { ...loggedIn, integrations: [] } : loggedIn;
  const networked = format < 8 ? withoutAdapters(owned) : owned;
  const sized = format < 9 ? withoutDots(withoutSizes(networked)) : networked;
  return { ...withEditingButton(withoutOpenNetworks(sized)), format: exportFormat };
}

/** Format 10 took the menu out of the Header. The button in its place is in sight at first. */
function withEditingButton(file: Record<string, unknown>) {
  const { page, settings } = file;
  if (!isRecord(page) || !isRecord(page.header) || !isRecord(settings)) return file;
  const { header } = page;
  const parts = Array.isArray(header.parts)
    ? header.parts.filter((part) => !isRecord(part) || part.kind !== "menu")
    : header.parts;
  return {
    ...file,
    page: { ...page, header: { ...header, parts } },
    settings: { ...settings, hidesEditingButton: false },
  };
}

/**
 * Until format 10 an Open Network could only look, without seeing what is private. Now it spares the
 * whole login, so a file from before opens none.
 */
function withoutOpenNetworks(file: Record<string, unknown>) {
  const settings = isRecord(file.settings) ? file.settings : null;
  return settings ? { ...file, settings: { ...settings, openNetworks: [] } } : file;
}

/** Format 9 also added how the Status is shown, which was in words until then. */
function withoutDots(file: Record<string, unknown>) {
  if (!isRecord(file.settings)) return file;
  return { ...file, settings: { ...file.settings, statusShownAs: "text" } };
}

/** Format 9 added the size of a Service, which Varanda chooses until the Administrator does. */
function withoutSizes(file: Record<string, unknown>) {
  const page = isRecord(file.page) ? file.page : null;
  if (!page || !Array.isArray(page.blocks)) return file;
  const blocks = page.blocks.map((block) =>
    isRecord(block) && Array.isArray(block.services)
      ? {
          ...block,
          services: block.services.map((service) =>
            isRecord(service) ? { ...service, size: null } : service,
          ),
        }
      : block,
  );
  return { ...file, page: { ...page, blocks } };
}

/**
 * Format 8 added the network adapters, hidden so that a Page stays as it was, and the unit of
 * sizes. They go before the uptime, as in the migration of the database.
 */
function withoutAdapters(file: Record<string, unknown>) {
  const page = isRecord(file.page) ? file.page : null;
  const settings = isRecord(file.settings) ? file.settings : null;
  if (!page || !settings || !Array.isArray(page.blocks)) return file;
  const hidden = usualFigureChoices
    .filter(({ kind }) => kind === "adapters")
    .map((choice) => ({ ...choice, isShown: false }));
  const blocks = page.blocks.map((block) => {
    if (!isRecord(block) || block.kind !== "server" || !Array.isArray(block.figureChoices)) {
      return block;
    }
    const uptime = block.figureChoices.findIndex(
      (choice) => isRecord(choice) && choice.kind === "uptime",
    );
    const place = uptime < 0 ? block.figureChoices.length : uptime;
    const figureChoices = block.figureChoices.toSpliced(place, 0, ...hidden);
    return { ...block, figureChoices, adapters: [] };
  });
  return {
    ...file,
    page: { ...page, blocks },
    settings: { ...settings, sizeUnit: "automatic" },
  };
}

/** Format 2 gave each element of the Page a Surface of its own, and an image a way to fill. */
function withElementSurfaces(file: Record<string, unknown>) {
  const appearance = isRecord(file.appearance) ? file.appearance : null;
  if (!appearance || !Array.isArray(appearance.themes)) return file;
  const themes = appearance.themes.map((theme) => {
    if (!isRecord(theme)) return theme;
    const { blockSurface, ...rest } = theme;
    const baseSurface = isRecord(blockSurface) ? blockSurface : {};
    const background =
      isRecord(theme.background) &&
      theme.background.kind === "image" &&
      !("fill" in theme.background)
        ? { ...theme.background, fill: "cover" }
        : theme.background;
    return {
      ...rest,
      background,
      headerSurface: "headerSurface" in rest ? rest.headerSurface : baseSurface,
      groupSurface: "groupSurface" in rest ? rest.groupSurface : baseSurface,
      serviceSurface: "serviceSurface" in rest ? rest.serviceSurface : baseSurface,
      serverSurface: "serverSurface" in rest ? rest.serverSurface : baseSurface,
    };
  });
  return { ...file, appearance: { ...appearance, themes } };
}

const olderFigureKinds = figureKinds.filter((kind) => kind !== "adapters");
const olderHiddenFiguresSchema = z.array(z.enum([...olderFigureKinds, "temperature"]));

/**
 * Format 4 gave each figure choices of its own. Before, some were hidden, or all temperatures. It
 * also added the optional heading link, the layout and the use from which memory or a disk is
 * marked.
 */
function withServerChoices(file: Record<string, unknown>) {
  const page = isRecord(file.page) ? file.page : null;
  if (!page || !Array.isArray(page.blocks)) return file;
  const blocks = page.blocks.map((block) => {
    if (!isRecord(block) || block.kind !== "server") return block;
    const { hiddenFigures, ...rest } = block;
    const { data: hidden } = olderHiddenFiguresSchema.safeParse(hiddenFigures);
    if (!hidden) return block;
    const hiddenDetails = hidden.includes("temperature") ? (["temperature"] as const) : [];
    const figureChoices = olderFigureKinds.map((kind) => ({
      kind,
      isShown: !hidden.includes(kind),
      label: "",
      shownAs: null,
      hiddenDetails: hiddenDetails.filter((detail) => figureOptions[kind].details.includes(detail)),
    }));
    return {
      ...rest,
      url: null,
      figureChoices,
      layout: "grid",
      almostFullPercent: usualAlmostFullPercent,
    };
  });
  return { ...file, page: { ...page, blocks } };
}

/** Format 4 also added the choice to collapse a Block, which is off at first. */
function withFixedBlocks(file: Record<string, unknown>) {
  const page = isRecord(file.page) ? file.page : null;
  if (!page || !Array.isArray(page.blocks)) return file;
  const blocks = page.blocks.map((block) =>
    isRecord(block) ? { ...block, isCollapsible: false } : block,
  );
  return { ...file, page: { ...page, blocks } };
}

/** Format 5 added the Integration of a Service, and the time between two questions to it. */
function withoutIntegrations(file: Record<string, unknown>) {
  const page = isRecord(file.page) ? file.page : null;
  const settings = isRecord(file.settings) ? file.settings : null;
  if (!page || !settings || !Array.isArray(page.blocks)) return file;
  const blocks = page.blocks.map((block) =>
    isRecord(block) && Array.isArray(block.services)
      ? {
          ...block,
          services: block.services.map((service) =>
            isRecord(service) ? { ...service, integration: null } : service,
          ),
        }
      : block,
  );
  return {
    ...file,
    page: { ...page, blocks },
    settings: { ...settings, integrationIntervalInSeconds: usualIntegrationIntervalInSeconds },
  };
}

/** Format 6 added the login that some Integrations need in place of a key. */
function withoutCredentials(file: Record<string, unknown>) {
  const page = isRecord(file.page) ? file.page : null;
  if (!page || !Array.isArray(page.blocks)) return file;
  const withNone = (service: unknown) =>
    isRecord(service) && isRecord(service.integration)
      ? { ...service, integration: { ...service.integration, credentials: {} } }
      : service;
  const blocks = page.blocks.map((block) =>
    isRecord(block) && Array.isArray(block.services)
      ? { ...block, services: block.services.map(withNone) }
      : block,
  );
  return { ...file, page: { ...page, blocks } };
}

/** Raise it whenever a Theme changes. See docs/dev/development.md. */
export const themeFileFormat = 2;
/** Room for the largest image, which base64 makes a third longer, and for the rest of the Theme. */
export const maximumThemeFileBytes = 14 * 1024 * 1024;

/**
 * One Theme by itself, with its image in place of an identifier. The format has a name of its own,
 * so that neither this nor an Export is ever taken for the other.
 */
export const themeFileSchema = z.object({
  themeFormat: z.literal(themeFileFormat),
  theme: themeRequestSchema.extend({
    background: z.discriminatedUnion("kind", [
      ...imagelessBackgroundSchemas,
      imageBackgroundSchema.omit({ imageId: true }).extend({
        image: embeddedImageSchema.refine(
          // Exactly the limit of an upload, which the length of base64 alone can miss by two bytes.
          ({ content }) => decodedBytes(content) <= maximumImageBytes,
        ),
      }),
    ]),
  }),
});

const decodedBytes = (base64: string) =>
  (base64.length / 4) * 3 - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);

/** Tells a file from a later version of Varanda from one that is not a Theme at all. */
export function parseThemeFile(
  file: unknown,
): { content: ThemeFile } | { refusal: "theme-file-too-new" | "theme-file-not-accepted" } {
  const { data } = z.object({ themeFormat: z.int() }).safeParse(file);
  if (data && data.themeFormat > themeFileFormat) return { refusal: "theme-file-too-new" };
  // Format 2 added the pattern of a cobogó wall, and a Theme without one is complete.
  const upgraded =
    isRecord(file) && data?.themeFormat === 1 ? { ...file, themeFormat: themeFileFormat } : file;
  const parsed = themeFileSchema.safeParse(upgraded);
  return parsed.success ? { content: parsed.data } : { refusal: "theme-file-not-accepted" };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** How Varanda sees whoever asks, so that the Administrator can tell why a login is required. */
export const visitSchema = z.object({
  /** From where the connection comes, which is the proxy when there is one. */
  address: z.string(),
  verdict: z.enum([
    "open",
    /** From a network that is not on the list. */
    "not-listed",
    /** Through a proxy that is not on the list. */
    "unknown-proxy",
    /** Through a service that brings visits from the internet, such as Cloudflare. */
    "from-internet",
    /** The gateway stands in for whoever is behind it. */
    "hidden-by-gateway",
    /** By a name that anyone could point at this address. */
    "unknown-name",
  ]),
  /** What to add to the list, when that makes sense. */
  suggestion: networkSchema.nullable(),
});

export const errorResponseSchema = z.object({
  error: z.enum([
    "already-set-up",
    "editing-locked",
    "export-not-accepted",
    "export-too-new",
    "icons-unreachable",
    "image-not-accepted",
    "integration-file-not-accepted",
    "integration-file-too-large",
    "integration-file-too-new",
    "integration-in-use",
    "integration-not-accepted",
    "integration-ready-made",
    "integration-too-new",
    "internal-error",
    "invalid-request",
    "network-not-private",
    "not-found",
    "not-logged-in",
    "page-changed",
    "theme-file-not-accepted",
    "theme-file-too-large",
    "theme-file-too-new",
    "theme-in-use",
    "too-many-attempts",
    "weather-unreachable",
    "wrong-password",
    "wrong-setup-code",
  ]),
  /** Names of those that use an Integration, when that is why it cannot be deleted. */
  services: z.array(z.string()).optional(),
});

export type Visit = z.infer<typeof visitSchema>;
export type Access = z.infer<typeof accessSchema>;
export type SetupRequest = z.infer<typeof setupRequestSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type EditingToken = z.infer<typeof editingTokenSchema>;
export type EditingState = z.infer<typeof editingStateSchema>;
export type EditingPasswordRequest = z.infer<typeof editingPasswordRequestSchema>;
export type Icon = z.infer<typeof iconSchema>;
export type IconSearch = z.infer<typeof iconSearchSchema>;
export type Service = z.infer<typeof serviceSchema>;
export type Group = z.infer<typeof groupSchema>;
export type Server = z.infer<typeof serverSchema>;
export type FigureKind = (typeof figureKinds)[number];
export type FigureStyle = (typeof figureStyles)[number];
export type FigureDetail = (typeof figureDetails)[number];
export type FigureChoice = z.infer<typeof figureChoiceSchema>;
export type Figures = z.infer<typeof figuresSchema>;
export type UsageMoment = z.infer<typeof usageMomentSchema>;
export type ServerReport = z.infer<typeof serverReportSchema>;
export type ServerTestRequest = z.infer<typeof serverTestRequestSchema>;
export type ServerTest = z.infer<typeof serverTestSchema>;
export type IntegrationTestRequest = z.infer<typeof integrationTestRequestSchema>;
export type IntegrationDraftTestRequest = z.infer<typeof integrationDraftTestRequestSchema>;
export type Block = z.infer<typeof blockSchema>;
export type Page = z.infer<typeof pageSchema>;
export type Surface = z.infer<typeof surfaceSchema>;
export type BorderStyle = (typeof borderStyles)[number];
export type ShadowKind = (typeof shadowKinds)[number];
export type Header = z.infer<typeof headerSchema>;
export type HeaderPart = Header["parts"][number];
export type HeaderPartKind = HeaderPart["kind"];
export type PageWidth = z.infer<typeof pageWidthSchema>;
export type PageRequest = z.infer<typeof pageRequestSchema>;
export type Statuses = z.infer<typeof statusesSchema>;
export type Status = Statuses["statuses"][number];
export type SearchEngine = z.infer<typeof searchEngineSchema>;
export type City = z.infer<typeof citySchema>;
export type Forecast = z.infer<typeof forecastSchema>;
export type WeatherCondition = (typeof weatherConditions)[number];
export type TemperatureUnit = (typeof temperatureUnits)[number];
export type StatusStyle = (typeof statusStyles)[number];
export type SizeUnit = (typeof sizeUnits)[number];
export type Settings = z.infer<typeof settingsSchema>;
export type ThemeRequest = z.infer<typeof themeRequestSchema>;
export type Theme = z.infer<typeof themeSchema>;
export type GradientStyle = (typeof gradientStyles)[number];
export type ImageFillMode = (typeof imageFillModes)[number];
export type ImageBackground = Extract<ThemeRequest["background"], { kind: "image" }>;
export type ThemeId = z.infer<typeof themeIdSchema>;
export type BuiltInThemeId = (typeof builtInThemeIds)[number];
export type ThemeChange = z.infer<typeof themeChangeSchema>;
export type ThemeChoice = z.infer<typeof themeChoiceSchema>;
export type CustomCode = z.infer<typeof customCodeSchema>[number];
export type Language = z.infer<typeof languageSchema>;
export type Identity = z.infer<typeof identitySchema>;
export type Appearance = z.infer<typeof appearanceSchema>;
export type ImportResult = z.infer<typeof importResultSchema>;
export type Export = z.infer<typeof exportSchema>;
export type ThemeFile = z.infer<typeof themeFileSchema>;
export type ImageType = (typeof imageTypes)[number];
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
export type ErrorCode = ErrorResponse["error"];
