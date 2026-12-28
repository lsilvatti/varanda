import { startServer } from "./start-server.ts";

/**
 * Development only: whoever opens the page is the Administrator, with no Setup Code or password.
 * It is a separate entry point, not an option, so that no setting can open a real installation.
 * For the same reason it answers this machine alone.
 */
await startServer({
  host: "127.0.0.1",
  adaptAuth: (auth) => ({
    ...auth,
    isSetUp: async () => true,
    isAdministrator: async () => true,
    getAccess: async () => ({ state: "administrator" }),
  }),
});
