import { expect, test } from "vitest";
import { belongsTo, isPrivate, likelyNetwork, plainAddress } from "./networks.ts";

test("an address belongs to the ranges that contain it", () => {
  expect(belongsTo(["10.0.0.0/8", "192.168.1.0/24"], "192.168.1.20")).toBe(true);
  expect(belongsTo(["192.168.1.0/24"], "192.168.2.20")).toBe(false);
  expect(belongsTo(["192.168.1.20"], "192.168.1.20")).toBe(true);
  expect(belongsTo(["fd00:1::/64"], "fd00:1::5")).toBe(true);
  expect(belongsTo(["0.0.0.0/0"], "unknown")).toBe(false);
  expect(belongsTo([], "192.168.1.20")).toBe(false);
});

test("a range is private only when all of it is", () => {
  expect(["192.168.1.0/24", "10.1.2.3", "100.64.0.0/10", "fd00::/8"].every(isPrivate)).toBe(true);
  expect(["0.0.0.0/0", "192.0.0.0/8", "8.8.8.8", "2001:db8::/64", "::/0"].some(isPrivate)).toBe(
    false,
  );
});

test.each([
  ["192.168.1.20", "192.168.1.0/24"],
  ["100.101.102.103", "100.64.0.0/10"],
  ["127.0.0.1", "127.0.0.0/8"],
  ["fd00:1:2:3:4:5:6:7", "fd00:1:2:3::/64"],
  ["fe80::1", "fe80:0:0:0::/64"],
  ["::1", "::1"],
  ["8.8.8.8", null],
])("suggests a network for %s", (address, network) => {
  expect(likelyNetwork(address)).toBe(network);
  if (network) expect(belongsTo([network], address)).toBe(true);
});

test("the same address has one form", () => {
  expect(plainAddress("::ffff:192.168.1.20")).toBe("192.168.1.20");
  expect(plainAddress("fe80::1%eth0")).toBe("fe80::1");
});
