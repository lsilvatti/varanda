import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { minimumPasswordLength, newPasswordSchema } from "@varanda/contract";
import { hasAdministrator, resetPassword } from "./auth/administrator.ts";
import { readConfig } from "./config.ts";
import { openDatabase } from "./database/open-database.ts";

const database = openDatabase({ dataDirectory: readConfig(process.env).dataDirectory });

try {
  if (!hasAdministrator(database)) {
    fail("This installation has not been set up yet. Open Varanda in the browser to set it up.");
  } else {
    const password = newPasswordSchema.safeParse(await askForPassword());
    if (!password.success) {
      fail(`The password must have between ${minimumPasswordLength} and 128 characters.`);
    } else {
      await resetPassword(database, password.data);
      console.log("Password changed. Every session was logged out.");
    }
  }
} finally {
  database.$client.close();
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
