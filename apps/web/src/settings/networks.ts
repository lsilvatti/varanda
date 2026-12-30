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
