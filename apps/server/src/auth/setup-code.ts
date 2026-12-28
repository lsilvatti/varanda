import { hash, randomInt, timingSafeEqual } from "node:crypto";

// Leaves out characters that are easily confused, such as 0 and O.
const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function createSetupCode() {
  const group = () =>
    Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return [group(), group(), group()].join("-");
}

export function isSameSetupCode(typed: string, expected: string) {
  return timingSafeEqual(digest(typed), digest(expected));
}

const digest = (code: string) =>
  hash("sha256", code.toUpperCase().replaceAll(/[^A-Z0-9]/g, ""), "buffer");
