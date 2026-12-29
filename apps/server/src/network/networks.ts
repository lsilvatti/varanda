import { BlockList, isIP } from "node:net";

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

const tailscale = ["100.64.0.0/10", "fd7a:115c:a1e0::/48"];

/** Not reachable from the internet by themselves. */
const privateNetworks = [
  "10.0.0.0/8",
  "172.16.0.0/12",
  "192.168.0.0/16",
  "169.254.0.0/16",
  "127.0.0.0/8",
  ...tailscale,
  "::1/128",
  "fc00::/7",
  "fe80::/10",
];

/** Whether all of it is private. A range can start in a private one and go beyond it. */
export const isPrivate = (network: string) => {
  const { address, length } = partsOf(network);
  return privateNetworks.some(
    (known) => belongsTo([known], address) && length >= partsOf(known).length,
  );
};

/** The network an address most likely belongs to. Null for an address of the internet. */
export function likelyNetwork(address: string) {
  const known = [...tailscale, "127.0.0.0/8"].find((network) => belongsTo([network], address));
  if (known) return known;
  if (!isPrivate(address)) return null;
  // The usual size at home.
  if (isIP(address) === 4) return `${address.split(".").slice(0, 3).join(".")}.0/24`;
  const [start = ""] = address.split("::");
  const groups = start.split(":");
  return address === "::1" ? address : `${[...groups, "0", "0", "0"].slice(0, 4).join(":")}::/64`;
}
