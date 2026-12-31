import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const port = 3100;

// Workers load this file again, so the folder is passed on to them through the environment.
process.env.E2E_DIRECTORY ??= mkdtempSync(join(tmpdir(), "varanda-e2e-"));
const directory = process.env.E2E_DIRECTORY;
export const serverLogPath = join(directory, "server.log");

export default defineConfig({
  testDir: "e2e",
  // The tests share one installation, which can only be set up once.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    // Positions and colors are measured at once, not on their way. motion.spec.ts turns it back on.
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    { name: "first-visit", testMatch: "first-visit.spec.ts", use: devices["Desktop Chrome"] },
    {
      name: "chromium",
      testIgnore: "first-visit.spec.ts",
      dependencies: ["first-visit"],
      use: devices["Desktop Chrome"],
    },
  ],
  webServer: {
    command: `pnpm build && pnpm start > "${serverLogPath}"`,
    url: `http://localhost:${port}/api/health`,
    env: { PORT: String(port), DATA_DIR: join(directory, "data") },
  },
});
