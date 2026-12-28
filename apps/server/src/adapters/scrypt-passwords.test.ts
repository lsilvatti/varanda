import { expect, test } from "vitest";
import { scryptPasswords } from "./scrypt-passwords.ts";

test("verifies only the password that was hashed, and never repeats a hash", async () => {
  const [hash, otherHash] = await Promise.all([
    scryptPasswords.hash("senha com acentuação"),
    scryptPasswords.hash("senha com acentuação"),
  ]);

  expect(hash).not.toBe(otherHash);
  // The same letters typed on a keyboard that sends accents separately.
  expect(await scryptPasswords.verify("senha com acentuação".normalize("NFD"), hash)).toBe(true);
  expect(await scryptPasswords.verify("another password", hash)).toBe(false);
});
