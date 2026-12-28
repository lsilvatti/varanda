import { type Appearance, defaultIdentity, type Theme, themeSchema } from "@varanda/contract";
import { asc, eq, notInArray, sql } from "drizzle-orm";
import { defaultChoice } from "../../appearance/appearance.ts";
import type { AppearanceStore, ImageStore } from "../../appearance/ports.ts";
import type { AppDatabase } from "./open-database.ts";
import { customCss, identity, image, theme, themeChange, themeChoice } from "./schema.ts";

type Transaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

export function createAppearanceStore(database: AppDatabase): AppearanceStore {
  return {
    async read() {
      return database.transaction(readAppearance);
    },
    async update(change) {
      return database.transaction(
        (transaction) => {
          const appearance = change(readAppearance(transaction));
          writeAppearance(transaction, appearance);
          return appearance;
        },
        { behavior: "immediate" },
      );
    },
  };
}

export function createImageStore(database: AppDatabase): ImageStore {
  return {
    async add(id, { type, content }) {
      database
        .insert(image)
        .values({ id, type, content: Buffer.from(content) })
        .run();
    },
    async find(id) {
      return database
        .select({ type: image.type, content: image.content })
        .from(image)
        .where(eq(image.id, id))
        .get();
    },
  };
}

function readAppearance(transaction: Transaction): Appearance {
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
    customCss: transaction.select().from(customCss).get()?.content ?? "",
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
  const { backgroundKind: kind, backgroundColor: color, imageId, ...values } = row;
  // Parsed, because the columns alone do not say which of them goes with each kind.
  return themeSchema.parse({ ...values, background: { kind, color, imageId } });
}

function writeAppearance(transaction: Transaction, appearance: Appearance) {
  const { choice, themes } = appearance;
  transaction
    .insert(identity)
    .values(appearance.identity)
    .onConflictDoUpdate({ target: identity.id, set: appearance.identity })
    .run();
  const { changes, ...values } = choice;
  const css = { content: appearance.customCss };
  transaction
    .insert(customCss)
    .values(css)
    .onConflictDoUpdate({ target: customCss.id, set: css })
    .run();
  transaction
    .insert(themeChoice)
    .values(values)
    .onConflictDoUpdate({ target: themeChoice.id, set: values })
    .run();
  transaction.delete(themeChange).run();
  transaction.insert(themeChange).values(changes).run();
  for (const { id, background, ...details } of themes) {
    const values = {
      ...details,
      backgroundKind: background.kind,
      backgroundColor: background.kind === "image" ? null : background.color,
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
  deleteUnusedImages(transaction, appearance);
}

function deleteUnusedImages(transaction: Transaction, { identity, themes }: Appearance) {
  const used = [
    identity.logoId,
    identity.faviconId,
    ...themes.map(({ background }) => (background.kind === "image" ? background.imageId : null)),
  ];
  const usedIds = used.filter((id) => id !== null);
  transaction.delete(image).where(notInArray(image.id, usedIds)).run();
}
