import type { Access, LoginRequest, SetupRequest } from "@varanda/contract";
import type { Clock } from "../clock.ts";
import { RefusedError } from "../errors.ts";
import { createAttemptLimit } from "./attempt-limit.ts";
import type { AdministratorStore, Passwords, SessionStore } from "./ports.ts";
import { createSessions } from "./sessions.ts";
import { isSameSetupCode } from "./setup-code.ts";

type Dependencies = {
  administrators: AdministratorStore;
  sessionStore: SessionStore;
  passwords: Passwords;
  clock: Clock;
  setupCode: string;
};

export type Auth = ReturnType<typeof createAuth>;

export function createAuth(dependencies: Dependencies) {
  const { administrators, sessionStore, passwords, clock, setupCode } = dependencies;
  const sessions = createSessions(sessionStore, clock);
  const loginAttempts = createAttemptLimit(clock);

  const isSetUp = async () => (await administrators.findPasswordHash()) !== undefined;

  const isAdministrator = async (token: string | undefined) =>
    token !== undefined && (await sessions.isActive(token));

  return {
    isSetUp,
    isAdministrator,

    /** What the login alone says, without the Open Networks. */
    async getState(token: string | undefined): Promise<Access["state"]> {
      if (!(await isSetUp())) return "needs-setup";
      return (await isAdministrator(token)) ? "administrator" : "logged-out";
    },

    /** Creates the Administrator and returns the token of their first session. */
    async setUp(request: SetupRequest) {
      if (await isSetUp()) throw new RefusedError("already-set-up");
      if (!isSameSetupCode(request.setupCode, setupCode)) {
        throw new RefusedError("wrong-setup-code");
      }
      const passwordHash = await passwords.hash(request.password);
      if (!(await administrators.create({ passwordHash, createdAt: clock() }))) {
        throw new RefusedError("already-set-up");
      }
      return sessions.start();
    },

    /** Returns the token of a new session. Attempts are counted for each caller. */
    async logIn({ password }: LoginRequest, caller: string) {
      const retryAfterSeconds = loginAttempts.register(caller);
      if (retryAfterSeconds > 0) throw new RefusedError("too-many-attempts", { retryAfterSeconds });

      const passwordHash = await administrators.findPasswordHash();
      if (!passwordHash || !(await passwords.verify(password, passwordHash))) {
        throw new RefusedError("wrong-password");
      }
      loginAttempts.reset(caller);
      return sessions.start();
    },

    async logOut(token: string | undefined) {
      if (token) await sessions.end(token);
    },
  };
}

type ResetDependencies = Pick<Dependencies, "administrators" | "sessionStore" | "passwords">;

/** Also ends every session, and makes it the Editing Password again. Returns false when there is no Administrator. */
export async function resetPassword(dependencies: ResetDependencies, password: string) {
  const { administrators, sessionStore, passwords } = dependencies;
  const isReplaced = await administrators.replacePasswordHash(await passwords.hash(password));
  await sessionStore.removeAll();
  return isReplaced;
}
