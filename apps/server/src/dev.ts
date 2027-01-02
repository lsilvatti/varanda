import { startServer } from "./start-server.ts";

let isLoggedIn = true;

/**
 * Development only: whoever opens the page is the Administrator, with no Setup Code or password.
 * After logging out they are not, unless 127.0.0.0/8 is an Open Network. Any password logs in again,
 * and any password unlocks editing.
 * It is a separate entry point, not an option, so that no setting can open a real installation.
 * For the same reason it answers this machine alone.
 */
await startServer({
  host: "127.0.0.1",
  adaptAuth: (auth) => ({
    ...auth,
    isSetUp: async () => true,
    isAdministrator: async () => isLoggedIn,
    getState: async () => (isLoggedIn ? "administrator" : "logged-out"),
    async logIn() {
      isLoggedIn = true;
      return "development";
    },
    async logOut() {
      isLoggedIn = false;
    },
  }),
  adaptEditing: (editing) => ({
    ...editing,
    unlock: async () => "development",
    isUnlocked: async (token) => token !== undefined,
  }),
});
