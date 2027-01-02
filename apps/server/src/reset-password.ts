import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { minimumPasswordLength, newPasswordSchema } from "@varanda/contract";
import { scryptPasswords } from "./adapters/scrypt-passwords.ts";
import { openSqliteStorage } from "./adapters/sqlite/storage.ts";
import { resetPassword } from "./auth/auth.ts";
import { readConfig } from "./config.ts";

const storage = openSqliteStorage(readConfig(process.env).dataDirectory);

try {
  if (!(await storage.administrators.findPasswordHash())) {
    fail("This installation has not been set up yet. Open Varanda in the browser to set it up.");
  } else {
    const password = newPasswordSchema.safeParse(await askForPassword());
    if (!password.success) {
      fail(`The password must have between ${minimumPasswordLength} and 128 characters.`);
    } else {
      await resetPassword({ ...storage, passwords: scryptPasswords }, password.data);
      console.log("Password changed, for the login and for editing. Every session was logged out.");
    }
  }
} finally {
  storage.close();
}

function fail(message: string) {
  console.error(message);
  process.exitCode = 1;
}

async function askForPassword() {
  process.stdout.write("New password (it will not be shown): ");
  const hidden = new Writable({ write: (_chunk, _encoding, done) => done() });
  const prompt = createInterface({
    input: process.stdin,
    output: hidden,
    terminal: process.stdin.isTTY,
  });
  try {
    return await prompt.question("");
  } finally {
    prompt.close();
    process.stdout.write("\n");
  }
}
