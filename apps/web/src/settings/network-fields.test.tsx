import "../i18n.ts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { NetworkFields } from "./network-fields.tsx";

afterEach(cleanup);

function show(openNetworks: string, trustedProxies: string) {
  // What Varanda sees of the visit is not what these tests are about.
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  render(
    <QueryClientProvider client={client}>
      <NetworkFields draft={{ openNetworks, trustedProxies }} onChange={() => {}} />
    </QueryClientProvider>,
  );
  return {
    open: screen.getByLabelText("Networks without login"),
    proxies: screen.getByLabelText("Trusted proxies (optional)"),
  };
}

const errorOf = (field: HTMLElement) => {
  const ids = field.getAttribute("aria-describedby")?.split(" ") ?? [];
  return ids.slice(1).map((id) => document.getElementById(id)?.textContent);
};

const addresses = (count: number) =>
  Array.from({ length: count }, (_, index) => `10.0.0.${index}`).join("\n");

test("each field has its own error, which says the expected format", () => {
  const { open, proxies } = show("home", "10.0.0.5");

  expect(open.getAttribute("aria-invalid")).toBe("true");
  expect(errorOf(open)).toEqual([
    "Not a network: home. Write an address or a range, such as 192.168.1.0/24.",
  ]);
  expect(proxies.getAttribute("aria-invalid")).toBeNull();
  expect(errorOf(proxies)).toEqual([]);
});

test("a field takes no more than 50 networks", () => {
  const { open, proxies } = show(addresses(50), addresses(51));

  expect(open.getAttribute("aria-invalid")).toBeNull();
  expect(proxies.getAttribute("aria-invalid")).toBe("true");
  expect(errorOf(proxies)).toEqual(["At most 50 networks. There are 51."]);
});
