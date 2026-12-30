import { maximumNetworks } from "@varanda/contract";
import { expect, test } from "vitest";
import { isListed, networksOf, refusedIn, withTypedAdded } from "./networks.ts";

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
