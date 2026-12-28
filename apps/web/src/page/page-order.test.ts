import type { Page } from "@varanda/contract";
import { expect, test } from "vitest";
import { withGroupMoved, withServiceMoved } from "./page-order.ts";

const service = (id: string) => ({
  id,
  name: `Service ${id}`,
  url: "http://service",
  shownAs: "banner" as const,
  isChecked: true,
  checkAddress: null,
  acceptsInvalidCertificate: false,
});
const page: Page = {
  groups: [
    { id: "1", name: "Media", columns: 4, services: [service("11"), service("12"), service("13")] },
    { id: "2", name: "Network", columns: 4, services: [service("21")] },
  ],
};

test("moves a Group together with its Services", () => {
  expect(withGroupMoved(page, "2", -1)).toEqual({
    groups: [
      { id: "2", services: ["21"] },
      { id: "1", services: ["11", "12", "13"] },
    ],
  });
});

test("moves a Service within its Group only", () => {
  expect(withServiceMoved(page, "11", 1)).toEqual({
    groups: [
      { id: "1", services: ["12", "11", "13"] },
      { id: "2", services: ["21"] },
    ],
  });
});
