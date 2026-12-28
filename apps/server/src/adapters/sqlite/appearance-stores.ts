import { type Appearance, type Theme, themeSchema } from "@varanda/contract";
import { asc, eq, isNotNull, notInArray, sql } from "drizzle-orm";
import { defaultChoice } from "../../appearance/appearance.ts";
import type { AppearanceStore, ImageStore } from "../../appearance/ports.ts";
import type { AppDatabase } from "./open-database.ts";
import { image, theme, themeChange, themeChoice } from "./schema.ts";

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
  const saved = transaction.select().from(themeChoice).get();
  const themes = transaction.select().from(theme).orderBy(sql`rowid`).all();
  if (!saved) return { choice: defaultChoice, themes: themes.map(toTheme) };
  const { id: _id, ...choice } = saved;
  const changes = transaction.select().from(themeChange).orderBy(asc(themeChange.startsAt)).all();
  return { choice: { ...choice, changes }, themes: themes.map(toTheme) };
}

function toTheme(row: typeof theme.$inferSelect): Theme {
  const { backgroundKind: kind, backgroundColor: color, imageId, ...values } = row;
  // Parsed, because the columns alone do not say which of them goes with each kind.
  return themeSchema.parse({ ...values, background: { kind, color, imageId } });
}

function writeAppearance(transaction: Transaction, { choice, themes }: Appearance) {
  const { changes, ...values } = choice;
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
  const usedImages = transaction
    .select({ id: theme.imageId })
    .from(theme)
    .where(isNotNull(theme.imageId));
  transaction.delete(image).where(notInArray(image.id, usedImages)).run();
}
