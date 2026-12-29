import { networkSchema } from "@varanda/contract";

/** They are typed as text, one on each line. */
export const networksIn = (text: string) => text.split(/[\s,;]+/).filter(Boolean);

export const invalidNetworksIn = (text: string) =>
  networksIn(text).filter((network) => !networkSchema.safeParse(network).success);

export const withNetwork = (text: string, network: string) =>
  [...networksIn(text), network].join("\n");
