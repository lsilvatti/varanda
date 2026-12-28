import "../i18n.ts";
import { render } from "@testing-library/react";
import type { Status } from "@varanda/contract";
import { expect, test } from "vitest";
import { StatusText } from "./status-text.tsx";

const status = {
  serviceId: "plex",
  since: "2030-01-01T12:00:00.000Z",
  latencyInMilliseconds: null,
};

test.each<[Partial<Status>, RegExp]>([
  [{ state: "unknown", since: null }, /^Checking…$/],
  [{ state: "online", latencyInMilliseconds: 12 }, /^Online, 12 ms$/],
  [{ state: "online" }, /^Online$/],
  [{ state: "offline" }, /^Offline since 1\/1\/30, /],
])("describes %o", (values, expected) => {
  const { container } = render(<StatusText status={{ ...status, ...values } as Status} />);
  expect(container.textContent).toMatch(expected);
});
