import { expect, test } from "vitest";
import { routeAddress } from "./address.ts";
import { IntegrationError } from "./results.ts";

const addressOf = (address: string, path: string, extraFields: Record<string, string> = {}) =>
  routeAddress({ address, path, extraFields }).href;

test("a route goes below the address of the Service, wherever that is", () => {
  const path = "/api/v3/queue";
  expect(addressOf("http://nas:8989", path)).toBe("http://nas:8989/api/v3/queue");
  expect(addressOf("http://nas:8989/", path)).toBe("http://nas:8989/api/v3/queue");
  expect(addressOf("http://nas/sonarr", path)).toBe("http://nas/sonarr/api/v3/queue");
  expect(addressOf("http://nas/apps/sonarr//", path)).toBe("http://nas/apps/sonarr/api/v3/queue");
  expect(addressOf("https://nas/sonarr?tab=1#queue", path)).toBe("https://nas/sonarr/api/v3/queue");
});

test("a route keeps its query", () => {
  expect(addressOf("http://nas/sonarr", "/queue?page=1&sort=name")).toBe(
    "http://nas/sonarr/queue?page=1&sort=name",
  );
});

test("the user of an address is kept, for a proxy that asks for one", () => {
  expect(addressOf("http://ana:pass@nas/sonarr", "/queue")).toBe(
    "http://ana:pass@nas/sonarr/queue",
  );
});

test("an address whose path looks like another host stays on its own", () => {
  expect(addressOf("http://nas//evil.test", "/queue")).toBe("http://nas//evil.test/queue");
});

test("an extra field is encoded, so that it only fills in its place", () => {
  const fill = (value: string, path = "/environments/{id}/docker") =>
    addressOf("http://nas/portainer", path, { id: value });
  expect(fill("2")).toBe("http://nas/portainer/environments/2/docker");
  expect(fill("my home?x#y")).toBe("http://nas/portainer/environments/my%20home%3Fx%23y/docker");
  expect(fill("$& $1")).toBe("http://nas/portainer/environments/%24%26%20%241/docker");
  expect(fill("1&all=true", "/items?id={id}")).toBe("http://nas/portainer/items?id=1%26all%3Dtrue");
  expect(fill("ana@home.test", "/items?id={id}")).toBe(
    "http://nas/portainer/items?id=ana%40home.test",
  );
  expect(fill("{id}")).toBe("http://nas/portainer/environments/%7Bid%7D/docker");
});

test.each([
  "../",
  "..",
  ".",
  "../../admin",
  "//",
  "//evil.test",
  "/",
  "a/b",
  "\\evil.test",
  "@evil.test",
  "%2e%2e",
  "%2f",
  "\ud800",
])("an extra field cannot lead somewhere else with %j", (value) => {
  for (const path of ["/{id}", "/environments/{id}/docker", "/items?id={id}"]) {
    // Harmless in a query, but only one rule is easier to trust.
    if (value === "." && path.includes("?")) continue;
    expect(() => addressOf("http://nas/portainer", path, { id: value })).toThrow(
      new IntegrationError("wrong-extra-field"),
    );
  }
});

test("two extra fields cannot lead somewhere else together", () => {
  expect(() => addressOf("http://nas", "/{one}{other}/x", { one: ".", other: "." })).toThrow(
    new IntegrationError("wrong-extra-field"),
  );
});

test("a route that needs an extra field nobody filled in is not asked", () => {
  const unfilled: Record<string, string>[] = [{}, { id: "" }, { other: "2" }];
  for (const extraFields of unfilled)
    expect(() => addressOf("http://nas", "/environments/{id}", extraFields)).toThrow(
      new IntegrationError("missing-extra-field"),
    );
});
