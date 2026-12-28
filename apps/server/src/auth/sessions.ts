import { hash, randomBytes } from "node:crypto";
import type { Clock } from "../clock.ts";
import type { SessionStore } from "./ports.ts";

const day = 24 * 60 * 60 * 1000;
const idleLifetime = 30 * day;
export const maximumSessionLifetime = 90 * day;

export function createSessions(store: SessionStore, now: Clock) {
  return {
    /** Returns the token that identifies the session. Only its hash is stored. */
    async start() {
      const createdAt = now();
      await store.removeExpired(createdAt);

      const token = randomBytes(32).toString("base64url");
      const expiresAt = expiryFrom(createdAt, createdAt);
      await store.add({ tokenHash: digest(token), createdAt, expiresAt });
      return token;
    },

    async isActive(token: string) {
      const session = await store.find(digest(token));
      if (!session || session.expiresAt <= now()) return false;

      const expiresAt = expiryFrom(now(), session.createdAt);
      // Extended at most once a day, to spare SD cards a write on every request.
      if (expiresAt.getTime() - session.expiresAt.getTime() >= day) {
        await store.extend(session.tokenHash, expiresAt);
      }
      return true;
    },

    end: (token: string) => store.remove(digest(token)),
  };
}

const expiryFrom = (now: Date, createdAt: Date) =>
  new Date(Math.min(now.getTime() + idleLifetime, createdAt.getTime() + maximumSessionLifetime));

const digest = (token: string) => hash("sha256", token);
