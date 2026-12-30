// Written by hand because the browser has nothing like the `BlockList` of Node.

/** An address as one number of 128 bits, or a range as the bits all of its addresses start with. */
type Range = { bits: bigint; length: number };

export const tailscaleNetworks = ["100.64.0.0/10", "fd7a:115c:a1e0::/48"];

/** Not reachable from the internet by themselves. */
const privateNetworks = [
  "10.0.0.0/8",
  "172.16.0.0/12",
  "192.168.0.0/16",
  "169.254.0.0/16",
  "127.0.0.0/8",
  ...tailscaleNetworks,
  "::1/128",
  "fc00::/7",
  "fe80::/10",
];

/** Whether all of it is private. A range can start in a private one and go beyond it. */
export function isPrivate(network: string) {
  const range = rangeOf(network);
  return range !== null && privateRanges.some((known) => contains(known, range));
}

/** Whether both have the same addresses, however each is written. */
export function isSameNetwork(one: string, other: string) {
  const [first, second] = [rangeOf(one), rangeOf(other)];
  return first !== null && second !== null && contains(first, second) && contains(second, first);
}

const contains = (outer: Range, inner: Range) => {
  const ignored = BigInt(128 - outer.length);
  return inner.length >= outer.length && inner.bits >> ignored === outer.bits >> ignored;
};

/** Null for anything that is not an address or a range. */
function rangeOf(network: string): Range | null {
  const [address = "", length, ...rest] = network.split("/");
  const isIPv4 = !address.includes(":");
  // IPv4 takes the place it has inside IPv6, so that both ways of writing it are the same range.
  const groups = groupsOf(isIPv4 ? `::ffff:${address}` : address);
  const ownBits = isIPv4 ? 32 : 128;
  if (!groups || rest.length > 0 || (length !== undefined && !/^\d{1,3}$/.test(length)))
    return null;
  const ownLength = Number(length ?? ownBits);
  if (ownLength > ownBits) return null;
  return {
    bits: groups.reduce((bits, group) => (bits << 16n) | BigInt(group), 0n),
    length: 128 - ownBits + ownLength,
  };
}

/** The eight numbers of an IPv6 address, of which "::" leaves out those that are zero. */
function groupsOf(address: string) {
  const [start = "", end, ...rest] = withoutIPv4(address).split("::");
  const before = start ? start.split(":") : [];
  const after = end ? end.split(":") : [];
  const missing = 8 - before.length - after.length;
  if (rest.length > 0 || (end === undefined ? missing !== 0 : missing < 1)) return null;
  const groups = [...before, ...Array<string>(missing).fill("0"), ...after];
  return groups.every((group) => /^[0-9a-f]{1,4}$/i.test(group))
    ? groups.map((group) => Number.parseInt(group, 16))
    : null;
}

/** The last two groups can be written as IPv4. One that is not valid is left, and refused later. */
const withoutIPv4 = (address: string) =>
  address.replace(/(?<=:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (text, ...found) => {
    const bytes: string[] = found.slice(0, 4);
    if (!bytes.every((byte) => /^(0|[1-9]\d{0,2})$/.test(byte) && Number(byte) <= 255)) return text;
    const [a = 0, b = 0, c = 0, d = 0] = bytes.map(Number);
    return `${(a * 256 + b).toString(16)}:${(c * 256 + d).toString(16)}`;
  });

const privateRanges = privateNetworks.map(rangeOf).filter((range) => range !== null);
