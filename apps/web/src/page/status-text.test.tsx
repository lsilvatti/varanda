import "../i18n.ts";
import { render } from "@testing-library/react";
import type { Status } from "@varanda/contract";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { StatusText } from "./status-text.tsx";

const status = {
  serviceId: "plex",
  since: "2030-01-01T12:00:00.000Z",
  latencyInMilliseconds: null,
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2030-01-01T12:30:00.000Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

test.each<[Partial<Status>, RegExp]>([
  [{ state: "unknown", since: null }, /^Checking…$/],
  [{ state: "online", latencyInMilliseconds: 12 }, /^Online, 12 ms$/],
  [{ state: "online" }, /^Online$/],
  [{ state: "offline" }, /^Offline since \d+:\d\d\s[AP]M$/],
  [{ state: "offline", since: "2029-12-30T12:00:00.000Z" }, /^Offline since 12\/30\/29, \d+:/],
])("describes %o", (values, expected) => {
  const { container } = render(<StatusText status={{ ...status, ...values } as Status} />);
  expect(container.textContent).toMatch(expected);
});
