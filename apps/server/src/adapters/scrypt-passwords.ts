import { randomBytes, type ScryptOptions, scrypt, timingSafeEqual } from "node:crypto";
import type { Passwords } from "../auth/ports.ts";

// An OWASP-recommended setting that needs 32 MiB per hash, which suits small servers.
const current = { N: 2 ** 15, r: 8, p: 3 };
const keyLength = 32;

export const scryptPasswords: Passwords = { hash: hashPassword, verify: verifyPassword };

/** The parameters are stored with the hash, so they can be raised later without breaking logins. */
async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, current);
  const { N, r, p } = current;
  return ["scrypt", N, r, p, salt.toString("base64"), key.toString("base64")].join("$");
}

async function verifyPassword(password: string, stored: string) {
  const [algorithm, N, r, p, salt, key] = stored.split("$");
  if (algorithm !== "scrypt" || !salt || !key) throw new Error("Unknown password hash format");

  const expected = Buffer.from(key, "base64");
  const parameters = { N: Number(N), r: Number(r), p: Number(p) };
  const actual = await deriveKey(password, Buffer.from(salt, "base64"), parameters);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function deriveKey(
  password: string,
  salt: Buffer,
  parameters: { N: number; r: number; p: number },
) {
  const options: ScryptOptions = { ...parameters, maxmem: 256 * parameters.N * parameters.r };
  return new Promise<Buffer>((resolve, reject) => {
    // Normalized so that accents match no matter which keyboard produced them.
    scrypt(password.normalize("NFKC"), salt, keyLength, options, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}
