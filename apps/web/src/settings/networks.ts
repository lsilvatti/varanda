import { isPrivate, isSameNetwork, maximumNetworks, networkSchema } from "@varanda/contract";

/** A list of networks and the text beside it, which may hold several still to be added. */
export type NetworkList = { listed: string[]; typed: string };

/** Why a network cannot be added. */
export type Refusal = "invalid" | "notPrivate" | "repeated" | "tooMany";

/** Separated by lines, spaces, commas or semicolons. */
export const networksIn = (text: string) => text.split(/[\s,;]+/).filter(Boolean);

/** What saving would send, because text left in the field is not ignored. */
export const networksOf = ({ listed, typed }: NetworkList) => [...listed, ...networksIn(typed)];

export const isListed = (listed: string[], network: string) =>
  listed.some((known) => isSameNetwork(known, network));

function refusalOf(network: string, listed: string[]): Refusal | undefined {
  if (!networkSchema.safeParse(network).success) return "invalid";
  if (!isPrivate(network)) return "notPrivate";
  if (isListed(listed, network)) return "repeated";
  if (listed.length >= maximumNetworks) return "tooMany";
  return undefined;
}

function sortTyped({ listed, typed }: NetworkList) {
  const accepted = [...listed];
  const refused: { network: string; refusal: Refusal }[] = [];
  for (const network of networksIn(typed)) {
    const refusal = refusalOf(network, accepted);
    if (refusal) refused.push({ network, refusal });
    else accepted.push(network);
  }
  return { accepted, refused };
}

/** What was typed goes to the list, except what cannot, which stays to be corrected. */
export function withTypedAdded(list: NetworkList): NetworkList {
  const { accepted, refused } = sortTyped(list);
  return { listed: accepted, typed: refused.map(({ network }) => network).join(" ") };
}

/** What would stay in the field, by the reason. */
export function refusedIn(list: NetworkList) {
  const networks: Partial<Record<Refusal, string[]>> = {};
  for (const { network, refusal } of sortTyped(list).refused) {
    networks[refusal] = [...(networks[refusal] ?? []), network];
  }
  return networks;
}

/** What a network covers: one address, or the first and last of an IPv4 range. */
export type NetworkSpan = "single" | { first: string; last: string };

const formatIPv4 = (bits: bigint) =>
  [24n, 16n, 8n, 0n].map((shift) => Number((bits >> shift) & 255n)).join(".");

/** Explains what a network covers. IPv6 ranges are left out because their limits help nobody. */
export function spanOf(network: string): NetworkSpan | null {
  if (!networkSchema.safeParse(network).success) return null;
  const [address = "", length] = network.split("/");
  if (address.includes(":"))
    return length === undefined || Number(length) === 128 ? "single" : null;
  const prefix = length === undefined ? 32 : Number(length);
  if (prefix === 32) return "single";
  const ip = address.split(".").reduce((bits, octet) => (bits << 8n) | BigInt(octet), 0n);
  const hostBits = BigInt(32 - prefix);
  const first = (ip >> hostBits) << hostBits;
  const last = first | ((1n << hostBits) - 1n);
  return { first: formatIPv4(first), last: formatIPv4(last) };
}
