import { BlockList, isIP } from "node:net";
import { isPrivate, tailscaleNetworks } from "@varanda/contract";

const familyOf = (address: string) => (isIP(address) === 6 ? "ipv6" : "ipv4");

/** The form that comparisons use. IPv4 may arrive inside IPv6, and with the name of an interface. */
export const plainAddress = (address: string) =>
  address.replace(/%.*$/, "").replace(/^::ffff:(?=\d+\.)/i, "");

const partsOf = (network: string) => {
  const [address = "", length] = network.split("/");
  return { address, length: Number(length ?? (isIP(address) === 6 ? 128 : 32)) };
};

/** Nothing that is not an address belongs to a network. */
export function belongsTo(networks: string[], address: string) {
  if (!isIP(address)) return false;
  const list = new BlockList();
  for (const network of networks) {
    const { address, length } = partsOf(network);
    list.addSubnet(address, length, familyOf(address));
  }
  return list.check(address, familyOf(address));
}

/** The network an address most likely belongs to. Null for an address of the internet. */
export function likelyNetwork(address: string) {
  const known = [...tailscaleNetworks, "127.0.0.0/8"].find((network) =>
    belongsTo([network], address),
  );
  if (known) return known;
  if (!isPrivate(address)) return null;
  // The usual size at home.
  if (isIP(address) === 4) return `${address.split(".").slice(0, 3).join(".")}.0/24`;
  const [start = ""] = address.split("::");
  const groups = start.split(":");
  return address === "::1" ? address : `${[...groups, "0", "0", "0"].slice(0, 4).join(":")}::/64`;
}
