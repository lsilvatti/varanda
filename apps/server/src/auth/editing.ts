import type { EditingPasswordRequest } from "@varanda/contract";
import type { Clock } from "../clock.ts";
import { RefusedError } from "../errors.ts";
import { createAttemptLimit } from "./attempt-limit.ts";
import { createMemorySessions } from "./memory-sessions.ts";
import type { AdministratorStore, Passwords } from "./ports.ts";
import { createSessions } from "./sessions.ts";

type Dependencies = { administrators: AdministratorStore; passwords: Passwords; clock: Clock };

export type Editing = ReturnType<typeof createEditing>;

/**
 * Seeing the Page and changing it are apart: changing it asks for the Editing Password, also from
 * whoever logged in and on an Open Network.
 */
export function createEditing({ administrators, passwords, clock }: Dependencies) {
  const store = createMemorySessions();
  const unlocked = createSessions(store, clock);
  const attempts = createAttemptLimit(clock);

  const findExpected = async () =>
    (await administrators.findEditingPasswordHash()) ?? (await administrators.findPasswordHash());

  /** The command that resets the password runs in another process, and must lock editing too. */
  let unlockedWith: string | undefined;
  async function lockWhenReplaced() {
    const expected = await findExpected();
    if (expected !== unlockedWith) await store.removeAll();
    unlockedWith = expected;
  }

  /** Attempts are counted for each caller, apart from those to log in. */
  async function verify(password: string, caller: string) {
    const retryAfterSeconds = attempts.register(caller);
    if (retryAfterSeconds > 0) throw new RefusedError("too-many-attempts", { retryAfterSeconds });
    const expected = await findExpected();
    if (!expected || !(await passwords.verify(password, expected))) {
      throw new RefusedError("wrong-password");
    }
    attempts.reset(caller);
  }

  return {
    /** Returns the token that the browser keeps until the page is closed. */
    async unlock(password: string, caller: string) {
      await verify(password, caller);
      await lockWhenReplaced();
      return unlocked.start();
    },

    async isUnlocked(token: string | undefined) {
      if (!token) return false;
      await lockWhenReplaced();
      return unlocked.isActive(token);
    },

    async lock(token: string | undefined) {
      if (token) await unlocked.end(token);
    },

    /** False while it is the one of the login. */
    hasOwnPassword: async () => (await administrators.findEditingPasswordHash()) !== undefined,

    /** Locks every browser, and returns a new token for the one that asked. */
    async changePassword(request: EditingPasswordRequest, caller: string) {
      const { currentPassword, newPassword } = request;
      await verify(currentPassword, caller);
      await administrators.replaceEditingPasswordHash(
        newPassword === null ? null : await passwords.hash(newPassword),
      );
      // Also when it stays the same one.
      await store.removeAll();
      await lockWhenReplaced();
      return unlocked.start();
    },
  };
}
