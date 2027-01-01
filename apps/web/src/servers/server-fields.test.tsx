import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import {
  type FigureKind,
  type Server,
  type ServerReport,
  type ServerTest,
  usualFigureChoices,
} from "@varanda/contract";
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
  url: null,
  address: "http://192.168.1.10:61208",
  username: "",
  password: { kind: "none" },
  acceptsInvalidCertificate: false,
  columns: 6,
  isCollapsible: false,
  surface: {},
  figuresShownAs: "meter",
  layout: "grid",
  almostFullPercent: 90,
  figureChoices: usualFigureChoices,
  disks: [],
  adapters: [],
};
const showing = (...kinds: FigureKind[]) =>
  usualFigureChoices.map((choice) => ({ ...choice, isShown: kinds.includes(choice.kind) }));

/** Keeps what is changed, as the editor does. */
function Editor({ start }: { start: Server }) {
  const [server, setServer] = useState(start);
  return (
    <ServerFields
      server={server}
      onChange={(values) => setServer((current) => ({ ...current, ...values }))}
      moves={{ canMove: () => false, onMove: () => {} }}
      onMoveFigure={() => {}}
      onDragFigure={() => {}}
      onDelete={() => {}}
    />
  );
}

function renderFields(
  overrides: Partial<Server> = {},
  testResponse?: ServerTest | Promise<ServerTest>,
  report?: ServerReport,
) {
  const testRequests: string[] = [];
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const url = String(input);
    if (testResponse && url.includes("/api/server-tests")) {
      testRequests.push(url);
      return Promise.resolve(testResponse).then(
        (result) =>
          new Response(JSON.stringify(result), {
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
  return {
    testRequests,
    ...render(
      <QueryClientProvider client={queryClient}>
        <Editor start={initial} />
      </QueryClientProvider>,
    ),
  };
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
        amount: { usedBytes: 3.72e12, totalBytes: 4e12 },
      },
    ],
    adapters: [{ id: "eth0", name: "eth0", receivedPerSecond: 1, sentPerSecond: 2 }],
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
const openOptions = (name: string) => {
  const button = screen.getByRole("button", { name: `Options for ${name}` });
  fireEvent.click(button);
  return within(
    document.getElementById(String(button.getAttribute("aria-controls"))) as HTMLElement,
  );
};
const nameFields = () => screen.queryAllByRole("textbox", { name: "Display name" });
const certificate = () => screen.queryByRole("checkbox", { name: /invalid certificate/i });
const summaryOf = (label: string) => screen.getByText(label).closest("summary")?.textContent;

test("orders the fields: name, optional link, connection, content, then width and appearance", () => {
  renderFields();

  const inOrder = [
    screen.getByRole("textbox", { name: "Name" }),
    screen.getByRole("textbox", { name: "Link (optional)" }),
    screen.getByRole("textbox", { name: "Glances address" }),
    screen.getByRole("button", { name: "Test connection" }),
    screen.getByRole("group", { name: "Display style" }),
    screen.getByRole("group", { name: "Layout" }),
    screen.getByText("What to show"),
    screen.getByRole("slider", { name: "Width" }),
    screen.getByText("Look"),
  ];
  for (const [index, element] of inOrder.slice(1).entries()) {
    const before = inOrder[index] as HTMLElement;
    expect(before.compareDocumentPosition(element)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  }
});

test("accepts an optional http/https link and rejects other schemes", () => {
  renderFields();
  const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Link (optional)" });

  fireEvent.blur(field);
  expect(field.getAttribute("aria-invalid")).toBeNull();

  fireEvent.change(field, { target: { value: "javascript:alert(1)" } });
  fireEvent.blur(field);
  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByText(/starts with http:\/\/ or https:\/\//i)).toBeTruthy();

  fireEvent.change(field, { target: { value: "https://proxmox.local:8006" } });
  expect(field.getAttribute("aria-invalid")).toBeNull();

  fireEvent.change(field, { target: { value: "" } });
  expect(field.getAttribute("aria-invalid")).toBeNull();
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
  const options = openOptions("Disks");

  const [field] = nameFields();
  expect(options.getByText("Display name", { selector: "label" })).toBeTruthy();
  const described = field?.getAttribute("aria-describedby") ?? "";
  expect(document.getElementById(described)?.textContent).toBe("/mnt/films");
});

test("shows the size and usage of a disk that answers", () => {
  renderFields({}, undefined, online);
  openOptions("Disks");

  expect(screen.getByRole("checkbox", { name: "/mnt/films (4 TB · 93%)" })).toBeTruthy();
});

test("keeps the saved disks editable while the server does not answer", () => {
  renderFields({ disks: savedDisks }, undefined, offline);
  const options = openOptions("Disks");

  expect(screen.getByRole("checkbox", { name: "System disk" })).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: "/mnt/films" })).toBeTruthy();
  expect(nameFields()).toHaveLength(1);
  expect(options.getByText(/server is not answering/i)).toBeTruthy();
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
  openOptions("Disks");

  expect(screen.getByRole("checkbox", { name: "/mnt/films" })).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: "System disk" })).toBeTruthy();
});

test("keeps a saved disk in the list once nothing is chosen for it anymore", () => {
  renderFields({ disks: savedDisks }, undefined, offline);
  openOptions("Disks");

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
  ["What to show", { figureChoices: showing("processor") }],
  ["What to show", { disks: savedDisks }],
  ["What to show", { almostFullPercent: 75 }],
  ["What to show", { almostFullPercent: null }],
  ["Look", { surface: { opacityInPercent: 50 } }],
])("marks %s when it holds %o", (label, overrides) => {
  renderFields(overrides);

  expect(summaryOf(label)).toContain("(customized)");
  expect(screen.getAllByText("(customized)")).toHaveLength(1);
});

test("shows a notice when every visibility toggle is unchecked", () => {
  renderFields({ figureChoices: showing() });

  expect(
    screen.getByText("Everything is hidden, so nothing will be shown on the server."),
  ).toBeTruthy();
});

test("does not show the all-hidden notice when at least one item is checked", () => {
  renderFields({ figureChoices: showing("uptime") });

  expect(
    screen.queryByText("Everything is hidden, so nothing will be shown on the server."),
  ).toBeNull();
});

test("uses an action verb to dismiss a missing password and moves focus to Password", () => {
  renderFields({ password: { kind: "missing" } });

  fireEvent.click(screen.getByText("Glances authentication"));
  const dismiss = screen.getByRole("button", { name: "Use without a password" });
  dismiss.focus();
  fireEvent.click(dismiss);
  expect(dismiss.isConnected).toBe(false);
  expect(document.activeElement).toBe(screen.getByLabelText("Password"));
});

test("moves focus to Password when removing a stored Glances password", () => {
  renderFields({ password: { kind: "stored" } });

  fireEvent.click(screen.getByText("Glances authentication"));
  const remove = screen.getByRole("button", { name: "Remove the password" });
  remove.focus();
  fireEvent.click(remove);
  expect(remove.isConnected).toBe(false);
  expect(document.activeElement).toBe(screen.getByLabelText("Password"));
});

test("summarizes detected resources in role=status after a successful connection test", async () => {
  renderFields(
    {},
    {
      isReachable: true,
      figures: {
        processor: { name: "Ryzen", usedPercent: 12, temperatureInCelsius: 40 },
        memory: { usedPercent: 45, amount: { usedBytes: 8e9, totalBytes: 16e9 } },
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
          {
            id: "/",
            name: "System",
            usedPercent: 50,
            amount: { usedBytes: 100e9, totalBytes: 200e9 },
          },
          {
            id: "/data",
            name: "Data",
            usedPercent: 30,
            amount: { usedBytes: 300e9, totalBytes: 1000e9 },
          },
        ],
        adapters: [{ id: "eth0", name: "eth0", receivedPerSecond: 1, sentPerSecond: 2 }],
        uptimeInSeconds: 3600,
      },
    },
  );

  fireEvent.click(screen.getByRole("button", { name: "Test connection" }));

  const status = await screen.findByRole("status");
  expect(status.textContent).toBe(
    "Connected: Processor, Memory, 1 GPU, 2 disks, 1 network adapter.",
  );
});

test("shows invalid-certificate error without spatial wording", async () => {
  renderFields({}, { isReachable: false, reason: "invalid-certificate" });

  fireEvent.click(screen.getByRole("button", { name: "Test connection" }));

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

const optionsOf = (list: ReturnType<typeof within>) =>
  within(list.getByRole("combobox", { name: "Style" }))
    .getAllByRole("option")
    .map(({ textContent }) => textContent);
const checkboxesOf = (list: ReturnType<typeof within>) =>
  (list.getAllByRole("checkbox") as HTMLInputElement[]).map(
    ({ labels }) => labels?.[0]?.textContent,
  );

test("lists the figures in the order that was chosen", () => {
  renderFields({ figureChoices: usualFigureChoices.toReversed() });

  const list = within(screen.getByRole("list", { name: "Figures, in order" }));
  expect(checkboxesOf(list)).toEqual([
    "Time since it started",
    "Network",
    "Disks",
    "GPU",
    "Memory",
    "Processor",
  ]);
});

test("keeps the options of a figure closed until they are asked for", () => {
  renderFields();
  const button = screen.getByRole("button", { name: "Options for Memory" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByRole("textbox", { name: "Label" })).toBeNull();

  openOptions("Memory");
  expect(button.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("textbox", { name: "Label" })).toBeTruthy();

  fireEvent.click(button);
  expect(screen.queryByRole("textbox", { name: "Label" })).toBeNull();
});

test.each([
  ["Processor", ["Model", "Temperature"]],
  ["Memory", ["Amount in use"]],
  ["GPU", ["Model", "Temperature", "GPU memory"]],
  ["Disks", ["Amount in use"]],
])("offers only the styles and details that %s has", (name, details) => {
  renderFields();
  const options = openOptions(name);

  const history = name === "Disks" ? [] : ["History"];
  expect(optionsOf(options)).toEqual(["Follow block style", "Bar", ...history, "Ring", "Number"]);
  expect(checkboxesOf(options)).toEqual(details);
});

test("offers only the styles and directions that the network has", () => {
  renderFields();
  const options = openOptions("Network");

  expect(optionsOf(options)).toEqual(["Follow block style", "History", "Number"]);
  expect(checkboxesOf(options)).toEqual(["Received (RX)", "Sent (TX)"]);
  expect(options.getByText("Test the connection to choose the adapters.")).toBeTruthy();
});

test("names and hides an adapter, and says why one may be missing", () => {
  renderFields({}, undefined, online);
  const options = openOptions("Network");
  expect(options.getByText(/network_mode: host/)).toBeTruthy();

  const field = options.getByRole<HTMLInputElement>("textbox", { name: "Display name" });
  fireEvent.change(field, { target: { value: "Internet" } });
  expect(field.value).toBe("Internet");
  fireEvent.click(options.getByRole("checkbox", { name: "eth0" }));
  expect(options.queryByRole("textbox", { name: "Display name" })).toBeNull();
  expect(summaryOf("What to show")).toContain("(customized)");
});

test("keeps the saved adapters editable while the server does not answer", () => {
  const adapters = [{ id: "eth0", name: "Internet", isShown: true }];
  renderFields({ adapters }, undefined, offline);
  const options = openOptions("Network");

  expect(options.getByRole("checkbox", { name: "eth0" })).toBeTruthy();
  expect(options.getByText(/server is not answering/i)).toBeTruthy();
});

test("the uptime has a place and can be hidden, but has no options", () => {
  renderFields();

  expect(screen.getByRole("checkbox", { name: "Time since it started" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Move Time since it started earlier" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Options for Time since it started" })).toBeNull();
});

test("keeps what is chosen for a figure", () => {
  renderFields();
  const options = openOptions("GPU");
  const label = options.getByRole<HTMLInputElement>("textbox", { name: "Label" });
  const style = options.getByRole<HTMLSelectElement>("combobox", { name: "Style" });
  const temperature = options.getByRole<HTMLInputElement>("checkbox", { name: "Temperature" });
  expect(label.placeholder).toBe("GPU");

  fireEvent.change(label, { target: { value: "Graphics" } });
  fireEvent.change(style, { target: { value: "ring" } });
  fireEvent.click(temperature);

  expect([label.value, style.value, temperature.checked]).toEqual(["Graphics", "ring", false]);
  expect(options.getByRole<HTMLInputElement>("checkbox", { name: "Model" }).checked).toBe(true);
  fireEvent.change(style, { target: { value: "" } });
  expect(style.selectedOptions[0]?.textContent).toBe("Follow block style");
  expect(summaryOf("What to show")).toContain("(customized)");
});

test("offers the three layouts, and keeps the one that is chosen", () => {
  renderFields();
  const layouts = within(screen.getByRole("group", { name: "Layout" }));
  const chosen = () =>
    (layouts.getAllByRole("radio") as HTMLInputElement[])
      .filter(({ checked }) => checked)
      .map(({ labels }) => labels?.[0]?.textContent);
  expect(layouts.getAllByRole("radio")).toHaveLength(3);
  expect(chosen()).toEqual(["Grid"]);

  fireEvent.click(layouts.getByRole("radio", { name: "Compact" }));
  expect(chosen()).toEqual(["Compact"]);
});

test("changes from which use on the memory and the disks are marked, or never marks them", () => {
  renderFields();
  const isMarked = screen.getByRole<HTMLInputElement>("checkbox", {
    name: "Mark memory and disks that are almost full",
  });
  const slider = () => screen.queryByRole<HTMLInputElement>("slider", { name: /^Mark from/ });
  expect([isMarked.checked, slider()?.value]).toEqual([true, "90"]);
  expect([slider()?.min, slider()?.max]).toEqual(["50", "99"]);

  fireEvent.change(slider() as HTMLElement, { target: { value: "75" } });
  expect(screen.getByRole("slider", { name: "Mark from 75% in use" })).toBeTruthy();

  fireEvent.click(isMarked);
  expect([isMarked.checked, slider()]).toEqual([false, null]);
  fireEvent.click(isMarked);
  expect(slider()?.value).toBe("90");
});

test("keeps the Test button focusable and ignores extra clicks while the connection test runs", async () => {
  let resolveTest!: (result: ServerTest) => void;
  const pending = new Promise<ServerTest>((resolve) => {
    resolveTest = resolve;
  });
  const { testRequests } = renderFields({}, pending);

  const button = screen.getByRole<HTMLButtonElement>("button", { name: "Test connection" });
  button.focus();
  fireEvent.click(button);

  await screen.findByRole("button", { name: "Testing…" });
  expect(button.disabled).toBe(false);
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(document.activeElement).toBe(button);

  fireEvent.click(button);
  expect(testRequests).toHaveLength(1);

  resolveTest({
    isReachable: true,
    figures: {
      processor: null,
      memory: null,
      gpus: [],
      disks: [],
      adapters: [],
      uptimeInSeconds: null,
    },
  });
  expect(await screen.findByRole("status")).toBeTruthy();
  expect(button.getAttribute("aria-disabled")).toBeNull();
  expect(document.activeElement).toBe(button);
});
