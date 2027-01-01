import "../i18n.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { CustomIntegration, IntegrationPreview } from "@varanda/contract";
import i18next from "i18next";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { createQueryClient } from "../query-client.ts";
import { type EditedIntegration, IntegrationForm } from "./integration-form.tsx";

// jsdom has no dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (value = "") {
    this.open = false;
    this.returnValue = value;
    this.dispatchEvent(new Event("close"));
  };
  // Nor the forms that close them.
  document.addEventListener("submit", ({ target, submitter }) => {
    const form = target as HTMLFormElement;
    if (form.getAttribute("method") === "dialog") {
      form.closest("dialog")?.close((submitter as HTMLButtonElement).value);
    }
  });
});
afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  if (i18next.language !== "en") await i18next.changeLanguage("en");
});

const edited: EditedIntegration = {
  id: "11111111-1111-4111-8111-111111111111",
  definition: {
    integrationFormat: 1,
    origin: "imported",
    name: "Library",
    key: { kind: "header", name: "X-Api-Key", pattern: "{key}" },
    extraFields: [{ name: "shelf", label: "Shelf" }],
    routes: [{ name: "books", path: "/api/books" }],
    figures: [
      {
        id: "total",
        description: { en: "Books", pt: "Livros" },
        expression: "length(books)",
        unit: "number",
      },
      { id: "late", description: "Late", expression: "books.late", unit: "number" },
      { id: "size", description: "Size", expression: "books.size", unit: "bytes" },
    ],
  },
};

type Sent = { method: string; path: string; body: Record<string, unknown> };
type Answer = unknown | ((body: Record<string, unknown>) => unknown);

/** Keeps what was sent. A path without an answer never answers. */
function showForm(
  props: Partial<Parameters<typeof IntegrationForm>[0]> = {},
  answers: Record<string, Answer> = {},
) {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", (path: string, { method = "GET", body }: RequestInit) => {
    const values = JSON.parse(String(body));
    sent.push({ method, path, body: values });
    if (path in answers) {
      const answer = answers[path];
      return Promise.resolve(Response.json(typeof answer === "function" ? answer(values) : answer));
    }
    if (path.startsWith("/api/integrations")) {
      const saved = { id: edited.id, testedVersion: null, definition: values };
      return Promise.resolve(Response.json(saved));
    }
    return new Promise<Response>(() => {});
  });
  const onClose = vi.fn();
  const onChangedChange = vi.fn();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <IntegrationForm onClose={onClose} onChangedChange={onChangedChange} {...props} />
    </QueryClientProvider>,
  );
  return { sent, onClose, onChangedChange };
}

const type = (
  label: string | RegExp,
  value: string,
  from: Pick<typeof screen, "getByLabelText"> = screen,
) => fireEvent.change(from.getByLabelText(label), { target: { value } });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const openTab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));
const choose = (group: string, name: string) =>
  fireEvent.click(within(screen.getByRole("group", { name: group })).getByRole("radio", { name }));
const row = (name: string) => within(screen.getByRole("group", { name }));
const save = () => press("Save Integration");
const item = (name: RegExp) => screen.getByRole("treeitem", { name });
/** As the keyboard chooses an item of an answer. */
const chooseItem = (name: RegExp) => {
  item(name).focus();
  fireEvent.keyDown(item(name), { key: "Enter" });
};
const expand = (name: RegExp) => fireEvent.keyDown(item(name), { key: "ArrowRight" });
const figureNames = () =>
  within(screen.getByRole("list", { name: "Figures" }))
    .getAllByRole("group")
    .map((group) => group.querySelector("legend")?.textContent);
const dialog = (name: string) => within(screen.getByRole("dialog", { name }));

test("creates an Integration from scratch and sends only its definition", async () => {
  const { sent, onClose } = showForm();
  expect(document.activeElement).toBe(screen.getByLabelText("Integration name"));

  type("Integration name", "Library");
  choose("How the key is sent", "Header");
  type("Path", "/api/books/{shelf}");
  press("Add extra field");
  expect(document.activeElement).toBe(screen.getByLabelText("Field name"));
  type("Field name", "shelf");
  type("Label", "Shelf");

  // Typed only to try it.
  type("Test address", "http://nas:8080");
  type("Test key", "a-secret");
  type("Shelf (test value)", "private-shelf");

  openTab("Figures");
  type("Description", "Books");
  type("Expression", "data.count");
  openTab("List");
  fireEvent.click(screen.getByLabelText("Show a list"));
  type("Rows", "data.items");
  type("Title", "name");
  save();

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  const definition: CustomIntegration = {
    integrationFormat: 1,
    origin: "created",
    name: "Library",
    key: { kind: "header", name: "Authorization", pattern: "Bearer {key}" },
    extraFields: [{ name: "shelf", label: "Shelf" }],
    routes: [{ name: "data", path: "/api/books/{shelf}" }],
    figures: [
      { id: expect.any(String), description: "Books", expression: "data.count", unit: "number" },
    ],
    list: { rows: "data.items", title: "name" },
  };
  expect(sent).toEqual([{ method: "POST", path: "/api/integrations", body: definition }]);
});

test("never offers a login with a session", () => {
  showForm();
  const kinds = within(screen.getByRole("group", { name: "How the key is sent" }));
  expect(kinds.getAllByRole("radio").map((radio) => radio.parentElement?.textContent)).toEqual([
    "Header",
    "In the address",
    "No key",
  ]);
});

test("Save opens the tab of what is missing, also when no field is wrong", () => {
  const { sent } = showForm();
  const isOpen = (name: string) =>
    screen.getByRole("tab", { name }).getAttribute("aria-selected") === "true";
  type("Integration name", "Library");
  type("Path", "api");
  openTab("Figures");
  save();
  expect(isOpen("Connection")).toBe(true);
  expect(screen.getByRole("alert").textContent).toContain("starts with a single /");

  type("Path", "/api");
  save();
  expect(isOpen("Figures")).toBe(true);

  press("Remove Figure 1");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add figure" }));
  openTab("Connection");
  save();
  expect(isOpen("Figures")).toBe(true);
  expect(screen.getByRole("alert").textContent).toContain("Add a figure");
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add figure" }));
  expect(sent).toEqual([]);
});

test("reorders the figures with the keys and the buttons, saying where each one went", () => {
  showForm({ edited });
  openTab("Figures");
  expect(figureNames()).toEqual(["Books", "Late", "Size"]);

  const grip = screen.getByRole("button", { name: "Move Books" });
  grip.focus();
  fireEvent.keyDown(grip, { key: "ArrowDown" });
  expect(figureNames()).toEqual(["Late", "Books", "Size"]);
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Move Books" }));
  expect(screen.getByText("Books is now at position 2.").getAttribute("role")).toBe("status");

  press("Move Size earlier");
  expect(figureNames()).toEqual(["Late", "Size", "Books"]);
  expect(screen.getByText("Size is now at position 2.")).toBeTruthy();

  // Each move is a step of its own.
  press("Undo");
  expect(figureNames()).toEqual(["Late", "Books", "Size"]);
  press("Undo");
  expect(figureNames()).toEqual(["Books", "Late", "Size"]);
  press("Redo");
  expect(figureNames()).toEqual(["Late", "Books", "Size"]);
});

test("shows only the names of the figures already written, until one is opened or is wrong", () => {
  showForm({ edited });
  openTab("Figures");
  const toggle = (name: string) => screen.getByRole("button", { name: `Fields of ${name}` });
  const isOpen = (name: string) => toggle(name).getAttribute("aria-expanded") === "true";
  expect([isOpen("Books"), isOpen("Late")]).toEqual([false, false]);
  fireEvent.click(toggle("Late"));
  type("Expression", "", row("Late"));
  fireEvent.click(toggle("Late"));
  save();
  expect([isOpen("Books"), isOpen("Late")]).toEqual([false, true]);

  press("Add figure");
  expect(isOpen("Figure 4")).toBe(true);
});

test("a whole drag is one step of Undo", () => {
  showForm({ edited });
  openTab("Figures");
  const place = (index: number) =>
    document.querySelectorAll('ol[aria-label="Figures"] [data-place]')[index] ?? null;
  let under = 0;
  document.elementFromPoint = () => place(under);
  fireEvent.pointerDown(screen.getByRole("button", { name: "Move Books" }), { button: 0 });
  for (under of [1, 2]) {
    fireEvent.pointerMove(window);
  }
  fireEvent.pointerUp(window);
  expect(figureNames()).toEqual(["Late", "Size", "Books"]);

  press("Undo");
  expect(figureNames()).toEqual(["Books", "Late", "Size"]);
});

test("undoes and redoes every kind of change with the keyboard, but not what is typed to test", () => {
  const { onChangedChange } = showForm({ edited });
  const name = screen.getByLabelText<HTMLInputElement>("Integration name");
  const undo = (target: Element = name) => fireEvent.keyDown(target, { key: "z", ctrlKey: true });
  type("Integration name", "Books");
  fireEvent.blur(name);
  choose("How the key is sent", "No key");
  press("Add route");
  expect(onChangedChange).toHaveBeenLastCalledWith(true);

  // The browser undoes that one, and the draft stays.
  type("Test address", "http://nas");
  undo(screen.getByLabelText("Test address"));
  expect(screen.getAllByLabelText("Route name")).toHaveLength(2);

  undo();
  expect(screen.getAllByLabelText("Route name")).toHaveLength(1);
  undo();
  expect(screen.getByLabelText<HTMLInputElement>("Header name").value).toBe("X-Api-Key");
  undo();
  expect(name.value).toBe("Library");
  expect(onChangedChange).toHaveBeenLastCalledWith(false);
  expect(screen.getByLabelText<HTMLInputElement>("Test address").value).toBe("http://nas");

  fireEvent.keyDown(name, { key: "y", ctrlKey: true });
  expect(name.value).toBe("Books");
});

test("Cancel and Escape ask before discarding changes, and close at once without any", () => {
  const { onClose } = showForm({ edited });
  const editor = screen.getByRole("dialog", { name: "Edit Library" });
  const question = "Discard the changes to this Integration?";
  type("Integration name", "Books");

  fireEvent.keyDown(editor, { key: "Escape" });
  fireEvent.click(dialog(question).getByRole("button", { name: "Keep editing" }));
  expect(screen.queryByRole("dialog", { name: question })).toBeNull();
  expect(onClose).not.toHaveBeenCalled();

  press("Cancel");
  fireEvent.click(dialog(question).getByRole("button", { name: "Discard" }));
  expect(onClose).toHaveBeenCalledOnce();

  cleanup();
  const untouched = showForm({ edited });
  press("Cancel");
  expect(untouched.onClose).toHaveBeenCalledOnce();
});

test("warns before saving what the Services using it would notice", async () => {
  const { sent, onClose } = showForm({ edited, usedBy: ["Shelves", "Attic"] });
  const question = "Save the changes to Library?";
  type("Path", "/api/v2/books");
  save();
  const warning = dialog(question);
  expect(warning.getByText(/Used by Shelves and Attic\. You changed the routes\./)).toBeTruthy();
  expect(warning.getByText(/It has to be typed again on each one/)).toBeTruthy();
  fireEvent.click(warning.getByRole("button", { name: "Keep editing" }));
  expect(sent).toEqual([]);

  press("Remove Extra field 1");
  save();
  expect(dialog(question).getByText(/You changed the routes and the extra fields\./)).toBeTruthy();
  expect(dialog(question).getByText(/Check the extra fields of each Service/)).toBeTruthy();
  fireEvent.click(dialog(question).getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent).toMatchObject([
    {
      method: "PUT",
      path: `/api/integrations/${edited.id}`,
      body: { origin: "imported", extraFields: [], routes: [{ path: "/api/v2/books" }] },
    },
  ]);
});

test.each([
  ["nobody uses it", [], () => type("Path", "/api/v2/books")],
  ["the Services keep their keys", ["Shelves"], () => type("Integration name", "Books")],
])("saves without a warning when %s", async (_reason, usedBy, change) => {
  const { sent, onClose } = showForm({ edited, usedBy });
  change();
  save();
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent).toHaveLength(1);
});

test("warns also while it is not known which Services use it", () => {
  showForm({ edited });
  choose("How the key is sent", "In the address");
  type("Parameter name", "apikey");
  save();
  expect(
    dialog("Save the changes to Library?").getByText(/Services may be using it\./),
  ).toBeTruthy();
});

test("a translated description stays so until it is changed", async () => {
  const { sent } = showForm({ edited, usedBy: [] });
  openTab("Figures");
  type("Description", "Late ones", row("Late"));
  save();
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]?.body).toMatchObject({
    figures: [{ description: { en: "Books", pt: "Livros" } }, { description: "Late ones" }, {}],
  });
});

const preview: IntegrationPreview = {
  figures: [
    { id: "total", description: "Books", unit: "number", value: 1250 },
    { id: "late", description: "Late", unit: "number", value: null },
  ],
  list: null,
  failure: null,
  figureFailures: { late: "answer-changed" },
  listFailure: null,
};

test("tests at an address with a key of its own, and shows the answers and what was read", async () => {
  const { sent } = showForm(
    { edited },
    {
      "/api/integration-draft-tests": {
        isSuccessful: true,
        answers: { books: '{"count":1250}' },
        preview,
      },
    },
  );
  press("Test connection");
  expect(screen.getByRole("alert").textContent).toContain("Enter an address");
  expect(sent).toEqual([]);

  type("Test address", "http://nas:8080");
  type("Test key", "a-secret");
  type("Shelf (test value)", "3");
  fireEvent.click(screen.getByLabelText(/^Accept an invalid certificate/));
  press("Test connection");
  expect(await screen.findByText("1,250")).toBeTruthy();
  expect(screen.getByRole("alert").textContent).toContain("There is no such value");
  expect(item(/^count 1250/)).toBeTruthy();
  expect(sent).toMatchObject([
    {
      path: "/api/integration-draft-tests",
      body: {
        address: "http://nas:8080",
        acceptsInvalidCertificate: true,
        key: { kind: "typed", text: "a-secret" },
        extraFields: { shelf: "3" },
      },
    },
  ]);

  // Changing the connection invalidates the fetched answers, while keeping the tree to help edit.
  type("Path", "/api/v2/books");
  expect(screen.queryByText("1,250")).toBeNull();
  expect(screen.getByText(/Something changed since this test/)).toBeTruthy();
  expect(screen.getByRole("tree", { name: "Fields in the answer of books" })).toBeTruthy();
});

test("tests with pasted JSON, before there is a name, an address or a key", async () => {
  const { sent } = showForm({}, { "/api/integration-example-tests": { ...preview, figures: [] } });
  type("Path", "/api/books");
  choose("Answers come from", "Pasted JSON");
  expect(screen.queryByLabelText("Test address")).toBeNull();

  press("Test connection");
  expect(screen.getByRole("alert").textContent).toContain("Paste the answer");
  type("Answer of data", '{ "count": ');
  expect(screen.getByRole("alert").textContent).toContain("not complete JSON");
  press("Test connection");
  expect(sent).toEqual([]);

  type("Answer of data", '{ "count": 3 }');
  openTab("Figures");
  type("Expression", "data.count");
  press("Test connection");
  expect(await screen.findByText("Banner preview")).toBeTruthy();
  expect(sent).toEqual([
    {
      method: "POST",
      path: "/api/integration-example-tests",
      body: {
        answers: { data: '{ "count": 3 }' },
        figures: [
          {
            id: expect.any(String),
            description: "Figure 1",
            expression: "data.count",
            unit: "number",
          },
        ],
      },
    },
  ]);
});

const shelf = JSON.stringify({ count: 12, items: [{ name: "Ana", state: "out", done: 40 }] });
const expressions = () =>
  screen.getAllByLabelText<HTMLTextAreaElement>("Expression").map((field) => field.value);
const fieldOfList = (label: string | RegExp) => screen.getByLabelText<HTMLTextAreaElement>(label);

/** A new Integration with a pasted answer, whose fields can be chosen. */
function showExample() {
  const shown = showForm();
  type("Path", "/api/books");
  choose("Answers come from", "Pasted JSON");
  type("Answer of data", shelf);
  return shown;
}

test("chosen values of an answer fill the blank figure, and then add up to four", () => {
  showExample();
  chooseItem(/^count 12/);
  expect(screen.getByText("Added the figure Count.")).toBeTruthy();
  expect(screen.getByRole("tab", { name: "Figures" }).getAttribute("aria-selected")).toBe("true");
  expect(expressions()).toEqual(["data.count"]);
  expect(screen.getByLabelText<HTMLInputElement>("Description").value).toBe("Count");

  for (const _ of [2, 3, 4, 5]) chooseItem(/^count 12/);
  expect(expressions()).toHaveLength(4);
  expect(screen.getByText(/There are already 4 figures/)).toBeTruthy();
});

test("a chosen value fills the expression field that had the focus, until told otherwise", () => {
  showExample();
  openTab("Figures");
  fireEvent.focus(screen.getByLabelText("Expression"));
  expect(screen.getByText("Filling the expression of Figure 1.")).toBeTruthy();
  chooseItem(/^count 12/);
  chooseItem(/^count 12/);
  expect(expressions()).toEqual(["data.count"]);

  press("Add new figures instead");
  chooseItem(/^count 12/);
  expect(expressions()).toEqual(["data.count", "data.count"]);
});

test("an array is counted or used as the list, whose rows then give title, detail and progress", () => {
  showExample();
  chooseItem(/^items 1 item/);
  const question = "What to do with data.items?";
  press("Count its items");
  expect(screen.queryByRole("dialog", { name: question })).toBeNull();
  expect(expressions()).toEqual(["length(data.items)"]);
  expect(document.activeElement).toBe(item(/^items/));

  chooseItem(/^items 1 item/);
  press("Use it as the list");
  expect(screen.getByRole("tab", { name: "List" }).getAttribute("aria-selected")).toBe("true");
  expect(fieldOfList("Rows").value).toBe("data.items");

  expand(/^items/);
  expand(/^0 /);
  chooseItem(/^name "Ana"/);
  fireEvent.click(dialog("Use name in each row as").getByRole("button", { name: "Title" }));
  expect(fieldOfList("Title").value).toBe("name");

  // With the field selected, there is nothing to ask.
  fireEvent.focus(fieldOfList(/^Detail/));
  chooseItem(/^state "out"/);
  expect(fieldOfList(/^Detail/).value).toBe("state");
  fireEvent.focus(fieldOfList(/^Progress/));
  chooseItem(/^done 40/);
  expect(fieldOfList(/^Progress/).value).toBe("done");

  chooseItem(/^count 12/);
  expect(screen.getByText(/is read in each row/)).toBeTruthy();
  expect(fieldOfList(/^Progress/).value).toBe("done");
});

test("the answers of a test have the same tree as pasted ones", async () => {
  showForm(
    { edited },
    {
      "/api/integration-draft-tests": {
        isSuccessful: true,
        answers: { books: shelf },
        preview,
      },
    },
  );
  type("Test address", "http://nas:8080");
  type("Shelf (test value)", "3");
  press("Test connection");
  await screen.findByRole("tree", { name: "Fields in the answer of books" });
  chooseItem(/^count 12/);
  openTab("Figures");
  expect(screen.getByText("Added the figure Count.")).toBeTruthy();
});

test("evaluates expressions live on edit and unit change, showing inline values, errors and Banner preview", async () => {
  const { sent } = showForm(
    {},
    {
      "/api/integration-example-tests": (body: Record<string, unknown>): IntegrationPreview => {
        const figures = (
          body.figures as Array<{
            id: string;
            description: string;
            expression: string;
            unit: "number" | "bytes" | "text";
          }>
        ).map((figure) => {
          if (figure.expression === "bad[") {
            return { ...figure, value: null, failure: "invalid-expression" as const };
          }
          if (figure.expression === "slow()") {
            return { ...figure, value: null, failure: "expression-timeout" as const };
          }
          if (figure.expression === "data.missing") {
            return { ...figure, value: null, failure: "answer-changed" as const };
          }
          return {
            ...figure,
            value: figure.unit === "text" ? "ok" : 2048,
            failure: undefined,
          };
        });
        const figureFailures = Object.fromEntries(
          figures.flatMap((figure) => (figure.failure ? [[figure.id, figure.failure]] : [])),
        );
        return {
          figures: figures.map(
            ({ failure: _, ...figure }) => figure,
          ) as IntegrationPreview["figures"],
          list: body.list
            ? {
                rows: [
                  { title: "Dune", detail: "Reading", progressPercent: 50 },
                  { title: "Foundation", detail: null, progressPercent: 100 },
                ],
                remainingCount: 3,
              }
            : null,
          failure: null,
          figureFailures,
          listFailure: null,
        };
      },
    },
  );

  type("Integration name", "Library");
  choose("Answers come from", "Pasted JSON");
  type("Answer of data", '{"size": 2048, "items": [{"name": "Dune"}]}');
  openTab("Figures");
  type("Description", "Storage");
  type("Expression", "data.size");

  // Debounced live evaluation updates both inline feedback and the live Banner preview.
  await waitFor(() => {
    const feedback = document.querySelector(".varanda-expression-feedback");
    expect(feedback?.textContent).toContain("2,048");
  });
  const banner = document.querySelector(
    '.varanda-integration-reading .varanda-service[data-shown-as="banner"]',
  );
  expect(banner).toBeTruthy();
  expect(banner?.querySelector(".varanda-service-name")?.textContent).toBe("Library");
  expect(banner?.querySelector(".varanda-service-figure-name")?.textContent).toBe("Storage");
  expect(banner?.querySelector(".varanda-service-figure-value")?.textContent).toBe("2,048");

  // Changing the unit re-evaluates and formats the value according to the new unit.
  fireEvent.change(screen.getByLabelText("Unit"), { target: { value: "bytes" } });
  await waitFor(() => {
    expect(document.querySelector(".varanda-expression-feedback")?.textContent).toContain("2 kB");
    expect(banner?.querySelector(".varanda-service-figure-value")?.textContent).toBe("2 kB");
  });

  // Syntax error, missing value, and timeout show plain-language errors inline.
  type("Expression", "bad[");
  await waitFor(() => {
    expect(document.querySelector(".varanda-expression-feedback")?.textContent).toContain(
      "cannot be read",
    );
  });

  type("Expression", "data.missing");
  await waitFor(() => {
    expect(document.querySelector(".varanda-expression-feedback")?.textContent).toContain(
      "no such value",
    );
  });

  type("Expression", "slow()");
  await waitFor(() => {
    expect(document.querySelector(".varanda-expression-feedback")?.textContent).toContain(
      "took too long",
    );
  });

  // Enabling the list renders real progress rows and "+ N more" inside the live Banner preview.
  type("Expression", "data.size");
  openTab("List");
  fireEvent.click(screen.getByLabelText("Show a list"));
  type("Rows", "data.items");
  type("Title", "name");
  type(/^Detail/, "state");
  type(/^Progress/, "done");

  await waitFor(() => {
    expect(banner?.querySelectorAll(".varanda-service-list-row")).toHaveLength(2);
  });
  expect(banner?.querySelector(".varanda-service-list-title")?.textContent).toBe("Dune");
  expect(banner?.querySelector(".varanda-service-progress-bar")?.getAttribute("value")).toBe("50");
  expect(banner?.querySelector(".varanda-service-list-more")?.textContent).toBe("+ 3 more");
  expect(sent.every(({ path }) => path === "/api/integration-example-tests")).toBe(true);
});

test("clears stale Banner preview and inline feedback when figures are removed or cleared and list is disabled", async () => {
  showForm(
    {},
    {
      "/api/integration-example-tests": (body: Record<string, unknown>): IntegrationPreview => {
        const figures = (
          body.figures as Array<{
            id: string;
            description: string;
            unit: "number";
          }>
        ).map((figure) => ({ ...figure, value: 84 }));
        return {
          figures,
          list: body.list
            ? {
                rows: [{ title: "Example Book", detail: null, progressPercent: 50 }],
                remainingCount: 0,
              }
            : null,
          failure: null,
          figureFailures: {},
          listFailure: null,
        };
      },
    },
  );

  choose("Answers come from", "Pasted JSON");
  type("Answer of data", '{"books": 84, "items": [{"title": "Example Book", "progress": 0.5}]}');
  openTab("Figures");
  type("Description", "Books");
  type("Expression", "data.books");
  openTab("List");
  fireEvent.click(screen.getByLabelText("Show a list"));
  type("Rows", "data.items");
  type("Title", "title");

  await waitFor(() => {
    const banner = document.querySelector(".varanda-integration-reading");
    expect(banner?.querySelector(".varanda-service-figure-value")?.textContent).toBe("84");
    expect(banner?.querySelector(".varanda-service-list-title")?.textContent).toBe("Example Book");
  });

  // Unchecking the list hides the list immediately while keeping the remaining figure.
  fireEvent.click(screen.getByLabelText("Show a list"));
  expect(
    document.querySelector(".varanda-integration-reading .varanda-service-list-title"),
  ).toBeNull();
  expect(
    document.querySelector(".varanda-integration-reading .varanda-service-figure-value")
      ?.textContent,
  ).toBe("84");

  // Clearing the figure's expression clears both the Banner preview and inline feedback immediately.
  openTab("Figures");
  type("Expression", "");
  expect(document.querySelector(".varanda-integration-reading")).toBeNull();
  expect(document.querySelector(".varanda-expression-feedback")).toBeNull();

  // Re-entering an expression re-evaluates cleanly, and removing all figures clears the preview.
  type("Expression", "data.books");
  await waitFor(() => {
    expect(
      document.querySelector(".varanda-integration-reading .varanda-service-figure-value")
        ?.textContent,
    ).toBe("84");
  });
  press("Remove Books");
  expect(document.querySelector(".varanda-integration-reading")).toBeNull();
});

test("does not fall back to stale figures or disabled list in Banner preview after a live service test", async () => {
  showForm(
    { edited },
    {
      "/api/integration-draft-tests": {
        isSuccessful: true,
        answers: { books: '{"books": 84, "items": [{"title": "Example Book"}]}' },
        preview: {
          figures: [{ id: "total", description: "Books", unit: "number", value: 84 }],
          list: {
            rows: [{ title: "Example Book", detail: null, progressPercent: null }],
            remainingCount: 0,
          },
          failure: null,
          figureFailures: {},
          listFailure: null,
        } satisfies IntegrationPreview,
      },
    },
  );

  openTab("List");
  fireEvent.click(screen.getByLabelText("Show a list"));
  type("Rows", "books.items");
  type("Title", "title");
  type("Test address", "http://nas:8080");
  press("Test connection");

  await waitFor(() => {
    const banner = document.querySelector(".varanda-integration-reading");
    expect(banner?.querySelector(".varanda-service-figure-value")?.textContent).toBe("84");
    expect(banner?.querySelector(".varanda-service-list-title")?.textContent).toBe("Example Book");
  });

  fireEvent.click(screen.getByLabelText("Show a list"));
  openTab("Figures");
  press("Remove Books");
  press("Remove Late");
  press("Remove Size");

  expect(document.querySelector(".varanda-integration-reading .varanda-service-figure")).toBeNull();
  expect(
    document.querySelector(".varanda-integration-reading .varanda-service-list-row"),
  ).toBeNull();
  expect(screen.getByText(/Nothing yet/)).toBeTruthy();
});

test("renders a collapsed syntax reference with localized examples in EN and PT", async () => {
  showForm();
  openTab("Figures");

  const details = document.querySelector<HTMLDetailsElement>(".varanda-syntax-help");
  if (!details) throw new Error("Expected syntax help disclosure");
  expect(details.open).toBe(false);

  const summary = screen.getByText("Expression syntax");
  fireEvent.click(summary);
  expect(details.open).toBe(true);
  expect(within(details).getByText("Field access")).toBeTruthy();
  expect(within(details).getByText("Count items")).toBeTruthy();
  expect(within(details).getByText("Filter items")).toBeTruthy();
  expect(within(details).getByText("Sum values")).toBeTruthy();
  expect(within(details).getByText("Combine routes")).toBeTruthy();
  expect(within(details).getByText("data.stats.count")).toBeTruthy();
  expect(within(details).getByText("length(data.items)")).toBeTruthy();

  await i18next.changeLanguage("pt");
  expect(screen.getByText("Sintaxe das expressões")).toBeTruthy();
  expect(within(details).getByText("Acesso a campo")).toBeTruthy();
  expect(within(details).getByText("Contar itens")).toBeTruthy();
  expect(within(details).getByText("Filtrar itens")).toBeTruthy();
  expect(within(details).getByText("Somar valores")).toBeTruthy();
  expect(within(details).getByText("Combinar rotas")).toBeTruthy();
});
