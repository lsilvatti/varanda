import { expect, test } from "vitest";
import { invalidNetworksIn, networksIn, withNetwork } from "./networks.ts";

test("reads networks however they are separated, and tells which are not", () => {
  const text = " 192.168.1.0/24\n\n10.0.0.5, fd00::/8\n192.168.1.300 home 10.0.0.0/33";
  expect(networksIn(text)).toHaveLength(6);
  expect(invalidNetworksIn(text)).toEqual(["192.168.1.300", "home", "10.0.0.0/33"]);
  expect(withNetwork("10.0.0.5\n", "fd00::/8")).toBe("10.0.0.5\nfd00::/8");
});
