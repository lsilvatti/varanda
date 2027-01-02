import type { Session, SessionStore } from "./ports.ts";

/** For what need not outlive the process. Restarting only asks for the password again. */
export function createMemorySessions(): SessionStore {
  const sessions = new Map<string, Session>();
  return {
    async add(session) {
      sessions.set(session.tokenHash, session);
    },
    find: async (tokenHash) => sessions.get(tokenHash),
    async extend(tokenHash, expiresAt) {
      const session = sessions.get(tokenHash);
      if (session) sessions.set(tokenHash, { ...session, expiresAt });
    },
    async remove(tokenHash) {
      sessions.delete(tokenHash);
    },
    async removeExpired(now) {
      for (const [tokenHash, { expiresAt }] of sessions) {
        if (expiresAt <= now) sessions.delete(tokenHash);
      }
    },
    async removeAll() {
      sessions.clear();
    },
  };
}
