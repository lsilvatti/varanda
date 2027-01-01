import { afterEach, expect, test } from "vitest";
import { besides } from "./use-drag.ts";

afterEach(() => document.body.replaceChildren());

/** A Service of 100 by 100 in a Group of this width. */
function service(groupWidth: number, flow?: string) {
  const [group, service] = [document.createElement("ul"), document.createElement("li")];
  group.append(service);
  document.body.append(group);
  Object.defineProperty(group, "offsetWidth", { value: groupWidth });
  service.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  service.dataset.id = "a";
  if (flow) service.style.setProperty("--service-flow", flow);
  return service;
}
const [topRight, bottomLeft] = [
  { x: 90, y: 10 },
  { x: 10, y: 90 },
];

test.each([
  ["stacked", 400, "stacked", topRight, "before", "above"],
  ["stacked", 400, "stacked", bottomLeft, "after", "below"],
  ["beside others", 400, "beside", topRight, "after", "right"],
  ["beside others", 400, "beside", bottomLeft, "before", "left"],
  ["alone on its line", 100, undefined, topRight, "before", "above"],
  ["alone on its line", 100, undefined, bottomLeft, "after", "below"],
  ["a Tile on a phone", 400, undefined, topRight, "after", "right"],
] as const)(
  "what is %s in a Group of %spx, with the flow %s, and the pointer at %o goes %s",
  (_, width, flow, point, side, line) => {
    expect(besides(service(width, flow), point)).toEqual({ place: { id: "a", side }, line });
  },
);
