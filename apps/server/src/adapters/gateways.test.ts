import { expect, test } from "vitest";
import { gatewaysIn } from "./gateways.ts";

test("reads the gateways among the routes", () => {
  const routes = [
    "Iface\tDestination\tGateway \tFlags\tRefCnt\tUse\tMetric\tMask",
    "eth0\t00000000\t010012AC\t0003\t0\t0\t0\t00000000",
    "eth0\t000012AC\t00000000\t0001\t0\t0\t0\t0000FFFF",
    "",
  ].join("\n");
  expect(gatewaysIn(routes)).toEqual(["172.18.0.1"]);
  expect(gatewaysIn("")).toEqual([]);
});
