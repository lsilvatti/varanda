import { expect, test } from "vitest";
import { judge, nameCaller, type Origin } from "./visits.ts";

const lists = {
  openNetworks: ["192.168.1.0/24", "100.64.0.0/10", "172.18.0.0/16"],
  trustedProxies: ["172.18.0.3"],
  gateways: ["172.18.0.1"],
};
const direct: Origin = {
  address: "192.168.1.20",
  isForwarded: false,
  forwardedFor: [],
  isFromInternet: false,
  host: "192.168.1.10",
};
const throughProxy = (...forwardedFor: string[]): Partial<Origin> => ({
  address: "172.18.0.3",
  isForwarded: true,
  forwardedFor,
  host: "varanda.example.com",
});

test.each<[string, Partial<Origin>]>([
  ["at home", {}],
  ["on Tailscale", { address: "100.101.102.103", host: "nas.tail1234.ts.net" }],
  ["by a local name", { host: "nas" }],
  ["at home, through the proxy", throughProxy("192.168.1.20")],
  ["at home, through the proxy, which says it twice", throughProxy("192.168.1.20", "192.168.1.20")],
])("opens for someone %s", (_who, values) => {
  expect(judge({ ...direct, ...values }, lists).verdict).toBe("open");
});

test.each<[string, Partial<Origin>, string]>([
  ["from the internet", { address: "203.0.113.9" }, "not-listed"],
  ["from another network of the house", { address: "192.168.2.20" }, "not-listed"],
  [
    "through a proxy nobody listed",
    { ...throughProxy("192.168.1.20"), address: "192.168.1.30" },
    "unknown-proxy",
  ],
  ["from the internet, through the proxy", throughProxy("203.0.113.9"), "not-listed"],
  [
    "who claims to be at home, through the proxy",
    throughProxy("192.168.1.20", "203.0.113.9"),
    "not-listed",
  ],
  ["whom the proxy does not name", throughProxy(), "not-listed"],
  ["whose name makes no sense", throughProxy("unknown"), "not-listed"],
  ["whom a proxy brings without a word", { address: "172.18.0.3" }, "not-listed"],
  [
    "marked by Cloudflare",
    { ...throughProxy("192.168.1.20"), isFromInternet: true },
    "from-internet",
  ],
  ["hidden behind the gateway", { address: "172.18.0.1" }, "hidden-by-gateway"],
  ["hidden behind the gateway, through the proxy", throughProxy("172.18.0.1"), "hidden-by-gateway"],
  ["lured by another site", { host: "evil.example.com" }, "unknown-name"],
])("requires a login from someone %s", (_who, values, verdict) => {
  expect(judge({ ...direct, ...values }, lists).verdict).toBe(verdict);
});

test("nobody gets in while the list is empty", () => {
  expect(judge(direct, { ...lists, openNetworks: [] })).toEqual({
    address: "192.168.1.20",
    verdict: "not-listed",
    suggestion: "192.168.1.0/24",
  });
});

test("suggests the proxy itself, and nothing for the internet", () => {
  const unknown = { ...direct, ...throughProxy("192.168.1.20"), address: "172.18.0.9" };
  expect(judge(unknown, lists).suggestion).toBe("172.18.0.9");
  expect(judge({ ...direct, address: "203.0.113.9" }, lists).suggestion).toBeNull();
});

test("callers are told apart only by addresses that cannot be made up", () => {
  const nameOf = (values: Partial<Origin>) => nameCaller({ ...direct, ...values }, lists);

  expect(nameOf({})).toBe("192.168.1.20");
  expect(nameOf({ address: "192.168.7.7" })).toBe("192.168.7.7");
  expect(nameOf(throughProxy("192.168.1.20"))).toBe("192.168.1.20");
  expect(nameOf({ address: "fd00:1:2:3::5" })).toBe(nameOf({ address: "fd00:1:2:3::6" }));

  const outsiders: Partial<Origin>[] = [
    { address: "203.0.113.9" },
    { address: "2001:db8::1" },
    throughProxy("203.0.113.9"),
    throughProxy("192.168.1.20", "203.0.113.9"),
    { ...throughProxy("192.168.1.20"), address: "192.168.1.30" },
    { ...throughProxy("192.168.1.20"), isFromInternet: true },
  ];
  expect(new Set(outsiders.map(nameOf))).toEqual(new Set(["internet"]));
});
