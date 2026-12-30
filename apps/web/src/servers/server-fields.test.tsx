import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { figureKinds, type Server, type ServerReport, type ServerTest } from "@varanda/contract";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import en from "../locales/en.json";
import pt from "../locales/pt.json";
import { createQueryClient } from "../query-client.ts";
import { ServerFields } from "./server-fields.tsx";
import { reportQueryKey } from "./use-server-report.ts";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const baseServer: Server = {
  id: "00000000-0000-4000-8000-000000000001",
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

/** Keeps what is changed, as the editor does. */
function Editor({ start }: { start: Server }) {
  const [server, setServer] = useState(start);
  return (
    <ServerFields
      server={server}
      onChange={(values) => setServer((current) => ({ ...current, ...values }))}
      moves={{ canMove: () => false, onMove: () => {} }}
      onDelete={() => {}}
    />
  );
}

function renderFields(
  overrides: Partial<Server> = {},
  testResponse?: ServerTest,
  report?: ServerReport,
) {
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const url = String(input);
    if (testResponse && url.includes("/api/server-tests")) {
      return Promise.resolve(
        new Response(JSON.stringify(testResponse), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }
    return new Promise<Response>(() => {});
  });
  const queryClient = createQueryClient();
  const initial = { ...baseServer, ...overrides };
  if (report) queryClient.setQueryData(reportQueryKey(initial), report);
  return render(
    <QueryClientProvider client={queryClient}>
      <Editor start={initial} />
    </QueryClientProvider>,
  );
}

const online: ServerReport = {
  state: "online",
  offlineSince: null,
  history: [],
  figures: {
    processor: null,
    memory: null,
    gpus: [],
    disks: [
      {
        id: "/mnt/films",
        name: "/mnt/films",
        usedPercent: 93,
        usedBytes: 3.72e12,
        totalBytes: 4e12,
      },
    ],
    uptimeInSeconds: null,
  },
};
const offline: ServerReport = {
  state: "offline",
  offlineSince: "2026-12-30T12:00:00.000Z",
  history: [],
  figures: null,
};
const savedDisks = [
  { id: "/", name: "", isShown: false },
  { id: "/mnt/films", name: "Films", isShown: true },
];
const nameFields = () => screen.queryAllByRole("textbox", { name: "Display name" });
const certificate = () => screen.queryByRole("checkbox", { name: /invalid certificate/i });
const summaryOf = (label: string) => screen.getByText(label).closest("summary")?.textContent;

test("orders the fields: connection, content, then width and appearance", () => {
  renderFields();

  const inOrder = [
    screen.getByRole("button", { name: "Test the connection" }),
    screen.getByRole("group", { name: "Display style" }),
    screen.getByText("What to show"),
    screen.getByRole("slider", { name: "Width" }),
    screen.getByText("Look"),
  ];
  for (const [index, element] of inOrder.slice(1).entries()) {
    const before = inOrder[index] as HTMLElement;
    expect(before.compareDocumentPosition(element)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  }
});

test("offers to accept an invalid certificate only where there can be one", () => {
  renderFields();
  expect(certificate()).toBeNull();
  cleanup();

  renderFields({ address: "HTTPS://nas.local" });
  expect(certificate()).toBeTruthy();
  cleanup();

  renderFields({ acceptsInvalidCertificate: true });
  expect(certificate()).toBeTruthy();
});

test("labels each disk name visibly and says which disk it is", () => {
  renderFields({}, undefined, online);

  const [field] = nameFields();
  expect(screen.getByText("Display name", { selector: "label" })).toBeTruthy();
  const described = field?.getAttribute("aria-describedby") ?? "";
  expect(document.getElementById(described)?.textContent).toBe("/mnt/films");
});

test("shows the size and usage of a disk that answers", () => {
  renderFields({}, undefined, online);

  expect(screen.getByRole("checkbox", { name: "/mnt/films (4 TB · 93%)" })).toBeTruthy();
});

test("keeps the saved disks editable while the server does not answer", () => {
  renderFields({ disks: savedDisks }, undefined, offline);

  expect(screen.getByRole("checkbox", { name: "System disk" })).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: "/mnt/films" })).toBeTruthy();
  expect(nameFields()).toHaveLength(1);
  expect(screen.getByText(/server is not answering/i)).toBeTruthy();
});

test("names a disk that does not answer as the server is known to", () => {
  renderFields(
    {
      disks: [
        { id: "/rootfs/mnt/films", name: "Films", isShown: true },
        { id: "/etc/hostname", name: "", isShown: false },
      ],
    },
    undefined,
    offline,
  );

  expect(screen.getByRole("checkbox", { name: "/mnt/films" })).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: "System disk" })).toBeTruthy();
});

test("keeps a saved disk in the list once nothing is chosen for it anymore", () => {
  renderFields({ disks: savedDisks }, undefined, offline);

  const [field] = nameFields();
  fireEvent.change(field as HTMLElement, { target: { value: "" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "System disk" }));

  expect(screen.getByRole("checkbox", { name: "/mnt/films" })).toBeTruthy();
  expect(nameFields()).toHaveLength(2);
});

test("asks to test a server that was never reached", () => {
  renderFields();

  expect(screen.getByText("Test the connection to choose the disks.")).toBeTruthy();
});

test("marks no section of an untouched server", () => {
  renderFields();

  expect(screen.queryByText("(customized)")).toBeNull();
});

test.each<[string, Partial<Server>]>([
  ["Glances authentication", { password: { kind: "stored" } }],
  ["Glances authentication", { username: "admin" }],
  ["What to show", { hiddenFigures: ["gpu"] }],
  ["What to show", { disks: savedDisks }],
  ["Look", { surface: { opacityInPercent: 50 } }],
])("marks %s when it holds %o", (label, overrides) => {
  renderFields(overrides);

  expect(summaryOf(label)).toContain("(customized)");
  expect(screen.getAllByText("(customized)")).toHaveLength(1);
});

test("shows a notice when every visibility toggle is unchecked", () => {
  renderFields({ hiddenFigures: [...figureKinds] });

  expect(
    screen.getByText("Everything is hidden, so nothing will be shown on the server."),
  ).toBeTruthy();
});

test("does not show the all-hidden notice when at least one item is checked", () => {
  renderFields({ hiddenFigures: figureKinds.filter((kind) => kind !== "uptime") });

  expect(
    screen.queryByText("Everything is hidden, so nothing will be shown on the server."),
  ).toBeNull();
});

test("uses an action verb to dismiss a missing password", () => {
  renderFields({ password: { kind: "missing" } });

  fireEvent.click(screen.getByText("Glances authentication"));
  expect(screen.getByRole("button", { name: "Use without a password" })).toBeTruthy();
});

test("summarizes detected resources in role=status after a successful connection test", async () => {
  renderFields(
    {},
    {
      isReachable: true,
      figures: {
        processor: { name: "Ryzen", usedPercent: 12, temperatureInCelsius: 40 },
        memory: { usedPercent: 45, usedBytes: 8e9, totalBytes: 16e9 },
        gpus: [
          {
            id: "0",
            name: "RTX",
            usedPercent: 10,
            memoryUsedPercent: 20,
            temperatureInCelsius: 50,
          },
        ],
        disks: [
          { id: "/", name: "System", usedPercent: 50, usedBytes: 100e9, totalBytes: 200e9 },
          { id: "/data", name: "Data", usedPercent: 30, usedBytes: 300e9, totalBytes: 1000e9 },
        ],
        uptimeInSeconds: 3600,
      },
    },
  );

  fireEvent.click(screen.getByRole("button", { name: "Test the connection" }));

  const status = await screen.findByRole("status");
  expect(status.textContent).toBe("Connected: Processor, Memory, 1 GPU, 2 disks.");
});

test("shows invalid-certificate error without spatial wording", async () => {
  renderFields({}, { isReachable: false, reason: "invalid-certificate" });

  fireEvent.click(screen.getByRole("button", { name: "Test the connection" }));

  const error = await screen.findByText(/certificate at this address is not valid/i);
  expect(error.textContent?.toLowerCase()).not.toContain("above");
});

test("keeps server microcopy free of spatial wording and consistent in EN and PT", () => {
  expect(en.server.failures["invalid-certificate"].toLowerCase()).not.toContain("above");
  expect(pt.server.failures["invalid-certificate"].toLowerCase()).not.toContain("acima");
  expect(en.server.noPassword).toBe("Use without a password");
  expect(pt.server.noPassword).toBe("Usar sem senha");
  expect(en.server.passwordMissing).toContain("Menu → Edit page");
  expect(pt.server.passwordMissing).toContain("Menu → Editar página");
});
