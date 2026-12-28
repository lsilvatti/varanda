import type { CustomCode } from "@varanda/contract";
import { asc, eq } from "drizzle-orm";
import type { Transaction } from "./open-database.ts";
import { customCode } from "./schema.ts";

type Language = (typeof customCode.$inferSelect)["language"];

export const readCustomCode = (transaction: Transaction, language: Language): CustomCode[] =>
  transaction
    .select({ name: customCode.name, content: customCode.content })
    .from(customCode)
    .where(eq(customCode.language, language))
    .orderBy(asc(customCode.position))
    .all();

export function writeCustomCode(transaction: Transaction, language: Language, codes: CustomCode[]) {
  transaction.delete(customCode).where(eq(customCode.language, language)).run();
  if (codes.length === 0) return;
  const rows = codes.map((code, position) => ({ ...code, language, position }));
  transaction.insert(customCode).values(rows).run();
}
