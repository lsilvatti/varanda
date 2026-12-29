import { isIP } from "node:net";
import type { Settings, Visit } from "@varanda/contract";
import { RefusedError } from "../errors.ts";
import type { SettingsStore } from "../settings/ports.ts";
import { readSettings } from "../settings/settings.ts";
import { belongsTo, isPrivate, likelyNetwork } from "./networks.ts";
import type { ReadGateways } from "./ports.ts";

/** What a request says about where it comes from. */
export type Origin = {
  /** The other end of the connection. The only part that cannot be made up. */
  address: string;
  /** Whether anything says that it was passed on. */
  isForwarded: boolean;
  /** Every address it says it came through. */
  forwardedFor: string[];
  /** Whether it carries the mark of a service that brings visits from the internet. */
  isFromInternet: boolean;
  /** The name or address it was sent to, without the port. */
  host: string;
};

type Lists = Pick<Settings, "openNetworks" | "trustedProxies"> & { gateways: string[] };

/** In doubt, whoever asks has to log in. */
export function judge(origin: Origin, lists: Lists): Visit {
  const { address, isForwarded, forwardedFor, isFromInternet, host } = origin;
  const { openNetworks, trustedProxies, gateways } = lists;
  const visit = (verdict: Visit["verdict"], suggestion: string | null = null): Visit => ({
    address,
    verdict,
    suggestion,
  });
  const isProxy = (address: string) => belongsTo(trustedProxies, address);
  const isOpen = (address: string) => belongsTo(openNetworks, address);

  // Even through a trusted proxy, which could have been told a false address.
  if (isFromInternet) return visit("from-internet");

  if (isForwarded) {
    if (!isProxy(address)) return visit("unknown-proxy", isPrivate(address) ? address : null);
    const people = forwardedFor.filter((address) => !isProxy(address));
    const stranger = people.find((address) => !isOpen(address));
    if (stranger !== undefined) return visit("not-listed", likelyNetwork(stranger));
    if (people.some((address) => gateways.includes(address))) return visit("hidden-by-gateway");
    return visit(people.length > 0 ? "open" : "not-listed");
  }

  // Expected to say on behalf of whom it asks.
  if (isProxy(address)) return visit("not-listed");
  if (gateways.includes(address)) return visit("hidden-by-gateway");
  if (!isOpen(address)) return visit("not-listed", likelyNetwork(address));
  return visit(isLocalName(host) ? "open" : "unknown-name");
}

/**
 * Another site can point its own name at a private address, and then read what the browser of
 * someone at home receives from there. It cannot do so with an address or with a local name.
 */
const isLocalName = (host: string) =>
  isIP(host) !== 0 ||
  !host.includes(".") ||
  /\.(local|localhost|lan|home|internal|intranet|home\.arpa|ts\.net)$/i.test(host);

type Dependencies = { settingsStore: SettingsStore; readGateways: ReadGateways };

export type Visits = ReturnType<typeof createVisits>;

export const createVisits = ({ settingsStore, readGateways }: Dependencies) => ({
  async judge(origin: Origin): Promise<Visit> {
    const settings = await readSettings(settingsStore);
    return judge(origin, { ...settings, gateways: await readGateways() });
  },
});

/** An open range of the internet would be a public Page, which Varanda does not offer. */
export function requirePrivateNetworks({ openNetworks, trustedProxies }: Settings) {
  if (![...openNetworks, ...trustedProxies].every(isPrivate)) {
    throw new RefusedError("network-not-private");
  }
}
