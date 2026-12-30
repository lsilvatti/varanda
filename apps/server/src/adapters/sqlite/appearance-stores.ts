import { type Appearance, defaultIdentity, type Theme, themeSchema } from "@varanda/contract";
import { asc, notInArray, sql } from "drizzle-orm";
import { defaultChoice } from "../../appearance/appearance.ts";
import type { AppearanceStore } from "../../appearance/ports.ts";
import { readCustomCode, writeCustomCode } from "./custom-code.ts";
import { deletingReplacedImages } from "./image-store.ts";
import type { AppDatabase, Transaction } from "./open-database.ts";
import { identity, theme, themeChange, themeChoice } from "./schema.ts";

export function createAppearanceStore(database: AppDatabase): AppearanceStore {
  return {
    async read() {
      return database.transaction(readAppearance);
    },
    async update(change) {
      return database.transaction(
        (transaction) => {
          const appearance = change(readAppearance(transaction));
          deletingReplacedImages(transaction, () => writeAppearance(transaction, appearance));
          return appearance;
        },
        { behavior: "immediate" },
      );
    },
  };
}

export function readAppearance(transaction: Transaction): Appearance {
  const savedIdentity = transaction
    .select({
      language: identity.language,
      name: identity.name,
      logoId: identity.logoId,
      faviconId: identity.faviconId,
    })
    .from(identity)
    .get();
  const themes = transaction.select().from(theme).orderBy(sql`rowid`).all().map(toTheme);
  return {
    identity: savedIdentity ?? defaultIdentity,
    customCss: readCustomCode(transaction, "css"),
    choice: readChoice(transaction) ?? defaultChoice,
    themes,
  };
}

function readChoice(transaction: Transaction) {
  const saved = transaction.select().from(themeChoice).get();
  if (!saved) return undefined;
  const { id: _id, ...choice } = saved;
  const changes = transaction.select().from(themeChange).orderBy(asc(themeChange.startsAt)).all();
  return { ...choice, changes };
}

function toTheme(row: typeof theme.$inferSelect): Theme {
  const {
    backgroundKind: kind,
    backgroundColor: color,
    backgroundOptions: options,
    imageId,
    blockSurface: _legacyBlockSurface,
    ...values
  } = row;
  const background =
    kind === "image"
      ? { kind, imageId, fill: "cover", ...options, ...(color ? { color } : {}) }
      : kind === "gradient"
        ? { kind, ...options }
        : kind === "cobogo"
          ? { kind, color, ...options }
          : { kind, color };
  // Parsed, because the columns alone do not say which of them goes with each kind.
  return themeSchema.parse({ ...values, background });
}

export function writeAppearance(transaction: Transaction, appearance: Appearance) {
  const { choice, themes } = appearance;
  transaction
    .insert(identity)
    .values(appearance.identity)
    .onConflictDoUpdate({ target: identity.id, set: appearance.identity })
    .run();
  const { changes, ...values } = choice;
  writeCustomCode(transaction, "css", appearance.customCss);
  transaction
    .insert(themeChoice)
    .values(values)
    .onConflictDoUpdate({ target: themeChoice.id, set: values })
    .run();
  transaction.delete(themeChange).run();
  transaction.insert(themeChange).values(changes).run();
  for (const { id, background, ...details } of themes) {
    const backgroundOptions =
      background.kind === "cobogo"
        ? background.openingColors
          ? { openingColors: background.openingColors }
          : null
        : background.kind === "gradient"
          ? {
              style: background.style,
              angleInDegrees: background.angleInDegrees,
              colors: background.colors,
            }
          : background.kind === "image"
            ? { fill: background.fill, overlay: background.overlay }
            : null;
    const values = {
      ...details,
      blockSurface: {},
      backgroundKind: background.kind,
      backgroundColor:
        background.kind === "gradient"
          ? null
          : background.kind === "image"
            ? (background.color ?? null)
            : background.color,
      backgroundOptions,
      imageId: background.kind === "image" ? background.imageId : null,
    };
    transaction
      .insert(theme)
      .values({ id, ...values })
      .onConflictDoUpdate({ target: theme.id, set: values })
      .run();
  }
  const themeIds = themes.map(({ id }) => id);
  transaction.delete(theme).where(notInArray(theme.id, themeIds)).run();
}
