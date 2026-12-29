import { readFile } from "node:fs/promises";
import type { ReadGateways } from "../network/ports.ts";

/** Asks Linux, where the image runs. Elsewhere there is no such file, and no container either. */
export const readGateways: ReadGateways = async () =>
  gatewaysIn(await readFile("/proc/net/route", "utf8").catch(() => ""));

/** Each address is written backwards, in hexadecimal: 010012AC is 172.18.0.1. */
export const gatewaysIn = (routes: string) =>
  routes
    .split("\n")
    .slice(1)
    .map((line) => line.trim().split(/\s+/)[2] ?? "")
    .filter((gateway) => /^[0-9A-F]{8}$/i.test(gateway) && gateway !== "00000000")
    .map((gateway) => Array.from(Buffer.from(gateway, "hex").reverse()).join("."));
