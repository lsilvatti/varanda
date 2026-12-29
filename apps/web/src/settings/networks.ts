import { maximumNetworks, networkSchema } from "@varanda/contract";

/** They are typed as text, one on each line. */
export const networksIn = (text: string) => text.split(/[\s,;]+/).filter(Boolean);

export const invalidNetworksIn = (text: string) =>
  networksIn(text).filter((network) => !networkSchema.safeParse(network).success);

/** Why the server would refuse what was typed, if it would. */
export function networksProblem(text: string) {
  const invalid = invalidNetworksIn(text);
  if (invalid.length > 0) return { kind: "invalid" as const, networks: invalid.join(", ") };
  const total = networksIn(text).length;
  if (total > maximumNetworks) return { kind: "tooMany" as const, maximumNetworks, total };
  return undefined;
}

export const withNetwork = (text: string, network: string) =>
  [...networksIn(text), network].join("\n");
