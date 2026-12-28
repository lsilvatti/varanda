import { hash, randomBytes } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import type { AppDatabase } from "../database/open-database.ts";
import { session } from "../database/schema.ts";

const day = 24 * 60 * 60 * 1000;
const idleLifetime = 30 * day;
export const maximumLifetime = 90 * day;

export function startSession(database: AppDatabase) {
  const now = new Date();
  database.delete(session).where(lte(session.expiresAt, now)).run();

  const token = randomBytes(32).toString("base64url");
  database
    .insert(session)
    .values({ tokenHash: digest(token), createdAt: now, expiresAt: expiryFrom(now, now) })
    .run();
  return token;
}

export function isSessionActive(database: AppDatabase, token: string) {
  const now = new Date();
  const isThisSession = eq(session.tokenHash, digest(token));
  const found = database
    .select()
    .from(session)
    .where(and(isThisSession, gt(session.expiresAt, now)))
    .get();
  if (!found) return false;

  const expiresAt = expiryFrom(now, found.createdAt);
  // Extended at most once a day, to spare SD cards a write on every request.
  if (expiresAt.getTime() - found.expiresAt.getTime() >= day) {
    database.update(session).set({ expiresAt }).where(isThisSession).run();
  }
  return true;
}

export function endSession(database: AppDatabase, token: string) {
  database
    .delete(session)
    .where(eq(session.tokenHash, digest(token)))
    .run();
}

const expiryFrom = (now: Date, createdAt: Date) =>
  new Date(Math.min(now.getTime() + idleLifetime, createdAt.getTime() + maximumLifetime));

const digest = (token: string) => hash("sha256", token);
