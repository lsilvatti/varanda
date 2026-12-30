import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { figureKinds, type Server } from "@varanda/contract";
import { afterEach, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { ServerFields } from "./server-fields.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const baseServer: Server = {
  id: "srv-1",
  kind: "server",
  name: "Home",
  address: "http://192.168.1.10:61208",
  username: "",
  password: { kind: "none" },
  acceptsInvalidCertificate: false,
  columns: 6,
  surface: {},
  figuresShownAs: "meter",
  hiddenFigures: [],
  disks: [],
};

function renderFields(hiddenFigures: Server["hiddenFigures"]) {
  vi.stubGlobal("fetch", () => new Promise<Response>(() => {}));
  const queryClient = createQueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <ServerFields
        server={{ ...baseServer, hiddenFigures }}
        onChange={() => {}}
        moves={{ canMove: () => false, onMove: () => {} }}
        onDelete={() => {}}
      />
    </QueryClientProvider>,
  );
}

test("shows a notice when every visibility toggle is unchecked", () => {
  renderFields([...figureKinds]);

  expect(
    screen.getByText("Everything is hidden, so nothing will be shown on the server."),
  ).toBeTruthy();
});

test("does not show the all-hidden notice when at least one item is checked", () => {
  renderFields(figureKinds.filter((kind) => kind !== "uptime"));

  expect(
    screen.queryByText("Everything is hidden, so nothing will be shown on the server."),
  ).toBeNull();
});
