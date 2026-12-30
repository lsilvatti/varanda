import { expect, test } from "vitest";
import { isPrivate, isSameNetwork } from "./index.ts";

test.each([
  "192.168.1.0/24",
  "192.168.0.0/16",
  "10.1.2.3",
  "10.0.0.0/8",
  "172.31.255.255",
  "169.254.1.1",
  "127.0.0.1",
  "100.64.0.0/10",
  // The address does not have to be the first one of the range.
  "192.168.1.77/24",
  "::1",
  "0:0:0:0:0:0:0:1",
  "fc00::/7",
  "fd00::/8",
  "FD00:1::5",
  "fd00:1:2:3:4:5:6:7",
  "fd00::192.168.1.1",
  "fe80::/10",
])("%s is private", (network) => {
  expect(isPrivate(network)).toBe(true);
});

test.each(["8.8.8.8", "172.15.255.255", "172.32.0.0", "2001:db8::/64", "::", "::2"])(
  "%s is not private",
  (network) => {
    expect(isPrivate(network)).toBe(false);
  },
);

test.each([
  "192.168.0.0/8",
  "192.168.0.0/15",
  "10.0.0.0/7",
  "172.16.0.0/11",
  "100.64.0.0/9",
  "0.0.0.0/0",
  "10.0.0.0/0",
  "::/0",
  "::1/0",
  "::1/127",
  "fc00::/6",
  "fe80::/9",
])("%s starts in a private range and goes beyond it", (network) => {
  expect(isPrivate(network)).toBe(false);
});

test.each([
  ["::ffff:192.168.1.1", true],
  ["::ffff:c0a8:101", true],
  ["0:0:0:0:0:ffff:10.0.0.1", true],
  ["::ffff:192.168.1.0/120", true],
  ["::ffff:192.168.0.0/112", true],
  ["::ffff:8.8.8.8", false],
  // The length counts the 128 bits of IPv6, so these reach the internet.
  ["::ffff:192.168.0.0/111", false],
  ["::ffff:192.168.1.0/24", false],
  ["::ffff:10.0.0.0/8", false],
  // Only this prefix stands for IPv4.
  ["::192.168.1.1", false],
  ["64:ff9b::192.168.1.1", false],
])("IPv4 inside IPv6 follows the IPv4 it stands for: %s", (network, expected) => {
  expect(isPrivate(network)).toBe(expected);
});

test.each([
  "",
  "unknown",
  "10.0.0",
  "10.0.0.256",
  "010.0.0.1",
  "10.0.0.0/",
  "10.0.0.0/33",
  "10.0.0.0/8/9",
  "fd00:1",
  "fd00::1::2",
  "fd00:1:2:3:4:5:6:7:8",
  "fd00::12345",
  "fd00::/129",
])("nothing that is not a network is private: %j", (text) => {
  expect(isPrivate(text)).toBe(false);
});

test.each([
  ["192.168.1.0/24", "192.168.1.20/24", true],
  ["10.0.0.5", "10.0.0.5/32", true],
  ["fd00::/8", "FD00:0::/8", true],
  ["10.0.0.5", "::ffff:10.0.0.5", true],
  ["192.168.1.0/24", "192.168.1.0/25", false],
  ["10.0.0.5", "10.0.0.6", false],
  ["home", "home", false],
])("the same network can be written in several ways: %s and %s", (one, other, expected) => {
  expect(isSameNetwork(one, other)).toBe(expected);
});
