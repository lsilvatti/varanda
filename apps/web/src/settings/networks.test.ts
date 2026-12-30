import { maximumNetworks } from "@varanda/contract";
import { expect, test } from "vitest";
import { isListed, networksOf, refusedIn, spanOf, withTypedAdded } from "./networks.ts";

const addresses = (count: number) => Array.from({ length: count }, (_, index) => `10.0.0.${index}`);

test("adds what was typed, however it is separated", () => {
  const typed = " 192.168.1.0/24\n\n10.0.0.5, fd00::/8;100.64.0.0/10\t127.0.0.1 ";
  expect(withTypedAdded({ listed: ["172.16.0.0/12"], typed })).toEqual({
    listed: [
      "172.16.0.0/12",
      "192.168.1.0/24",
      "10.0.0.5",
      "fd00::/8",
      "100.64.0.0/10",
      "127.0.0.1",
    ],
    typed: "",
  });
});

test("leaves in the field what cannot be added", () => {
  const list = { listed: ["10.0.0.5"], typed: "home, 10.0.0.6, 8.8.8.0/24, 10.0.0.5" };
  expect(withTypedAdded(list)).toEqual({
    listed: ["10.0.0.5", "10.0.0.6"],
    typed: "home 8.8.8.0/24 10.0.0.5",
  });
});

test("tells why each network is refused", () => {
  const typed = "home 192.168.1.300 10.0.0.0/33 8.8.8.0/24 0.0.0.0/0 10.0.0.5 10.0.0.6";
  expect(refusedIn({ listed: ["10.0.0.5"], typed })).toEqual({
    invalid: ["home", "192.168.1.300", "10.0.0.0/33"],
    notPrivate: ["8.8.8.0/24", "0.0.0.0/0"],
    repeated: ["10.0.0.5"],
  });
  expect(refusedIn({ listed: ["10.0.0.5"], typed: " " })).toEqual({});
});

test("a network typed twice is added once", () => {
  expect(withTypedAdded({ listed: [], typed: "10.0.0.5 10.0.0.5" })).toEqual({
    listed: ["10.0.0.5"],
    typed: "10.0.0.5",
  });
});

test("takes no more than the limit", () => {
  const listed = addresses(maximumNetworks - 1);
  const list = { listed, typed: "10.0.1.1 10.0.1.2" };
  expect(refusedIn(list)).toEqual({ tooMany: ["10.0.1.2"] });
  expect(withTypedAdded(list)).toEqual({ listed: [...listed, "10.0.1.1"], typed: "10.0.1.2" });
});

test("a network is on the list also when written in another way", () => {
  expect(isListed(["192.168.1.0/24"], "192.168.1.20/24")).toBe(true);
  expect(isListed(["192.168.1.0/24"], "192.168.1.20")).toBe(false);
});

test("what was typed counts along with the list", () => {
  expect(networksOf({ listed: ["10.0.0.5"], typed: "10.0.0.6, home" })).toEqual([
    "10.0.0.5",
    "10.0.0.6",
    "home",
  ]);
});

test("explains IPv4 ranges by their first and last address", () => {
  expect(spanOf("192.168.1.0/24")).toEqual({ first: "192.168.1.0", last: "192.168.1.255" });
  expect(spanOf("192.168.1.20/24")).toEqual({ first: "192.168.1.0", last: "192.168.1.255" });
  expect(spanOf("100.64.0.0/10")).toEqual({ first: "100.64.0.0", last: "100.127.255.255" });
  expect(spanOf("10.0.0.0/8")).toEqual({ first: "10.0.0.0", last: "10.255.255.255" });
  expect(spanOf("172.16.0.0/12")).toEqual({ first: "172.16.0.0", last: "172.31.255.255" });
  expect(spanOf("10.0.0.1/31")).toEqual({ first: "10.0.0.0", last: "10.0.0.1" });
});

test("marks single IPv4 and IPv6 addresses", () => {
  expect(spanOf("192.168.1.20")).toBe("single");
  expect(spanOf("192.168.1.20/32")).toBe("single");
  expect(spanOf("::1")).toBe("single");
  expect(spanOf("::1/128")).toBe("single");
  expect(spanOf("fd00::1")).toBe("single");
  expect(spanOf("::ffff:192.168.1.20")).toBe("single");
});

test("leaves IPv6 ranges and invalid text without an explanation", () => {
  expect(spanOf("fd00::/8")).toBeNull();
  expect(spanOf("fd7a:115c:a1e0::/48")).toBeNull();
  expect(spanOf("fe80::/10")).toBeNull();
  expect(spanOf("home")).toBeNull();
  expect(spanOf("192.168.1.300/24")).toBeNull();
  expect(spanOf("10.0.0.0/33")).toBeNull();
});
